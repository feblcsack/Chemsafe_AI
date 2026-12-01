'use client';

import { motion, AnimatePresence } from 'motion/react';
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
    accent: '#b54d17',
    icon: AlertTriangle,
  },
  danger: {
    label: 'Dangerous',
    accent: '#9c410f',
    icon: AlertTriangle,
  },
  critical: {
    label: 'Extremely dangerous',
    accent: '#1c1917',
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
        className="fixed inset-0 bg-fg/30 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >

        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0 }}
          transition={{ type: 'spring', damping: 22 }}
          className="relative max-w-md w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="relative bg-canvas rounded-xl overflow-hidden border-4"
            style={{ borderColor: config.accent }}
          >
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-10 bg-raised hover:bg-raised rounded-full p-2 transition-colors"
            >
              <X className="w-5 h-5 text-fg" />
            </button>

            {/* stamp header */}
            <div className="relative p-6 text-center border-b-2" style={{ borderColor: `${config.accent}55` }}>
              <div
                className="inline-flex items-center justify-center w-14 h-14 rounded-full border-2 mb-3"
                style={{ borderColor: config.accent, color: config.accent }}
              >
                <SeverityIcon size={26} />
              </div>
              <h3 className="font-display text-fg text-xl font-bold mb-1">
                Risky combination detected
              </h3>
              <p
                className="text-sm font-bold uppercase tracking-wider "
                style={{ color: config.accent }}
              >
                {config.label}
              </p>
            </div>

            <div className="p-6 space-y-4">
              {/* Two hazmons */}
              <div className="flex items-center justify-center gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-xl border-2 border-line flex items-center justify-center text-2xl bg-surface">
                    {combination.hazmon1.iconEmoji}
                  </div>
                  <p className="text-fg text-xs font-bold mt-2 text-center max-w-[80px]">
                    {combination.hazmon1.name}
                  </p>
                </div>

                <span className="text-2xl text-muted">+</span>

                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 rounded-xl border-2 border-line flex items-center justify-center text-2xl bg-surface">
                    {combination.hazmon2.iconEmoji}
                  </div>
                  <p className="text-fg text-xs font-bold mt-2 text-center max-w-[80px]">
                    {combination.hazmon2.name}
                  </p>
                </div>
              </div>

              {/* Warning message */}
              <div className="rounded-xl p-4 border" style={{ borderColor: `${config.accent}40`, backgroundColor: `${config.accent}0D` }}>
                <div className="flex items-start gap-3">
                  <AlertTriangle size={18} style={{ color: config.accent }} className="flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-fg font-semibold text-sm mb-1">Hazard</p>
                    <p className="text-muted text-sm leading-relaxed">
                      {combination.warningMessage}
                    </p>
                  </div>
                </div>
              </div>

              {/* Safe procedure preview */}
              <div className="bg-ok/10 border border-ok/30 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck size={18} className="text-ok flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-ok font-semibold text-sm mb-1">Safe procedure</p>
                    <p className="text-muted text-sm leading-relaxed line-clamp-3">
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
                className="w-full bg-raised hover:bg-hazard-strong text-fg font-display font-semibold py-3 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                View full procedure
              </button>
              <button
                onClick={onClose}
                className="w-full border border-line hover:border-muted/60 text-fg font-medium py-3 rounded-md transition-colors"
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
