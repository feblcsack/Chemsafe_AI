"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import GHSScanner from "@/components/GHSScanner";
import type { Detection } from "@/lib/onnx/inference";
import { resolveCurrentUserContext } from "../../../../lib/supabase/userContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2, ArrowLeft, ScanLine, ClipboardCheck, Flag } from "lucide-react";

const SUGGESTED_PPE: Record<string, string[]> = {
  GHS_Symbol_CORROSION: ["gloves", "goggles"],
  GHS_Symbol_FLAME: ["fire-resistant suit"],
  GHS_Symbol_HEALTH_HAZARD: ["mask", "gloves"],
  GHS_Symbol_SKULL_AND_CROSSBONES: ["mask", "gloves", "goggles"],
  GHS_Symbol_GAS_CYLINDER: ["goggles"],
};

const STEPS = [
  { key: "scan", label: "Scan", icon: ScanLine },
  { key: "confirm", label: "Confirm", icon: ClipboardCheck },
  { key: "done", label: "Done", icon: Flag },
] as const;

export default function NewZonePage() {
  const [step, setStep] = useState<"scan" | "confirm" | "done">("scan");
  const [zoneName, setZoneName] = useState("");
  const [detections, setDetections] = useState<Detection[]>([]);
  const [ppe, setPpe] = useState<string[]>([]);
  const [createdZoneId, setCreatedZoneId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const router = useRouter();

  function handleScanResult(dets: Detection[], text: string, confidence: number) {
    setDetections(dets);
    setOcrText(text);

    // Enhanced PPE recommendations
    const suggested = new Set<string>();
    dets.forEach((d) => {
      const recommendations = SUGGESTED_PPE[d.class] || [];
      recommendations.forEach((p) => suggested.add(p));

      // Additional smart recommendations based on GHS classes
      if (d.class === "GHS_Symbol_EXPLODING_BOMB" || d.class === "GHS_Symbol_FLAME") {
        suggested.add("safety_boots");
        suggested.add("helmet");
      } else if (d.class === "GHS_Symbol_CORROSION" || d.class === "GHS_Symbol_SKULL_AND_CROSSBONES") {
        suggested.add("respirator");
        suggested.add("face_shield");
      } else if (d.class === "GHS_Symbol_HEALTH_HAZARD") {
        suggested.add("gloves");
        suggested.add("respirator");
      }
    });

    // Always recommend basic PPE for chemical environments
    if (dets.length > 0) {
      suggested.add("safety_goggles");
      suggested.add("gloves");
    }

    setPpe(Array.from(suggested));
    setStep("confirm");
  }

  async function handleConfirm() {
    setIsLoading(true);
    try {
      const context = await resolveCurrentUserContext();

      if (!context.user) {
        router.push("/login");
        return;
      }

      if (!context.orgId) {
        alert("Gagal mengambil data organisasi. Coba muat ulang.");
        return;
      }

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/zones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: context.orgId,
          name: zoneName,
          hazard_types: detections.map((d) => d.class),
          required_ppe: ppe,
          created_by: context.user.id,
        }),
      });

      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        throw new Error(errorBody?.detail || errorBody?.message || `API Error: ${res.statusText}`);
      }

      const data = await res.json();
      setCreatedZoneId(data.zone.id);
      setStep("done");
    } catch (error) {
      console.error("Error creating zone:", error);
      alert("Terjadi kesalahan saat menyimpan zone.");
    } finally {
      setIsLoading(false);
    }
  }

  const currentIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <main className="min-h-screen bg-ink text-paper">
      <div className="border-b border-white/10 px-6 py-4">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-steel hover:text-paper transition-colors"
          >
            <ArrowLeft size={13} /> Dashboard
          </Link>
          <span className="text-xs text-steel">New zone assessment</span>
        </div>
      </div>

      <div className="max-w-md mx-auto px-6 py-8">
        {/* Step indicator — always visible so the admin knows exactly where they are */}
        <div className="flex items-center mb-8">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const isActive = i === currentIndex;
            const isDone = i < currentIndex;
            return (
              <div key={s.key} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                      isDone
                        ? "bg-safe/20 border-safe text-safe"
                        : isActive
                        ? "bg-hazard/15 border-hazard text-hazard"
                        : "bg-white/5 border-white/15 text-steel"
                    }`}
                  >
                    {isDone ? <CheckCircle2 size={15} /> : <Icon size={14} />}
                  </div>
                  <span className={`text-[10px] font-medium ${isActive ? "text-paper" : "text-steel"}`}>
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`h-px flex-1 mx-2 mb-4 ${isDone ? "bg-safe/40" : "bg-white/10"}`} />
                )}
              </div>
            );
          })}
        </div>

        {step === "scan" && (
          <div>
            <h1 className="font-display text-lg font-bold mb-1">Assess the zone</h1>
            <p className="text-steel text-xs mb-5">
              Name the zone, then scan a representative chemical label to detect hazards.
            </p>
            <Input
              placeholder="Zone name (e.g. Chemical Storage Warehouse)"
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              className="mb-4"
              required
            />
            <GHSScanner onResult={(dets, text, conf) => handleScanResult(dets, text, conf)} />
          </div>
        )}

        {step === "confirm" && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-lg font-bold mb-1">Confirm requirements</h1>
              <p className="text-steel text-xs">
                Review the detected hazards and adjust PPE requirements before saving.
              </p>
            </div>

            <Card className="bg-white/[0.02] border-white/10">
              <CardContent className="pt-4 pb-4">
                <p className="font-display font-semibold text-xs uppercase tracking-wide text-steel mb-2">
                  Detected hazards
                </p>
                <ul className="text-sm space-y-1">
                  {detections.map((d, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-hazard" />
                      {d.class.replace("GHS_Symbol_", "")}
                    </li>
                  ))}
                  {detections.length === 0 && (
                    <li className="text-steel text-xs">No pictograms detected on this scan.</li>
                  )}
                </ul>
              </CardContent>
            </Card>

            <div>
              <p className="font-display font-semibold text-xs uppercase tracking-wide text-steel mb-2">
                Required PPE (edit if needed)
              </p>
              <Input
                value={ppe.join(", ")}
                onChange={(e) => setPpe(e.target.value.split(",").map((s) => s.trim()))}
              />
            </div>

            <Button
              onClick={handleConfirm}
              className="w-full"
              disabled={isLoading || !zoneName.trim()}
            >
              {isLoading ? "Saving…" : "Save zone and generate QR"}
            </Button>
            {!zoneName.trim() && (
              <p className="text-[11px] text-steel text-center">Go back and name the zone to continue.</p>
            )}
          </div>
        )}

        {step === "done" && createdZoneId && (
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 text-safe font-display font-semibold text-sm">
              <CheckCircle2 size={18} /> Zone created successfully
            </div>
            <div className="bg-white p-4 inline-block rounded">
              <QRCodeSVG value={createdZoneId} size={200} />
            </div>
            <p className="text-sm text-steel max-w-xs mx-auto">
              Print or display this QR code at the work zone. Workers scan it to check in.
            </p>
            <Button variant="link" onClick={() => router.push("/admin/dashboard")}>
              Back to dashboard
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
