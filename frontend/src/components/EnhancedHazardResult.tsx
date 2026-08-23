"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { 
  AlertTriangle, 
  Shield, 
  Info, 
  ExternalLink, 
  ChevronDown,
  Lightbulb,
  Activity,
  Flame,
  Skull,
  Droplet,
  Wind,
  Zap,
  Package,
  TrendingUp,
  Sparkles,
  CheckCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

const HAZARD_ICONS: Record<string, any> = {
  SKULL_AND_CROSSBONES: Skull,
  FLAME: Flame,
  CORROSION: Droplet,
  HEALTH_HAZARD: Activity,
  EXCLAMATION_MARK: AlertTriangle,
  EXPLODING_BOMB: Zap,
  ENVIRONMENT: Wind,
  GAS_CYLINDER: Package,
  FLAME_OVER_CIRCLE: TrendingUp,
};

function calculateSafetyScore(hazards: HazardInfo[]): { score: number; level: string; color: string; borderColor: string } {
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
  hazards.forEach(h => {
    const key = h.class.replace("GHS_Symbol_", "");
    totalWeight += severityWeights[key] || 3;
  });

  const maxPossible = hazards.length * 10;
  const score = Math.max(0, 100 - Math.round((totalWeight / maxPossible) * 100));

  let level = "Low Risk";
  let color = "text-emerald-600";
  let borderColor = "border-emerald-300";
  
  if (score < 40) {
    level = "High Risk";
    color = "text-red-600";
    borderColor = "border-red-300";
  } else if (score < 70) {
    level = "Medium Risk";
    color = "text-amber-500";
    borderColor = "border-amber-300";
  }

  return { score, level, color, borderColor };
}

function generateSimilarProducts(hazards: HazardInfo[]): Array<{ name: string; reason: string; safer: boolean }> {
  const productTemplates: Record<string, any[]> = {
    CORROSION: [
      { name: "Vinegar-based cleaner", reason: "Natural acidity for cleaning", safer: true },
      { name: "Baking soda paste", reason: "Mild abrasive alternative", safer: true },
      { name: "Citric acid solution", reason: "Effective descaler, lower pH", safer: true },
    ],
    FLAME: [
      { name: "Water-based cleaner", reason: "Non-flammable formulation", safer: true },
      { name: "Steam cleaner", reason: "No chemicals needed", safer: true },
    ],
    SKULL_AND_CROSSBONES: [
      { name: "Professional pest control", reason: "Safer application by experts", safer: true },
      { name: "Natural deterrents", reason: "Non-toxic alternatives", safer: true },
    ],
  };

  const similar: Array<{ name: string; reason: string; safer: boolean }> = [];
  
  hazards.forEach(h => {
    const key = h.class.replace("GHS_Symbol_", "");
    const templates = productTemplates[key];
    if (templates && similar.length < 3) {
      templates.forEach(t => {
        if (similar.length < 3 && !similar.find(s => s.name === t.name)) {
          similar.push(t);
        }
      });
    }
  });

  if (similar.length === 0) {
    similar.push(
      { name: "Eco-friendly cleaner", reason: "Plant-based formula", safer: true },
      { name: "DIY natural solution", reason: "Common household items", safer: true }
    );
  }

  return similar;
}

export default function EnhancedHazardResult({ detections, hazards, pubchemData }: Props) {
  const [expandedHazard, setExpandedHazard] = useState<string | null>(null);
  const [showSimilarProducts, setShowSimilarProducts] = useState(false);

  const safety = calculateSafetyScore(hazards);
  const similarProducts = generateSimilarProducts(hazards);

  return (
    <div className="space-y-6">
      {/* Safety Score Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Card className={`bg-white border-2 shadow-sm ${safety.borderColor}`}>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-slate-500 font-medium text-sm mb-1">Overall Safety Assessment</p>
                <h3 className={`text-3xl font-display font-bold ${safety.color}`}>
                  {safety.level}
                </h3>
              </div>
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="relative w-24 h-24"
              >
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className="text-slate-100"
                  />
                  <motion.circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="8"
                    fill="none"
                    className={safety.color}
                    strokeDasharray={`${2 * Math.PI * 40}`}
                    initial={{ strokeDashoffset: 2 * Math.PI * 40 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 40 * (1 - safety.score / 100) }}
                    transition={{ duration: 1, delay: 0.3 }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-2xl font-display font-bold ${safety.color}`}>
                    {safety.score}
                  </span>
                </div>
              </motion.div>
            </div>
            
            <div className="flex items-start gap-3 p-4 rounded-lg bg-slate-50 border border-slate-100">
              <Info size={18} className="text-slate-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold">{hazards.length} hazard{hazards.length > 1 ? 's' : ''} detected.</span> 
                {safety.score < 70 ? ' Use with extreme caution and follow all safety guidelines.' : ' Handle with care and follow recommended practices.'}
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Hazard Details */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-slate-800 flex items-center gap-2">
          <AlertTriangle size={20} className="text-amber-500" />
          Detected Hazards
        </h3>
        
        {hazards.map((hazard, index) => {
          const key = hazard.class.replace("GHS_Symbol_", "");
          const Icon = HAZARD_ICONS[key] || AlertTriangle;
          const isExpanded = expandedHazard === hazard.class;
          const detection = detections.find(d => d.class === hazard.class);

          return (
            <motion.div
              key={hazard.class}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="bg-white border-slate-200 shadow-sm hover:border-amber-300 transition-all">
                <CardHeader 
                  className="cursor-pointer pb-4"
                  onClick={() => setExpandedHazard(isExpanded ? null : hazard.class)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                        <Icon size={22} className="text-amber-600" />
                      </div>
                      <div>
                        <CardTitle className="text-base text-slate-800">{hazard.label}</CardTitle>
                        {detection && (
                         <Badge className="mt-1.5 text-slate-600 border border-slate-200 bg-slate-100 font-normal">
  {Math.round(detection.confidence * 100)}% confidence
</Badge>
                        )}
                      </div>
                    </div>
                    <motion.div
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ChevronDown size={20} className="text-slate-400" />
                    </motion.div>
                  </div>
                </CardHeader>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <CardContent className="pt-0 space-y-4">
                        <div className="px-1">
                          <p className="text-slate-600 text-sm mb-4 leading-relaxed">{hazard.plain_meaning}</p>
                          
                          <div className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-100">
                            <h4 className="font-display font-semibold text-sm text-slate-800 flex items-center gap-2">
                              <Shield size={16} className="text-emerald-600" />
                              Safety Recommendations
                            </h4>
                            <ul className="space-y-2.5">
                              {hazard.safety_tips.map((tip, i) => (
                                <motion.li
                                  key={i}
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.1 * i }}
                                  className="flex gap-2.5 text-sm"
                                >
                                  <CheckCircle size={16} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                                  <span className="text-slate-700">{tip}</span>
                                </motion.li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* External Resources */}
                        <div className="pt-4 mt-2 border-t border-slate-100 px-1">
                          <a
                            href={`https://www.osha.gov/hazcom`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm font-medium text-amber-600 hover:text-amber-700 hover:underline"
                          >
                            <ExternalLink size={14} />
                            Learn more from OSHA
                          </a>
                        </div>
                      </CardContent>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* PubChem Data if available */}
      {pubchemData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="bg-blue-50 border-blue-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base text-blue-900 flex items-center gap-2">
                <Activity size={18} className="text-blue-600" />
                Chemical Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {pubchemData.IUPACName && (
                <div className="flex flex-col gap-1">
                  <span className="text-blue-700/70 font-medium text-xs uppercase tracking-wider">IUPAC Name</span>
                  <span className="text-slate-800">{pubchemData.IUPACName}</span>
                </div>
              )}
              {pubchemData.MolecularFormula && (
                <div className="flex flex-col gap-1">
                  <span className="text-blue-700/70 font-medium text-xs uppercase tracking-wider">Formula</span>
                  <span className="font-mono text-slate-800 bg-white px-2 py-1 rounded border border-blue-100 w-fit">{pubchemData.MolecularFormula}</span>
                </div>
              )}
              {pubchemData.cid && (
                <div className="pt-3 mt-1 border-t border-blue-200/60">
                  <a
                    href={`https://pubchem.ncbi.nlm.nih.gov/compound/${pubchemData.cid}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 font-medium text-blue-700 hover:text-blue-800 hover:underline"
                  >
                    <ExternalLink size={14} />
                    View full PubChem details
                  </a>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* AI-Powered Similar Products */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <Card className="bg-purple-50 border-purple-200 shadow-sm">
          <CardHeader className="cursor-pointer" onClick={() => setShowSimilarProducts(!showSimilarProducts)}>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base text-purple-900 flex items-center gap-2">
                <Sparkles size={18} className="text-purple-600" />
                AI-Suggested Safer Alternatives
              </CardTitle>
              <motion.div
                animate={{ rotate: showSimilarProducts ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <ChevronDown size={20} className="text-purple-400" />
              </motion.div>
            </div>
          </CardHeader>

          <AnimatePresence>
            {showSimilarProducts && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                <CardContent className="space-y-3 pt-0">
                  {similarProducts.map((product, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-start gap-3 p-3.5 rounded-lg bg-white border border-purple-100 hover:border-purple-300 shadow-sm transition-all"
                    >
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-100">
                        <Lightbulb size={18} className="text-emerald-600" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-display font-semibold text-sm text-slate-800 mb-1">{product.name}</h4>
                        <p className="text-slate-600 text-xs leading-relaxed">{product.reason}</p>
                        {product.safer && (
                          <Badge className="mt-2.5 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                            Safer option
                          </Badge>
                        )}
                      </div>
                    </motion.div>
                  ))}
                  
                  <div className="pt-3 text-center">
                    <p className="text-xs text-purple-600/80 italic font-medium">
                      💡 Suggestions powered by AI based on detected hazards
                    </p>
                  </div>
                </CardContent>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </motion.div>

      {/* Quick Actions - Diperbaiki supaya kontras dan kelihatan jelas */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="flex flex-wrap gap-3 justify-center pb-4"
      >
        <Button variant="outline" size="sm" className="gap-2 bg-white text-slate-700 border-slate-300 shadow-sm hover:bg-slate-50 hover:text-slate-900" asChild>
          <a href="tel:18002221222">
            <Shield size={14} className="text-slate-500" />
            Call Poison Control
          </a>
        </Button>
        <Button variant="outline" size="sm" className="gap-2 bg-white text-slate-700 border-slate-300 shadow-sm hover:bg-slate-50 hover:text-slate-900" asChild>
          <a href="https://www.osha.gov/hazcom" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={14} className="text-slate-500" />
            OSHA Guidelines
          </a>
        </Button>
      </motion.div>
    </div>
  );
}