"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import GHSScanner from "@/components/GHSScanner";
import EnhancedHazardResult from "@/components/EnhancedHazardResult";
import HazmonCardReveal from "@/components/HazmonCardReveal";
import CombinationAlert from "@/components/CombinationAlert";
import QuickActionButtons, { householdQuickActions } from "@/components/QuickActionButtons";
import { householdHazmonService } from "@/lib/hazmonService.household";
import { GHSCategory, HazmonCard, CombinationAlert as CombinationAlertType } from "@/types/hazmon";
import type { Detection } from "@/lib/onnx/inference";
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
  const [detections, setDetections] = useState<Detection[] | null>(null);
  const [hazards, setHazards] = useState<HazardInfo[]>([]);
  const [pubchemData, setPubchemData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showEducation, setShowEducation] = useState(false);

  // Hazmon states
  const [hazmonCard, setHazmonCard] = useState<HazmonCard | null>(null);
  const [isNewDiscovery, setIsNewDiscovery] = useState(false);
  const [combinationAlert, setCombinationAlert] = useState<CombinationAlertType | null>(null);
  const [hazdexStats, setHazdexStats] = useState(householdHazmonService.getHazdexStats());

  // Map GHS class to category
  function mapGHSToCategory(ghsClass: string): GHSCategory | null {
    const mapping: Record<string, GHSCategory> = {
      'GHS_Symbol_FLAME': 'flammable',
      'GHS_Symbol_FLAME_OVER_CIRCLE': 'oxidizing',
      'GHS_Symbol_EXPLODING_BOMB': 'explosive',
      'GHS_Symbol_CORROSION': 'corrosive',
      'GHS_Symbol_SKULL_AND_CROSSBONES': 'acute-toxic',
      'GHS_Symbol_HEALTH_HAZARD': 'health-hazard',
      'GHS_Symbol_EXCLAMATION_MARK': 'irritant',
      'GHS_Symbol_ENVIRONMENT': 'environment',
      'GHS_Symbol_GAS_CYLINDER': 'compressed-gas',
    };
    return mapping[ghsClass] || null;
  }

  // Get GHS fact
  function getGHSFact(category: GHSCategory): string {
    const facts: Record<GHSCategory, string> = {
      'flammable': 'H225: Cairan dan uap sangat mudah terbakar. Dapat menyebabkan kebakaran jika terkena panas, percikan, atau api.',
      'oxidizing': 'H272: Dapat mempercepat atau menyebabkan kebakaran. Oksidator kuat dapat bereaksi hebat dengan bahan organik.',
      'explosive': 'H201: Bahan peledak tidak stabil. Sensitif terhadap benturan, gesekan, api, atau pemanasan.',
      'corrosive': 'H314: Menyebabkan luka bakar kulit parah dan kerusakan mata. Korosif pada logam.',
      'acute-toxic': 'H300/H310/H330: Fatal jika tertelan, terkena kulit, atau terhirup. Racun akut yang sangat berbahaya.',
      'health-hazard': 'H350/H360/H370: Dapat menyebabkan kanker, merusak kesuburan atau janin, atau menyebabkan kerusakan organ.',
      'irritant': 'H315/H319/H335: Menyebabkan iritasi kulit, mata parah, atau saluran pernapasan.',
      'environment': 'H400/H410: Sangat beracun bagi kehidupan akuatik dengan efek jangka panjang.',
      'compressed-gas': 'H280/H281: Gas di bawah tekanan. Dapat meledak jika dipanaskan.',
    };
    return facts[category];
  }

  // Get safety recommendation
  function getSafetyRec(category: GHSCategory): string {
    const recs: Record<GHSCategory, string> = {
      'flammable': 'P210: Jauhkan dari panas, percikan, api. Gunakan sarung tangan nitrile, kacamata safety.',
      'oxidizing': 'P220: Jauhkan dari bahan mudah terbakar. Gunakan sarung tangan neoprene, face shield.',
      'explosive': 'P250: Hindari gesekan, benturan. Hanya personel terlatih. Simpan di tempat sejuk.',
      'corrosive': 'P260/P280: Jangan hirup uap. Gunakan sarung tangan neoprene, face shield, apron tahan asam.',
      'acute-toxic': 'P264/P270/P271: Cuci tangan, jangan makan/minum saat menggunakan. Gunakan respirator, sarung tangan ganda.',
      'health-hazard': 'P201/P281/P308: Dapatkan instruksi khusus. Gunakan APD sesuai. Jika terpajan, hubungi dokter.',
      'irritant': 'P264/P280/P302: Cuci tangan. Gunakan sarung tangan, kacamata. Jika terkena kulit, cuci dengan banyak air.',
      'environment': 'P273/P391/P501: Hindari pelepasan ke lingkungan. Kumpulkan tumpahan. Buang sesuai regulasi B3.',
      'compressed-gas': 'P410/P403: Lindungi dari panas. Simpan di tempat berventilasi. Gunakan kacamata safety.',
    };
    return recs[category];
  }

  async function handleResult(dets: Detection[], text: string, conf: number) {
    setDetections(dets);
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

          if (result.combinationAlert) {
            // Show combination alert after a short delay
            setTimeout(() => {
              setCombinationAlert(result.combinationAlert!);
            }, 1500);
          }

          // Update stats
          setHazdexStats(householdHazmonService.getHazdexStats());
        } catch (error) {
          console.error('Hazmon processing error:', error);
        }
      }
    }

    await lookupHazards(dets.map((d) => d.class));

    // Log scan (no OCR needed anymore)
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/scans/household`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hazard_detected: dets.map((d) => d.class),
        session_id: crypto.randomUUID(),
      }),
    }).catch(() => {});
  }

  async function lookupHazards(classes: string[]) {
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/pubchem/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ghs_classes: classes, product_name_text: null }),
      });
      const data = await res.json();
      setHazards(data.hazards || []);
      setPubchemData(data.pubchem_compound);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen bg-[#F7F4EC] text-[#1C1A16] font-body px-6 py-10 pt-24">
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap");
        .font-display { font-family: "Space Grotesk", sans-serif; }
        .font-hand { font-family: "Kalam", cursive; }
        .font-body { font-family: "Inter", sans-serif; }
      `}</style>
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.3]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(transparent, transparent 35px, #D8D2C2 35px, #D8D2C2 36px)",
        }}
      />

      <div className="relative z-10 max-w-3xl mx-auto">
        {/* ---- top bar: back + page identity, always visible so orientation is clear ---- */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[#5B5548] hover:text-[#1C1A16] transition-colors"
          >
            <ArrowLeft size={14} /> Home
          </Link>
          <Link
            href="/hazdex"
            className="inline-flex items-center gap-1.5 text-sm font-medium border border-dashed border-[#1C1A16]/30 rounded-full px-3 py-1 hover:border-[#1C1A16]/70 transition-colors"
          >
            <BookMarked size={14} />
            {hazdexStats.totalCollected}/{hazdexStats.totalPossible} logged
          </Link>
        </div>

        {/* ---- page identity: what tool this is, no ambiguity ---- */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <span className="font-hand text-[#B8481E] text-base -rotate-1 inline-block mb-2">
            household chemical scanner
          </span>
          <h1 className="font-display text-2xl md:text-3xl font-bold mb-2">
            Scan a hazard label
          </h1>
          <p className="text-[#5B5548] text-sm max-w-lg">
            Point your camera at the pictogram on a household product. Detection
            runs on your device — nothing is uploaded just to read a label.
          </p>
        </motion.div>

        {/* ---- quick nav ---- */}
        {!detections && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="mb-6"
          >
            <QuickActionButtons actions={householdQuickActions} />
          </motion.div>
        )}

        {/* ---- collapsible safety reference, so it doesn't compete with the scanner ---- */}
        {!detections && (
          <div className="mb-8 border border-dashed border-[#1C1A16]/30 rounded-sm bg-[#FBF9F3]">
            <button
              onClick={() => setShowEducation((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-left"
            >
              <span className="inline-flex items-center gap-2 font-display font-semibold text-sm">
                <BookOpen size={16} />
                Safety reference — storage, mixing, emergencies, disposal
              </span>
              <ChevronDown
                size={16}
                className={`transition-transform ${showEducation ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {showEducation && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-5 pt-1 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[SAFETY_EDUCATION.storage, SAFETY_EDUCATION.mixing].map((section) => {
                        const Icon = section.icon;
                        const items = "tips" in section ? section.tips : section.dangers;
                        return (
                          <div key={section.title} className="border border-dashed border-[#1C1A16]/25 rounded-sm p-4">
                            <h3 className="font-display font-semibold text-sm mb-2 flex items-center gap-2">
                              <Icon size={15} className="text-[#B8481E]" />
                              {section.title}
                            </h3>
                            <ul className="space-y-1.5 text-xs text-[#5B5548] leading-relaxed">
                              {items.map((item, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="text-[#1C1A16]/40 flex-shrink-0">—</span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[SAFETY_EDUCATION.emergency, SAFETY_EDUCATION.disposal].map((section) => {
                        const Icon = section.icon;
                        const items = "actions" in section ? section.actions : section.guidelines;
                        return (
                          <div key={section.title} className="border border-dashed border-[#1C1A16]/25 rounded-sm p-4">
                            <h3 className="font-display font-semibold text-sm mb-2 flex items-center gap-2">
                              <Icon size={15} className="text-[#B8481E]" />
                              {section.title}
                            </h3>
                            <ul className="space-y-1.5 text-xs text-[#5B5548] leading-relaxed">
                              {items.map((item, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="text-[#1C1A16]/40 flex-shrink-0">—</span>
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>

                    {/* emergency numbers, kept unmistakably serious even in the paper theme */}
                    <div className="border-2 border-[#B8481E]/40 rounded-sm p-4 bg-[#B8481E]/5">
                      <div className="flex items-center justify-center gap-8 flex-wrap text-center">
                        <div>
                          <p className="text-xs text-[#5B5548] mb-1 flex items-center gap-1 justify-center">
                            <PhoneCall size={12} /> Poison Control (US)
                          </p>
                          <a href="tel:18002221222" className="text-lg font-display font-bold text-[#B8481E] hover:underline">
                            1-800-222-1222
                          </a>
                        </div>
                        <div className="h-8 w-px bg-[#1C1A16]/15" />
                        <div>
                          <p className="text-xs text-[#5B5548] mb-1 flex items-center gap-1 justify-center">
                            <PhoneCall size={12} /> Emergency Services
                          </p>
                          <a href="tel:911" className="text-lg font-display font-bold text-[#B8481E] hover:underline">
                            911
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ---- the scanner itself: the primary action on this page ---- */}
        <GHSScanner onResult={handleResult} />

        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center mt-8"
          >
            <div className="inline-flex items-center justify-center gap-2 text-[#5B5548] font-hand text-base">
              <Loader2 className="animate-spin" size={18} />
              <span>reading the label…</span>
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {detections && !loading && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5 }}
              className="mt-8"
            >
              <EnhancedHazardResult
                detections={detections}
                hazards={hazards}
                pubchemData={pubchemData}
              />

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-center mt-8"
              >
                <button
                  onClick={() => {
                    setDetections(null);
                    setHazards([]);
                    setPubchemData(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm text-[#B8481E] hover:underline font-display font-semibold"
                >
                  <ArrowLeft size={14} /> Scan another product
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hazmon Card Reveal */}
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
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {/* Combination Alert */}
        {combinationAlert && (
          <CombinationAlert
            combination={combinationAlert}
            onClose={() => setCombinationAlert(null)}
            onViewProcedure={() => {
              setCombinationAlert(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}
      </div>
    </main>
  );
}
