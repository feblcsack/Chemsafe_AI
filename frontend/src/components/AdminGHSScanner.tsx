"use client";

import { useState } from "react";
import GHSScanner from "@/components/GHSScanner";
import HazardResultCard from "@/components/HazardResultCard";
import ZoneConfirmationDialog from "@/components/ZoneConfirmationDialog";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import type { Detection } from "@/lib/onnx/inference";
import { apiFetch, errorMessage } from "@/lib/api";
import { sileo } from "sileo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Loader2, Shield, ScanSearch, Settings, CheckCircle2, FolderPlus } from "lucide-react";

interface HazardInfo {
  class: string;
  label: string;
  plain_meaning: string;
  safety_tips: string[];
}

interface Zone {
  id: string;
  name: string;
  hazard_types: string[];
  required_ppe: string[];
}

export default function AdminGHSScanner() {
  const [scanning, setScanning] = useState(false);
  const [detections, setDetections] = useState<Detection[] | null>(null);
  const [hazards, setHazards] = useState<HazardInfo[]>([]);
  const [ocrText, setOcrText] = useState("");
  const [ocrConfidence, setOcrConfidence] = useState(0);
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState<Zone[]>([]);
  const [recommendedPPE, setRecommendedPPE] = useState<string[]>([]);
  const [creatingZone, setCreatingZone] = useState(false);
  const [zoneName, setZoneName] = useState("");
  const [selectedPPE, setSelectedPPE] = useState<string[]>([]);
  const [additionalRequirements, setAdditionalRequirements] = useState<string>("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const PPE_OPTIONS = [
    "helmet", "safety_goggles", "gloves", "safety_boots",
    "high_vis_vest", "respirator", "face_shield", "ear_protection"
  ];

  async function handleScanResult(dets: Detection[], text: string, conf: number) {
    
    setDetections(dets);
    setOcrText(text);
    setOcrConfidence(conf);
    setLoading(true);
    setScanning(false); // Stop scanning immediately

    try {
      // Check if we have any detections
      if (!dets || dets.length === 0) {
        sileo.warning({
          title: "No hazard pictograms found",
          description: "Scan a label that shows GHS diamond symbols, in good light.",
        });
        setLoading(false);
        return;
      }

      // The user context + zone list don't depend on the hazard lookup:
      // start them now so they run in parallel with it.
      const contextPromise = resolveCurrentUserContext();
      const zonesPromise = contextPromise.then(async (context) => {
        if (!context.orgId) return;
        try {
          const zonesRes = await apiFetch(`/zones/org/${context.orgId}`);
          if (zonesRes.ok) setZones(await zonesRes.json());
          else console.warn("Failed to load zones:", zonesRes.status);
        } catch (error) {
          console.error("Error loading zones:", error);
        }
      });
      // Awaited below; this only stops an early failure being reported as unhandled.
      zonesPromise.catch(() => {});

      // Get hazard info from backend
      const res = await apiFetch("/pubchem/lookup", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          ghs_classes: dets.map((d) => d.class),
          product_name_text: text || null
        }),
      });

      let hazardData = null;
      if (res.ok) {
        hazardData = await res.json();
        setHazards(hazardData.hazards || []);

        // Generate PPE recommendations based on hazards
        const ppeRecommendations = generatePPERecommendations(dets.map(d => d.class), hazardData.hazards || []);
        setRecommendedPPE(ppeRecommendations);
        setSelectedPPE(ppeRecommendations);
      } else {
        console.warn("Failed to fetch hazard data:", res.status, res.statusText);
        // Still generate recommendations based on GHS classes only
        const ppeRecommendations = generatePPERecommendations(dets.map(d => d.class), []);
        setRecommendedPPE(ppeRecommendations);
        setSelectedPPE(ppeRecommendations);
      }

      // Existing zones for reference (requested above, in parallel)
      const [context] = await Promise.all([contextPromise, zonesPromise]);

      // Log workplace scan (only if we have user context)
      if (context.user?.id) {
        try {
          const supabase = createClient();
          await supabase.from("workplace_scans").insert({
            zone_id: null, // Will be set when zone is created
            scanned_by: context.user.id,
            hazard_detected: dets.map((d) => d.class),
            pubchem_data: hazardData,
          });
        } catch (error) {
          console.error("Failed to log workplace scan:", error);
          // Don't block the flow for logging errors
        }
      }

    } catch (error) {
      console.error("Failed to process scan:", error);
      // Fallback: still generate basic PPE recommendations
      const ppeRecommendations = generatePPERecommendations(dets.map(d => d.class), []);
      setRecommendedPPE(ppeRecommendations);
      setSelectedPPE(ppeRecommendations);

      sileo.warning({
        title: "Hazard details unavailable",
        description: "PPE suggestions are based on the detected symbols only.",
      });
    } finally {
      setLoading(false);
    }
  }

  function generatePPERecommendations(ghsClasses: string[], hazardInfo: HazardInfo[]): string[] {
    const recommendations = new Set<string>();

    // Base recommendations from GHS classes. These cases previously used
    // "GHS_Symbol_01".."09", which the model never emits, so no suggestion
    // was ever produced. Same groupings, keyed by the real class names.
    ghsClasses.forEach(cls => {
      switch (cls) {
        case "GHS_Symbol_EXPLODING_BOMB":
        case "GHS_Symbol_FLAME":
          recommendations.add("safety_goggles");
          recommendations.add("gloves");
          recommendations.add("safety_boots");
          break;
        case "GHS_Symbol_FLAME_OVER_CIRCLE": // oxidizer
        case "GHS_Symbol_CORROSION":
        case "GHS_Symbol_HEALTH_HAZARD":
          recommendations.add("safety_goggles");
          recommendations.add("gloves");
          recommendations.add("respirator");
          break;
        case "GHS_Symbol_GAS_CYLINDER":
          recommendations.add("safety_goggles");
          recommendations.add("gloves");
          break;
        case "GHS_Symbol_SKULL_AND_CROSSBONES":
        case "GHS_Symbol_ENVIRONMENT":
          recommendations.add("respirator");
          recommendations.add("gloves");
          recommendations.add("safety_goggles");
          break;
        case "GHS_Symbol_EXCLAMATION_MARK":
          recommendations.add("gloves");
          recommendations.add("safety_goggles");
          break;
      }
    });

    // Add helmet for all chemical work areas
    if (recommendations.size > 0) {
      recommendations.add("helmet");
    }

    return Array.from(recommendations);
  }

  async function createNewZone() {
    if (!zoneName.trim() || selectedPPE.length === 0) return;

    setCreatingZone(true);
    try {
      // org_id and created_by come from the verified session on the server.
      const res = await apiFetch("/zones", {
        method: "POST",
        body: JSON.stringify({
          name: zoneName.trim(),
          hazard_types: detections?.map(d => d.class) || [],
          required_ppe: selectedPPE,
          additional_requirements: additionalRequirements.trim() || null,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setZones(prev => [...prev, data.zone]);

        // Reset form
        setZoneName("");
        setSelectedPPE([]);
        setAdditionalRequirements("");
        setShowConfirmation(false);
        setDetections(null);
        setHazards([]);
        setRecommendedPPE([]);

        sileo.success({
          title: `Zone “${zoneName.trim()}” created`,
          description: "Its check-in QR code is in the QR codes tab.",
        });
      } else {
        sileo.error({ title: "Zone not created", description: await errorMessage(res, "Try again in a moment.") });
      }
    } catch (error) {
      console.error("Failed to create zone:", error);
      sileo.error({ title: "Zone not created", description: "Can't reach the safety service." });
    } finally {
      setCreatingZone(false);
    }
  }

  function handleCreateZone() {
    if (!zoneName.trim()) {
      setFormError("Enter a zone name.");
      document.getElementById("admin-zone-name")?.focus();
      return;
    }
    if (selectedPPE.length === 0) {
      setFormError("Select at least one PPE requirement.");
      return;
    }
    setFormError(null);
    setShowConfirmation(true);
  }

  if (!scanning && !detections) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ScanSearch size={18} />
            Workplace assessment scanner
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted text-sm mb-4">
            Scan GHS pictograms on chemical products to assess workplace hazards and generate PPE requirements for a new zone.
          </p>
          <Button onClick={() => setScanning(true)} className="w-full">
            <ScanSearch size={16} />
            Start assessment
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (scanning && !detections) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scanning chemical product</CardTitle>
        </CardHeader>
        <CardContent>
          <GHSScanner onResult={handleScanResult} />
          <div className="space-y-2 mt-4">
            <Button
              onClick={() => {
                setScanning(false);
                setLoading(false);
              }}
              variant="outline"
              className="w-full"
            >
              Cancel scan
            </Button>
            <p className="text-xs text-muted text-center">
              Point camera at GHS pictograms on the chemical product label
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield size={18} />
            Assessment results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            onClick={() => {
              setScanning(false);
              setDetections(null);
              setHazards([]);
              setRecommendedPPE([]);
            }}
            variant="outline"
            size="sm"
            className="mb-4"
          >
            Scan another product
          </Button>

          {loading ? (
            <div className="flex items-center gap-2 text-muted text-sm">
              <Loader2 className="animate-spin" size={16} />
              Analyzing hazards and generating PPE recommendations…
            </div>
          ) : (
            <>
              <HazardResultCard
                detections={detections || []}
                hazards={hazards}
                ocrText={ocrText}
                ocrConfidence={ocrConfidence}
                onSearchByName={() => {}}
              />

              {recommendedPPE.length > 0 && (
                <div className="mt-6 border border-ok/30 rounded-lg overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-3 bg-ok/10 border-b border-ok/20">
                    <CheckCircle2 size={16} className="text-ok" />
                    <h3 className="font-display font-semibold text-sm">
                      PPE requirements generated
                    </h3>
                  </div>

                  <div className="p-4 space-y-5">
                    <div>
                      <p className="text-xs text-muted mb-1">
                        Based on the detected hazards:
                      </p>
                      <p className="text-xs text-muted font-mono">
                        {Array.from(new Set(detections?.map(d => d.class.replace("GHS_Symbol_", "").replace(/_/g, " ").toLowerCase()))).join(", ")}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-display font-semibold text-sm mb-3">
                        Required PPE
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {PPE_OPTIONS.map(ppe => (
                          <label key={ppe} className={`flex items-center gap-2 cursor-pointer p-2 rounded-md border transition-colors text-sm ${
                            selectedPPE.includes(ppe)
                              ? "bg-ok/10 border-ok/40"
                              : "bg-raised border-line"
                          }`}>
                            <input
                              type="checkbox"
                              checked={selectedPPE.includes(ppe)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedPPE(prev => [...prev, ppe]);
                                } else {
                                  setSelectedPPE(prev => prev.filter(p => p !== ppe));
                                }
                              }}
                              className="rounded text-ok"
                            />
                            <span className="font-medium capitalize">
                              {ppe.replace(/_/g, ' ')}
                            </span>
                            {recommendedPPE.includes(ppe) && (
                              <span className="ml-auto text-[11px] text-muted">suggested</span>
                            )}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-line pt-4">
                      <h4 className="font-display font-semibold text-sm mb-3 flex items-center gap-2">
                        <Settings size={14} />
                        Additional requirements (optional)
                      </h4>
                      <Textarea
                        aria-label="Additional requirements"
                        value={additionalRequirements}
                        onChange={(e) => setAdditionalRequirements(e.target.value)}
                        placeholder="Training certification required, buddy system mandatory, emergency shower location…"
                        rows={3}
                      />
                    </div>

                    <div className="border-t border-line pt-4">
                      <h4 className="font-display font-semibold text-sm mb-2 flex items-center gap-2">
                        <FolderPlus size={14} />
                        Create work zone
                      </h4>
                      <p className="text-xs text-muted mb-3">
                        Create a monitored work zone with these PPE requirements.
                      </p>
                      <Field label="Zone name" htmlFor="admin-zone-name" error={formError} className="mb-3">
                        <Input
                          id="admin-zone-name"
                          placeholder="e.g. Chemical storage area"
                          value={zoneName}
                          onChange={(e) => setZoneName(e.target.value)}
                          aria-invalid={!!formError && !zoneName.trim()}
                        />
                      </Field>
                      <Button
                        onClick={handleCreateZone}
                        className="w-full"
                        size="lg"
                      >
                        Create zone & generate QR code
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {zones.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Existing zones</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {zones.map(zone => (
                <div key={zone.id} className="p-3 border border-line rounded-lg">
                  <p className="font-display font-semibold text-sm">{zone.name}</p>
                  <p className="text-xs text-muted mt-1">
                    PPE: {zone.required_ppe.join(", ") || "None"}
                  </p>
                  <p className="text-xs text-muted">
                    Hazards: {Array.from(new Set(zone.hazard_types.map(h => h.replace("GHS_Symbol_", "").replace(/_/g, " ").toLowerCase()))).join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Zone Confirmation Dialog */}
      {showConfirmation && detections && (
        <ZoneConfirmationDialog
          zoneName={zoneName}
          detections={detections}
          selectedPPE={selectedPPE}
          additionalRequirements={additionalRequirements}
          onConfirm={createNewZone}
          onCancel={() => setShowConfirmation(false)}
          onEdit={() => setShowConfirmation(false)}
          isCreating={creatingZone}
        />
      )}
    </div>
  );
}
