"use client";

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
  danger: "#b54d17",
  caution: "#5f574f",
  safe: "#1c1917",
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
    <div className="space-y-5" data-hazard-result>
      {/* ---- Risk summary ---- */}
      <div
        className="rounded-xl border border-line bg-surface p-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold leading-tight" style={{ color: accentColor }}>
              {safety.level}
            </h3>
            <p className="text-xs text-muted mt-1">
              {hazards.length} hazard{hazards.length !== 1 ? "s" : ""} identified from the scan
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="tabular text-3xl font-semibold leading-none" style={{ color: accentColor }}>
              {safety.score}
              <span className="text-base font-normal text-muted">/100</span>
            </p>
            <p className="mt-1 text-xs text-muted">Safety score</p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-canvas px-3 py-2.5">
          <Gauge size={15} className="text-muted mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted leading-relaxed">
            {safety.score < 70
              ? "Treat this with full precautions — don't rely on partial PPE or a quick handling window."
              : "Still hazardous. Follow the PPE and storage guidance below even at a lower relative score."}
          </p>
        </div>
      </div>

      {/* ---- Per-hazard breakdown ---- */}
      <div className="space-y-3">
        <h3 className="font-display font-semibold text-sm flex items-center gap-2 px-1">
          <ClipboardList size={16} className="text-danger" />
          What was detected
        </h3>

        {hazards.map((hazard, index) => {
          const info = getGHSByClass(hazard.class);
          const isExpanded = expandedHazard === hazard.class;
          const detection = detections.find((d) => d.class === hazard.class);
          const Icon = info?.icon ?? Shield;
          const isDanger = (info?.signalWord ?? "Warning") === "Danger";

          return (
            <div
              key={hazard.class}
              className="rounded-xl border border-line bg-surface overflow-hidden"
            >
              <button
                onClick={() => setExpandedHazard(isExpanded ? null : hazard.class)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center border-2 flex-shrink-0"
                    style={{
                      borderColor: isDanger ? "#b54d17" : "#d6cec2",
                      backgroundColor: isDanger ? "#b54d171a" : "#f3efe9",
                    }}
                  >
                    <Icon size={18} strokeWidth={1.7} className={isDanger ? "text-danger" : "text-muted"} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-sm truncate">{info?.title ?? hazard.label}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {info && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider rounded-full px-1.5 py-0.5 ${
                            isDanger
                              ? "bg-danger text-on-hazard"
                              : "border border-line-strong text-muted"
                          }`}
                        >
                          {info.signalWord}
                        </span>
                      )}
                      {detection && (
                        <span className="text-[10px] text-muted ">
                          {Math.round(detection.confidence * 100)}% match
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex-shrink-0">
                  <ChevronDown size={16} className={`text-muted transition-transform ${isExpanded ? "rotate-180" : ""}`} aria-hidden />
                </div>
              </button>

              <>
                {isExpanded && (
                  <div
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-1 space-y-3 border-t border-line">
                      <p className="text-sm text-muted leading-relaxed pt-3">
                        {info?.plainMeaning ?? hazard.plain_meaning}
                      </p>

                      {info && (
                        <p className="text-[10px] text-muted font-mono">
                          {info.pictogramCode} · {info.hCode} — {info.hStatement}
                        </p>
                      )}

                      <div className="rounded-xl border border-line bg-canvas p-3">
                        <h4 className="font-display font-semibold text-xs mb-2 flex items-center gap-1.5">
                          <Shield size={13} className="text-ok" />
                          Handling &amp; PPE
                        </h4>
                        <ul className="space-y-1.5">
                          {(hazard.safety_tips.length > 0
                            ? hazard.safety_tips
                            : info
                            ? [info.ppeRecommendation]
                            : []
                          ).map((tip, i) => (
                            <li
                              key={i}
                              className="flex gap-2 text-xs text-muted"
                            >
                              <CheckCircle2 size={13} className="text-ok flex-shrink-0 mt-0.5" />
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href="https://www.osha.gov/hazcom"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-danger hover:underline"
                      >
                        <ExternalLink size={12} />
                        Learn more from OSHA
                      </a>
                    </div>
                  </div>
                )}
              </>
            </div>
          );
        })}
      </div>

      {/* ---- PubChem data, restyled to the paper theme instead of borrowed blue ---- */}
      {pubchemData && (
        <div
          className="rounded-xl border border-line bg-surface p-4"
        >
          <h3 className="font-display font-semibold text-sm flex items-center gap-2 mb-3">
            <FlaskConical size={15} className="text-danger" />
            Chemical reference
          </h3>
          <div className="space-y-2.5 text-sm">
            {pubchemData.IUPACName && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-muted font-bold">IUPAC name</span>
                <p className="text-fg">{pubchemData.IUPACName}</p>
              </div>
            )}
            {pubchemData.MolecularFormula && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-muted font-bold">Formula</span>
                <p className="font-mono text-fg bg-canvas border border-line rounded-xl px-2 py-1 w-fit mt-0.5">
                  {pubchemData.MolecularFormula}
                </p>
              </div>
            )}
            {pubchemData.cid && (
              <a
                href={`https://pubchem.ncbi.nlm.nih.gov/compound/${pubchemData.cid}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-danger hover:underline pt-1"
              >
                <ExternalLink size={13} />
                View full PubChem record
              </a>
            )}
          </div>
        </div>
      )}

      {/* ---- Lower-risk alternatives — reframed from "AI-suggested" marketing
             copy to a grounded, practical tip box in the same visual language ---- */}
      <div
        className="rounded-xl border border-line overflow-hidden"
      >
        <button
          onClick={() => setShowAlternatives((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-left bg-raised"
        >
          <span className="font-display font-semibold text-sm flex items-center gap-2">
            <Leaf size={15} className="text-ok" />
            Lower-risk alternatives to consider
          </span>
          <div>
            <ChevronDown size={16} className={`text-muted transition-transform ${showAlternatives ? "rotate-180" : ""}`} aria-hidden />
          </div>
        </button>

        <>
          {showAlternatives && (
            <div
              className="overflow-hidden bg-surface"
            >
              <div className="p-4 space-y-2.5">
                {alternatives.map((alt, i) => (
                  <div
                    key={alt.name}
                    className="flex items-start gap-3 rounded-xl border border-line bg-canvas px-3 py-2.5"
                  >
                    <Leaf size={15} className="text-ok flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-display font-semibold text-sm">{alt.name}</p>
                      <p className="text-xs text-muted mt-0.5">{alt.reason}</p>
                    </div>
                  </div>
                ))}
                <p className="text-[10px] text-muted pt-1 text-center text-xs">
                  general suggestions — check compatibility with your specific task before switching
                </p>
              </div>
            </div>
          )}
        </>
      </div>

      {/* ---- Quick actions, matching the rest of the app's button styles ---- */}
      <div
        className="flex flex-wrap gap-3 justify-center pt-1 pb-2"
      >
        <a
          href="tel:18002221222"
          className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm font-medium hover:border-muted/60 transition-colors"
        >
          <PhoneCall size={14} className="text-danger" />
          Call Poison Control
        </a>
        <a
          href="https://www.osha.gov/hazcom"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2 text-sm font-medium hover:border-muted/60 transition-colors"
        >
          <ExternalLink size={14} className="text-muted" />
          OSHA Guidelines
        </a>
      </div>
    </div>
  );
}
