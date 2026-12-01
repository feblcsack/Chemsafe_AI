"use client";

import { useState } from "react";
import { useHouseholdHazdex } from "@/lib/useHouseholdHazdex";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sileo } from "sileo";
import GHSScanner from "@/components/GHSScanner";
import EnhancedHazardResult from "@/components/EnhancedHazardResult";
import HazmonCardReveal from "@/components/HazmonCardReveal";
import CombinationAlert from "@/components/CombinationAlert";
import { householdHazmonService } from "@/lib/hazmonService.household";
import { GHSCategory, HazmonCard, CombinationAlert as CombinationAlertType } from "@/types/hazmon";
import { getGHSByCategory, getGHSByClass } from "@/lib/ghs";
import type { Detection } from "@/lib/onnx/inference";
import { apiFetch, apiJson } from "@/lib/api";
import PageHeader from "@/components/PageHeader";
import {
  ArrowLeft,
  Loader2,
  BookOpen,
  ShieldCheck,
  AlertTriangle,
  BookMarked,
  PhoneCall,
  Recycle,
  FlaskConical,
  ChevronDown,
} from "lucide-react";

interface PubChemCompound {
  cid?: number;
  IUPACName?: string;
  MolecularFormula?: string;
  CanonicalSMILES?: string;
}

interface HazardInfo {
  class: string;
  label: string;
  plain_meaning: string;
  safety_tips: string[];
}

// Educational content for household chemical safety
const SAFETY_EDUCATION = {
  storage: {
    title: "Safe storage",
    icon: ShieldCheck,
    tips: [
      "Store chemicals in original containers with labels intact",
      "Keep hazardous products in locked cabinets away from children",
      "Never store chemicals near food or in food containers",
      "Separate incompatible chemicals (acids away from bases)",
      "Store in cool, dry, well-ventilated areas away from heat sources"
    ]
  },
  mixing: {
    title: "Never mix these",
    icon: FlaskConical,
    dangers: [
      "Bleach + Ammonia → Toxic chloramine gas",
      "Bleach + Vinegar → Toxic chlorine gas",
      "Bleach + Rubbing Alcohol → Chloroform (toxic)",
      "Hydrogen Peroxide + Vinegar → Corrosive peracetic acid",
      "Drain Cleaner + Drain Cleaner (different brands) → Explosive reaction"
    ]
  },
  emergency: {
    title: "If something goes wrong",
    icon: AlertTriangle,
    actions: [
      "Skin contact: Remove contaminated clothing, rinse with water for 15+ minutes",
      "Eye contact: Flush eyes with water for 15+ minutes, seek medical attention",
      "Inhalation: Move to fresh air immediately, call poison control if symptoms persist",
      "Ingestion: DO NOT induce vomiting, call poison control immediately",
      "Spill: Ventilate area, wear protective gear, follow product cleanup instructions"
    ]
  },
  disposal: {
    title: "Proper disposal",
    icon: Recycle,
    guidelines: [
      "Never pour chemicals down the drain (can damage pipes/environment)",
      "Check local hazardous waste collection programs",
      "Small amounts: Follow product label disposal instructions",
      "Large amounts: Contact local waste management authority",
      "Empty containers: Rinse thoroughly before recycling if allowed"
    ]
  }
};

export default function ScanPage() {
  const router = useRouter();
  const [detections, setDetections] = useState<Detection[] | null>(null);
  const [hazards, setHazards] = useState<HazardInfo[]>([]);
  const [pubchemData, setPubchemData] = useState<PubChemCompound | null>(null);
  const [loading, setLoading] = useState(false);
  const [showEducation, setShowEducation] = useState(false);

  // Hazmon states
  const [hazmonCard, setHazmonCard] = useState<HazmonCard | null>(null);
  const [isNewDiscovery, setIsNewDiscovery] = useState(false);
  const [combinationAlert, setCombinationAlert] = useState<CombinationAlertType | null>(null);
  // Read via useSyncExternalStore: reading localStorage during render
  // caused a server/client hydration mismatch.
  const hazdexStats = useHouseholdHazdex()?.stats ?? null;

  // Map GHS class to category (backed by the shared GHS reference data)
  function mapGHSToCategory(ghsClass: string): GHSCategory | null {
    return getGHSByClass(ghsClass)?.category ?? null;
  }

  // Get GHS fact — sourced from the shared GHS reference data so the
  // wording matches the landing page and stays in English everywhere.
  function getGHSFact(category: GHSCategory): string {
    const info = getGHSByCategory(category);
    return info ? `${info.hCode}: ${info.hStatement}` : "Hazard details unavailable.";
  }

  // Get safety recommendation
  function getSafetyRec(category: GHSCategory): string {
    return getGHSByCategory(category)?.ppeRecommendation ?? "Follow standard PPE precautions for this hazard class.";
  }

  async function handleResult(dets: Detection[], text: string, conf: number) {
    setDetections(dets);
    if (dets.length === 0) {
      sileo.info({
        title: "No hazard pictogram found",
        description: "Try more light and fill the frame with the red diamond on the label.",
      });
    }
    setShowEducation(false);

    // Process Hazmon for the primary detection
    if (dets.length > 0) {
      const primaryDetection = dets.reduce((prev, current) =>
        current.confidence > prev.confidence ? current : prev
      );

      const ghsCategory = mapGHSToCategory(primaryDetection.class);

      if (ghsCategory) {
        try {
          const result = await householdHazmonService.processGHSScan({
            ghsCategory,
            productName: text || 'Household Chemical',
            ghsFact: getGHSFact(ghsCategory),
            safetyRecommendation: getSafetyRec(ghsCategory),
            safetyScore: Math.min(5, Math.ceil(primaryDetection.confidence * 5)),
          });

          setHazmonCard(result.hazmonCard);
          setIsNewDiscovery(result.isNewDiscovery);
          // A first catch gets the full card reveal; a repeat gets a quiet note.
          if (!result.isNewDiscovery) {
            sileo.success({
              title: `${result.hazmonCard.name} logged again`,
              description: `Seen ${result.hazmonCard.timesEncountered} times on this device.`,
              button: { title: "Open Hazdex", onClick: () => router.push("/hazdex") },
            });
          }

          if (result.combinationAlert) {
            // Show combination alert after a short delay
            setTimeout(() => {
              setCombinationAlert(result.combinationAlert!);
            }, 1500);
          }

        } catch (error) {
          console.error('Hazmon processing error:', error);
        }
      }
    }

    await lookupHazards(dets.map((d) => d.class));

    // Anonymous, fire-and-forget usage log.
    apiFetch("/scans/household", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        hazard_detected: dets.map((d) => d.class),
        session_id: crypto.randomUUID(),
      }),
    }).catch(() => {});
  }

  async function lookupHazards(classes: string[]) {
    setLoading(true);
    try {
      const data = await apiJson<{ hazards: HazardInfo[]; pubchem_compound: PubChemCompound | null }>(
        "/pubchem/lookup",
        { method: "POST", auth: false, body: JSON.stringify({ ghs_classes: classes, product_name_text: null }) },
        "Hazard details are unavailable right now."
      );
      setHazards(data.hazards || []);
      setPubchemData(data.pubchem_compound);
    } catch (e) {
      // The on-device result is still shown; only the extra detail is missing.
      setHazards([]);
      setPubchemData(null);
      sileo.warning({ title: "Showing on-device result only", description: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }

  const sections = [
    { ...SAFETY_EDUCATION.storage, items: SAFETY_EDUCATION.storage.tips },
    { ...SAFETY_EDUCATION.mixing, items: SAFETY_EDUCATION.mixing.dangers },
    { ...SAFETY_EDUCATION.emergency, items: SAFETY_EDUCATION.emergency.actions },
    { ...SAFETY_EDUCATION.disposal, items: SAFETY_EDUCATION.disposal.guidelines },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-24 sm:px-6 sm:pt-28">
      <PageHeader
        title="Scan a hazard label"
        description="Point your camera at the pictogram on a product. Detection runs on your device; nothing is uploaded to read a label."
        actions={
          hazdexStats && (
            <Link
              href="/hazdex"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium shadow-[var(--shadow-card)] transition-colors hover:bg-raised"
            >
              <BookMarked size={16} aria-hidden />
              <span className="tabular">{hazdexStats.totalCollected}/{hazdexStats.totalPossible}</span> logged
            </Link>
          )
        }
      />

      <GHSScanner onResult={handleResult} />

      {loading && (
        <p role="status" className="mt-8 flex items-center justify-center gap-2 text-muted">
          <Loader2 className="animate-spin" size={18} aria-hidden />
          Looking up hazard details…
        </p>
      )}

      {detections && !loading && (
        <div className="mt-8">
          <EnhancedHazardResult detections={detections} hazards={hazards} pubchemData={pubchemData} />
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => {
                setDetections(null);
                setHazards([]);
                setPubchemData(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-hazard hover:underline"
            >
              <ArrowLeft size={15} aria-hidden /> Scan another product
            </button>
          </div>
        </div>
      )}

      {/* Safety reference: collapsed so it never competes with the scanner. */}
      {!detections && (
        <details
          open={showEducation}
          onToggle={(e) => setShowEducation((e.target as HTMLDetailsElement).open)}
          className="group mt-8 rounded-[var(--radius-panel)] border border-line bg-surface"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <BookOpen size={16} aria-hidden />
              Household safety reference: storage, mixing, emergencies, disposal
            </span>
            <ChevronDown size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t border-line p-4">
            {/* Emergency numbers first: the reason most people open this. */}
            <div className="flex flex-wrap gap-x-8 gap-y-3 rounded-[var(--radius-control)] border border-danger/50 bg-danger/10 p-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs text-muted"><PhoneCall size={12} aria-hidden /> Poison Control (US)</p>
                <a href="tel:18002221222" className="tabular text-lg font-semibold text-danger hover:underline">1-800-222-1222</a>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs text-muted"><PhoneCall size={12} aria-hidden /> Emergency services (US)</p>
                <a href="tel:911" className="tabular text-lg font-semibold text-danger hover:underline">911</a>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <section key={section.title} className="rounded-[var(--radius-control)] border border-line p-4">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <Icon size={15} className="text-hazard" aria-hidden />
                      {section.title}
                    </h3>
                    <ul className="space-y-1.5 text-sm leading-relaxed text-muted">
                      {section.items.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span aria-hidden className="ghs-diamond mt-2 text-line-strong" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        </details>
      )}

      {hazmonCard && (
        <HazmonCardReveal
          hazmonCard={hazmonCard}
          isNew={isNewDiscovery}
          onClose={() => {
            setHazmonCard(null);
            setIsNewDiscovery(false);
          }}
          onViewSafety={() => {
            setHazmonCard(null);
            document.querySelector("[data-hazard-result]")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      )}

      {combinationAlert && (
        <CombinationAlert
          combination={combinationAlert}
          onClose={() => setCombinationAlert(null)}
          onViewProcedure={() => {
            setCombinationAlert(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </main>
  );
}
