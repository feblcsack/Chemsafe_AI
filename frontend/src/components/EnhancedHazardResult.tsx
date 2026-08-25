"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import {
  Shield,
  ExternalLink,
  ChevronDown,
  PhoneCall,
  CheckCircle2,
  FlaskConical,
  Leaf,
  ClipboardList,
  Gauge,
} from "lucide-react";
import { getGHSByClass } from "@/lib/ghs";
import type { Detection } from "@/lib/onnx/inference";

interface HazardInfo {
  class: string;
  label: string;
  plain_meaning: string;
  safety_tips: string[];
}

interface Props {
  detections: Detection[];
  hazards: HazardInfo[];
  pubchemData?: any;
}

function calculateSafetyScore(hazards: HazardInfo[]): {
  score: number;
  level: string;
  accent: "danger" | "caution" | "safe";
} {
  const severityWeights: Record<string, number> = {
    SKULL_AND_CROSSBONES: 10,
    EXPLODING_BOMB: 9,
    HEALTH_HAZARD: 8,
    CORROSION: 7,
    FLAME: 6,
    FLAME_OVER_CIRCLE: 6,
    GAS_CYLINDER: 5,
    EXCLAMATION_MARK: 4,
    ENVIRONMENT: 3,
  };

  let totalWeight = 0;
  hazards.forEach((h) => {
    const key = h.class.replace("GHS_Symbol_", "");
    totalWeight += severityWeights[key] || 3;
  });

  const maxPossible = Math.max(hazards.length, 1) * 10;
  const score = Math.max(0, 100 - Math.round((totalWeight / maxPossible) * 100));

  if (score < 40) return { score, level: "High risk", accent: "danger" };
  if (score < 70) return { score, level: "Moderate risk", accent: "caution" };
  return { score, level: "Lower risk", accent: "safe" };
}

const ACCENT_COLORS: Record<string, string> = {
  danger: "#B8481E",
  caution: "#1C1A16",
  safe: "#3D6B4F",
};

function generateAlternatives(hazards: HazardInfo[]): Array<{ name: string; reason: string }> {
  const templates: Record<string, Array<{ name: string; reason: string }>> = {
    CORROSION: [
      { name: "Vinegar-based cleaner", reason: "Mild acidity, no corrosive burn risk" },
      { name: "Baking soda paste", reason: "Abrasive alternative, safe on skin" },
    ],
    FLAME: [
      { name: "Water-based cleaner", reason: "Non-flammable formulation" },
      { name: "Steam cleaner", reason: "No chemical solvent required" },
    ],
    SKULL_AND_CROSSBONES: [
      { name: "Professional pest control", reason: "Trained application, controlled dosing" },
      { name: "Natural deterrents", reason: "Non-toxic, no acute poisoning risk" },
    ],
  };

  const out: Array<{ name: string; reason: string }> = [];
  hazards.forEach((h) => {
    const key = h.class.replace("GHS_Symbol_", "");
    const matches = templates[key];
    if (matches) {
      matches.forEach((m) => {
        if (out.length < 3 && !out.find((o) => o.name === m.name)) out.push(m);
      });
    }
  });
  if (out.length === 0) {
    out.push(
      { name: "Eco-friendly cleaner", reason: "Plant-based formula, lower hazard profile" },
      { name: "DIY natural solution", reason: "Common household items, no PPE needed" }
    );
  }
  return out;
}

export default function EnhancedHazardResult({ detections, hazards, pubchemData }: Props) {
  const [expandedHazard, setExpandedHazard] = useState<string | null>(
    hazards[0]?.class ?? null
  );
  const [showAlternatives, setShowAlternatives] = useState(false);

  const safety = calculateSafetyScore(hazards);
  const alternatives = generateAlternatives(hazards);
  const accentColor = ACCENT_COLORS[safety.accent];

  return (
    <div className="space-y-5">
      {/* ---- Risk summary — ink gauge, no borrowed blue/purple/slate tokens ---- */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-sm border border-dashed border-[#1C1A16]/30 bg-[#FBF9F3] p-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-hand text-[#B8481E] text-sm -rotate-1 mb-1">scan complete</p>
            <h3 className="font-display text-2xl font-bold leading-tight" style={{ color: accentColor }}>
              {safety.level}
            </h3>
            <p className="text-xs text-[#5B5548] mt-1">
              {hazards.length} hazard{hazards.length !== 1 ? "s" : ""} identified from the scan
            </p>
          </div>

          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 16 }}
            className="relative w-20 h-20 flex-shrink-0"
          >
            <svg className="w-full h-full -rotate-90">
              <circle cx="40" cy="40" r="34" strokeWidth="7" fill="none" className="stroke-[#1C1A16]/10" />
              <motion.circle
                cx="40"
                cy="40"
                r="34"
                strokeWidth="7"
                fill="none"
                stroke={accentColor}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 34}
                initial={{ strokeDashoffset: 2 * Math.PI * 34 }}
                animate={{ strokeDashoffset: 2 * Math.PI * 34 * (1 - safety.score / 100) }}
                transition={{ duration: 0.9, delay: 0.25, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="font-display font-bold text-lg" style={{ color: accentColor }}>
                {safety.score}
              </span>
            </div>
          </motion.div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-dashed border-[#1C1A16]/20 bg-[#F7F4EC] px-3 py-2.5">
          <Gauge size={15} className="text-[#5B5548] mt-0.5 flex-shrink-0" />
          <p className="text-xs text-[#5B5548] leading-relaxed">
            {safety.score < 70
              ? "Treat this with full precautions — don't rely on partial PPE or a quick handling window."
              : "Still hazardous. Follow the PPE and storage guidance below even at a lower relative score."}
          </p>
        </div>
      </motion.div>

      {/* ---- Per-hazard breakdown ---- */}
      <div className="space-y-3">
        <h3 className="font-display font-semibold text-sm flex items-center gap-2 px-1">
          <ClipboardList size={16} className="text-[#B8481E]" />
          What was detected
        </h3>

        {hazards.map((hazard, index) => {
          const info = getGHSByClass(hazard.class);
          const isExpanded = expandedHazard === hazard.class;
          const detection = detections.find((d) => d.class === hazard.class);
          const Icon = info?.icon ?? Shield;
          const isDanger = (info?.signalWord ?? "Warning") === "Danger";

          return (
            <motion.div
              key={hazard.class}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              className="rounded-sm border border-dashed border-[#1C1A16]/30 bg-[#FBF9F3] overflow-hidden"
            >
              <button
                onClick={() => setExpandedHazard(isExpanded ? null : hazard.class)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center border-2 border-dashed flex-shrink-0"
                    style={{
                      borderColor: isDanger ? "#B8481E" : "#1C1A16",
                      backgroundColor: isDanger ? "#B8481E12" : "#1C1A1608",
                    }}
                  >
                    <Icon size={18} strokeWidth={1.7} className={isDanger ? "text-[#B8481E]" : "text-[#1C1A16]/70"} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-sm truncate">{info?.title ?? hazard.label}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {info && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider rounded-full px-1.5 py-0.5 ${
                            isDanger
                              ? "bg-[#B8481E] text-[#F7F4EC]"
                              : "border border-[#1C1A16]/40 text-[#5B5548]"
                          }`}
                        >
                          {info.signalWord}
                        </span>
                      )}
                      {detection && (
                        <span className="text-[10px] text-[#8A8478] font-hand">
                          {Math.round(detection.confidence * 100)}% match
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <motion.div animate={{ rotate: isExpanded ? 180 : 0 }} transition={{ duration: 0.2 }} className="flex-shrink-0">
                  <ChevronDown size={16} className="text-[#8A8478]" />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-1 space-y-3 border-t border-dashed border-[#1C1A16]/15">
                      <p className="text-sm text-[#5B5548] leading-relaxed pt-3">
                        {info?.plainMeaning ?? hazard.plain_meaning}
                      </p>

                      {info && (
                        <p className="text-[10px] text-[#1C1A16]/50 font-mono">
                          {info.pictogramCode} · {info.hCode} — {info.hStatement}
                        </p>
                      )}

                      <div className="rounded-sm border border-dashed border-[#1C1A16]/25 bg-[#F7F4EC] p-3">
                        <h4 className="font-display font-semibold text-xs mb-2 flex items-center gap-1.5">
                          <Shield size={13} className="text-[#3D6B4F]" />
                          Handling &amp; PPE
                        </h4>
                        <ul className="space-y-1.5">
                          {(hazard.safety_tips.length > 0
                            ? hazard.safety_tips
                            : info
                            ? [info.ppeRecommendation]
                            : []
                          ).map((tip, i) => (
                            <motion.li
                              key={i}
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.06 * i }}
                              className="flex gap-2 text-xs text-[#5B5548]"
                            >
                              <CheckCircle2 size={13} className="text-[#3D6B4F] flex-shrink-0 mt-0.5" />
                              <span>{tip}</span>
                            </motion.li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href="https://www.osha.gov/hazcom"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8481E] hover:underline"
                      >
                        <ExternalLink size={12} />
                        Learn more from OSHA
                      </a>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* ---- PubChem data, restyled to the paper theme instead of borrowed blue ---- */}
      {pubchemData && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-sm border border-dashed border-[#1C1A16]/30 bg-[#FBF9F3] p-4"
        >
          <h3 className="font-display font-semibold text-sm flex items-center gap-2 mb-3">
            <FlaskConical size={15} className="text-[#B8481E]" />
            Chemical reference
          </h3>
          <div className="space-y-2.5 text-sm">
            {pubchemData.IUPACName && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#8A8478] font-bold">IUPAC name</span>
                <p className="text-[#1C1A16]">{pubchemData.IUPACName}</p>
              </div>
            )}
            {pubchemData.MolecularFormula && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#8A8478] font-bold">Formula</span>
                <p className="font-mono text-[#1C1A16] bg-[#F7F4EC] border border-dashed border-[#1C1A16]/20 rounded-sm px-2 py-1 w-fit mt-0.5">
                  {pubchemData.MolecularFormula}
                </p>
              </div>
            )}
            {pubchemData.cid && (
              <a
                href={`https://pubchem.ncbi.nlm.nih.gov/compound/${pubchemData.cid}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#B8481E] hover:underline pt-1"
              >
                <ExternalLink size={13} />
                View full PubChem record
              </a>
            )}
          </div>
        </motion.div>
      )}

      {/* ---- Lower-risk alternatives — reframed from "AI-suggested" marketing
             copy to a grounded, practical tip box in the same visual language ---- */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-sm border border-dashed border-[#1C1A16]/30 overflow-hidden"
      >
        <button
          onClick={() => setShowAlternatives((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-left bg-[#EFEADA]"
        >
          <span className="font-display font-semibold text-sm flex items-center gap-2">
            <Leaf size={15} className="text-[#3D6B4F]" />
            Lower-risk alternatives to consider
          </span>
          <motion.div animate={{ rotate: showAlternatives ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown size={16} className="text-[#8A8478]" />
          </motion.div>
        </button>

        <AnimatePresence initial={false}>
          {showAlternatives && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden bg-[#FBF9F3]"
            >
              <div className="p-4 space-y-2.5">
                {alternatives.map((alt, i) => (
                  <motion.div
                    key={alt.name}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-start gap-3 rounded-sm border border-dashed border-[#1C1A16]/20 bg-[#F7F4EC] px-3 py-2.5"
                  >
                    <Leaf size={15} className="text-[#3D6B4F] flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-display font-semibold text-sm">{alt.name}</p>
                      <p className="text-xs text-[#5B5548] mt-0.5">{alt.reason}</p>
                    </div>
                  </motion.div>
                ))}
                <p className="text-[10px] text-[#8A8478] pt-1 text-center font-hand text-xs">
                  general suggestions — check compatibility with your specific task before switching
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ---- Quick actions, matching the rest of the app's button styles ---- */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex flex-wrap gap-3 justify-center pt-1 pb-2"
      >
        <a
          href="tel:18002221222"
          className="inline-flex items-center gap-2 rounded-md border border-[#1C1A16]/25 px-4 py-2 text-sm font-medium hover:border-[#1C1A16] transition-colors"
        >
          <PhoneCall size={14} className="text-[#B8481E]" />
          Call Poison Control
        </a>
        <a
          href="https://www.osha.gov/hazcom"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md border border-[#1C1A16]/25 px-4 py-2 text-sm font-medium hover:border-[#1C1A16] transition-colors"
        >
          <ExternalLink size={14} className="text-[#5B5548]" />
          OSHA Guidelines
        </a>
      </motion.div>
    </div>
  );
}
