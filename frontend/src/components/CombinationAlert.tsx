'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { CombinationAlert as CombinationAlertType } from '@/types/hazmon';
import { AlertTriangle, ShieldCheck, X, Flame } from 'lucide-react';

interface CombinationAlertProps {
  combination: CombinationAlertType;
  onClose: () => void;
  onViewProcedure: () => void;
}

const severityConfig = {
  warning: {
    label: 'Caution',
    accent: '#B8791E',
    icon: AlertTriangle,
  },
  danger: {
    label: 'Dangerous',
    accent: '#B8481E',
    icon: AlertTriangle,
  },
  critical: {
    label: 'Extremely dangerous',
    accent: '#8C2A10',
    icon: Flame,
  },
};

export default function CombinationAlert({
  combination,
  onClose,
  onViewProcedure,
}: CombinationAlertProps) {
  const config = severityConfig[combination.severity];
  const SeverityIcon = config.icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-[#1C1A16]/85 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <style jsx global>{`
          @import url("https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=Space+Grotesk:wght@500;600;700&display=swap");
          .font-display { font-family: "Space Grotesk", sans-serif; }
          .font-hand { font-family: "Kalam", cursive; }
        `}</style>

        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0 }}
          transition={{ type: 'spring', damping: 22 }}
          className="relative max-w-md w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="relative bg-[#F7F4EC] rounded-sm overflow-hidden border-4"
            style={{ borderColor: config.accent }}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 bg-[#1C1A16]/10 hover:bg-[#1C1A16]/20 rounded-full p-2 transition-colors"
            >
              <X className="w-5 h-5 text-[#1C1A16]" />
            </button>

            {/* stamp header */}
            <div className="relative p-6 text-center border-b-2 border-dashed" style={{ borderColor: `${config.accent}55` }}>
              <div
                className="inline-flex items-center justify-center w-14 h-14 rounded-full border-2 mb-3"
                style={{ borderColor: config.accent, color: config.accent }}
              >
                <SeverityIcon size={26} />
              </div>
              <h3 className="font-display text-[#1C1A16] text-xl font-bold mb-1">
                Risky combination detected
              </h3>
              <p
                className="text-sm font-bold uppercase tracking-wider font-hand"
                style={{ color: config.accent }}
              >
                {config.label}
              </p>
            </div>

            <div className="p-6 space-y-4">
              {/* Two hazmons */}
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-sm border-2 border-dashed border-[#1C1A16]/30 flex items-center justify-center text-2xl bg-[#FBF9F3]">
                    {combination.hazmon1.iconEmoji}
                  </div>
                  <p className="text-[#1C1A16] text-xs font-bold mt-2 text-center max-w-[80px]">
                    {combination.hazmon1.name}
                  </p>
                </div>

                <span className="font-hand text-2xl text-[#1C1A16]/50">+</span>

                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-sm border-2 border-dashed border-[#1C1A16]/30 flex items-center justify-center text-2xl bg-[#FBF9F3]">
                    {combination.hazmon2.iconEmoji}
                  </div>
                  <p className="text-[#1C1A16] text-xs font-bold mt-2 text-center max-w-[80px]">
                    {combination.hazmon2.name}
                  </p>
                </div>
              </div>

              {/* Warning message */}
              <div className="rounded-sm p-4 border" style={{ borderColor: `${config.accent}40`, backgroundColor: `${config.accent}0D` }}>
                <div className="flex items-start gap-3">
                  <AlertTriangle size={18} style={{ color: config.accent }} className="flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[#1C1A16] font-semibold text-sm mb-1">Hazard</p>
                    <p className="text-[#5B5548] text-sm leading-relaxed">
                      {combination.warningMessage}
                    </p>
                  </div>
                </div>
              </div>

              {/* Safe procedure preview */}
              <div className="bg-[#3D6B4F]/8 border border-[#3D6B4F]/30 rounded-sm p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={18} className="text-[#3D6B4F] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[#3D6B4F] font-semibold text-sm mb-1">Safe procedure</p>
                    <p className="text-[#5B5548] text-sm leading-relaxed line-clamp-3">
                      {combination.safeProcedure}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-6 pt-0 space-y-2">
              <button
                onClick={onViewProcedure}
                className="w-full bg-[#1C1A16] hover:bg-[#3A362E] text-[#F7F4EC] font-display font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                View full procedure
              </button>
              <button
                onClick={onClose}
                className="w-full border border-[#1C1A16]/25 hover:border-[#1C1A16]/60 text-[#1C1A16] font-medium py-3 rounded-md transition-colors"
              >
                Understood
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
