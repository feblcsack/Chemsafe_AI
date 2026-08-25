import {
  Flame,
  Zap,
  Bomb,
  Droplets,
  Skull,
  Biohazard,
  Frown,
  Fish,
  Cylinder,
  type LucideIcon,
} from "lucide-react";
import type { GHSCategory } from "@/types/hazmon";

export interface GHSClassInfo {
  category: GHSCategory;
  /** Suffix used in Detection.class after stripping the "GHS_Symbol_" prefix */
  classSuffix: string;
  pictogramCode: string; // GHS01–GHS09, the official pictogram numbering
  title: string; // Hazard class name, plain English
  signalWord: "Danger" | "Warning";
  hCode: string; // Representative H-code
  hStatement: string; // The official-style hazard statement
  plainMeaning: string; // Same statement, explained for a non-chemist
  ppeRecommendation: string; // What to wear / how to handle it
  icon: LucideIcon;
}

// One entry per GHS pictogram. Icons are chosen to be literal/distinct
// rather than reused generic "warning triangle" glyphs — each hazard class
// should be recognizable by silhouette alone, same as the real pictograms.
export const GHS_CLASSES: GHSClassInfo[] = [
  {
    category: "explosive",
    classSuffix: "EXPLODING_BOMB",
    pictogramCode: "GHS01",
    title: "Explosive",
    signalWord: "Danger",
    hCode: "H201",
    hStatement: "Explosive; mass explosion hazard.",
    plainMeaning:
      "Can detonate from heat, friction, or impact. Handle only with training, and never near a spark source.",
    ppeRecommendation:
      "Avoid impact, friction, and sparks. Store in a cool, dry place. Only trained personnel should handle this material.",
    icon: Bomb,
  },
  {
    category: "flammable",
    classSuffix: "FLAME",
    pictogramCode: "GHS02",
    title: "Flammable",
    signalWord: "Danger",
    hCode: "H225",
    hStatement: "Highly flammable liquid and vapour.",
    plainMeaning:
      "Ignites easily from an open flame, spark, or hot surface. Keep away from heat and use in ventilated areas.",
    ppeRecommendation:
      "Keep away from heat, sparks, open flames, and hot surfaces. Use in a well-ventilated area. PPE: nitrile gloves, safety goggles.",
    icon: Flame,
  },
  {
    category: "oxidizing",
    classSuffix: "FLAME_OVER_CIRCLE",
    pictogramCode: "GHS03",
    title: "Oxidizing",
    signalWord: "Danger",
    hCode: "H272",
    hStatement: "May intensify fire; oxidizer.",
    plainMeaning:
      "Feeds a fire that's already burning. Store well away from anything flammable, even if this material alone doesn't burn.",
    ppeRecommendation:
      "Store separately from flammable materials. Use in a ventilated area. PPE: chemical gloves, safety goggles, lab coat.",
    icon: Zap,
  },
  {
    category: "compressed-gas",
    classSuffix: "GAS_CYLINDER",
    pictogramCode: "GHS04",
    title: "Gas Under Pressure",
    signalWord: "Warning",
    hCode: "H280",
    hStatement: "Contains gas under pressure; may explode if heated.",
    plainMeaning:
      "The cylinder itself is dangerous, not just the contents. Secure it upright and keep it away from heat sources.",
    ppeRecommendation:
      "Secure the cylinder with a chain. Keep away from excess heat. Open the valve slowly. PPE: safety goggles, gloves when handling.",
    icon: Cylinder,
  },
  {
    category: "corrosive",
    classSuffix: "CORROSION",
    pictogramCode: "GHS05",
    title: "Corrosive",
    signalWord: "Danger",
    hCode: "H314",
    hStatement: "Causes severe skin burns and eye damage.",
    plainMeaning:
      "Destroys tissue on contact and eats through most metals. Eye and face protection is non-negotiable.",
    ppeRecommendation:
      "Avoid contact with skin and eyes. Use inside a fume hood. PPE: neoprene gloves, face shield, acid-resistant lab coat.",
    icon: Droplets,
  },
  {
    category: "acute-toxic",
    classSuffix: "SKULL_AND_CROSSBONES",
    pictogramCode: "GHS06",
    title: "Acute Toxicity",
    signalWord: "Danger",
    hCode: "H300",
    hStatement: "Fatal if swallowed, in contact with skin, or if inhaled.",
    plainMeaning:
      "A small dose can be lethal. Treat any exposure as a medical emergency, not something to wait out.",
    ppeRecommendation:
      "Avoid inhalation, ingestion, or skin contact. Use inside a fume hood. PPE: respirator, double nitrile gloves, lab coat.",
    icon: Skull,
  },
  {
    category: "irritant",
    classSuffix: "EXCLAMATION_MARK",
    pictogramCode: "GHS07",
    title: "Irritant",
    signalWord: "Warning",
    hCode: "H315",
    hStatement: "Causes skin irritation.",
    plainMeaning:
      "Less severe than corrosive, but still causes real irritation to skin, eyes, or airways with contact.",
    ppeRecommendation:
      "Avoid skin and eye contact. Wash hands thoroughly after use. PPE: nitrile gloves, safety goggles.",
    icon: Frown,
  },
  {
    category: "health-hazard",
    classSuffix: "HEALTH_HAZARD",
    pictogramCode: "GHS08",
    title: "Health Hazard",
    signalWord: "Danger",
    hCode: "H350",
    hStatement: "May cause cancer.",
    plainMeaning:
      "The danger builds up over repeated exposure rather than a single contact — organ damage, cancer risk, or reproductive harm.",
    ppeRecommendation:
      "Avoid repeated exposure. Use inside a well-ventilated fume hood. PPE: P100 respirator, gloves, lab coat.",
    icon: Biohazard,
  },
  {
    category: "environment",
    classSuffix: "ENVIRONMENT",
    pictogramCode: "GHS09",
    title: "Environmental Hazard",
    signalWord: "Warning",
    hCode: "H410",
    hStatement: "Very toxic to aquatic life with long-lasting effects.",
    plainMeaning:
      "Never rinse this down a drain or into soil — it can damage waterways long after a spill is cleaned up.",
    ppeRecommendation:
      "Never discharge into the environment. Contain spills immediately. Dispose of according to hazardous-waste regulations.",
    icon: Fish,
  },
];

const byCategory = new Map(GHS_CLASSES.map((c) => [c.category, c]));
const byClassSuffix = new Map(GHS_CLASSES.map((c) => [c.classSuffix, c]));

export function getGHSByCategory(category: GHSCategory): GHSClassInfo | undefined {
  return byCategory.get(category);
}

/** Accepts either the raw "GHS_Symbol_FLAME" class or the bare "FLAME" suffix. */
export function getGHSByClass(detectionClass: string): GHSClassInfo | undefined {
  const suffix = detectionClass.replace("GHS_Symbol_", "");
  return byClassSuffix.get(suffix);
}
