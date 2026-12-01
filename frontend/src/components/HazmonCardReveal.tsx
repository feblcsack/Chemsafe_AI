'use client';

import type { CSSProperties } from 'react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HazmonCard, HAZMON_TOTAL, getWeaknessFor, type GHSCategory } from '@/types/hazmon';
import { getGHSByCategory } from '@/lib/ghs';
import HazmonImageUploader from '@/components/HazmonImageUploader';
import {
  X,
  Shield,
  ScanLine,
  ShieldCheck,
  DoorOpen,
  Sparkles,
  Trophy,
  Camera,
} from 'lucide-react';

interface HazmonCardRevealProps {
  hazmonCard: HazmonCard;
  isNew: boolean;
  onClose: () => void;
  onViewSafety: () => void;
  allowImageUpload?: boolean;
}

// Distinct, literal icon per GHS class (bomb, skull, fish, cylinder…) instead
// of recycling the same triangle/circle glyphs across every category.
const getHazmonIcon = (category: GHSCategory | string) => {
  return getGHSByCategory(category as GHSCategory)?.icon ?? ScanLine;
};

const RARITY_LABEL: Record<HazmonCard['rarity'], string> = {
  common: 'frequently seen',
  uncommon: 'occasional find',
  rare: 'rare find',
  epic: 'exceptional find',
};

export default function HazmonCardReveal({
  hazmonCard,
  isNew,
  onClose,
  onViewSafety,
  allowImageUpload = false,
}: HazmonCardRevealProps) {
  const [localCard, setLocalCard] = useState<HazmonCard>(hazmonCard);
  const [showImageUpload, setShowImageUpload] = useState(false);
  const [imageError, setImageError] = useState(false);

  const HazmonIcon = getHazmonIcon(localCard.ghsCategory);
  const weakness = getWeaknessFor(hazmonCard.ghsCategory);
  const WeaknessIcon = weakness ? getHazmonIcon(weakness.ghsCategory) : null;
  const powerScore = hazmonCard.powerLevel * 20;
  const dexNumber = (hazmonCard as any).dexNumber ?? 0;
  const artworkSrc = (hazmonCard as any).artworkPath || localCard.customImageUrl;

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
          initial={{ scale: 0.94, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-[92vw] max-w-[360px] max-h-[85vh] mx-auto flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {isNew && (
            <motion.div
              initial={{ scale: 0, rotate: -8 }}
              animate={{ scale: 1, rotate: -3 }}
              transition={{ delay: 0.2, type: 'spring', damping: 15 }}
              className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 max-w-[90%]"
            >
              <span className="inline-flex items-center gap-1.5 bg-hazard text-on-hazard px-3.5 py-1.5 text-sm rounded-full shadow-md whitespace-nowrap border-2 border-line-strong">
                <Sparkles size={13} className="flex-shrink-0" />
                new entry in the log
              </span>
            </motion.div>
          )}

          <div className="relative rounded-[28px] bg-surface text-fg overflow-hidden border border-line flex flex-col h-full min-h-0 shadow-[var(--shadow-float)]">
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-2.5 right-2.5 z-30 bg-canvas hover:bg-raised rounded-full p-1.5 transition-colors border border-line shadow-sm"
            >
              <X className="w-3.5 h-3.5 text-fg" />
            </button>

            <div className="overflow-y-auto flex-1 flex flex-col [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {/* Header — logbook entry style. pr-11 reserves room for the
                  absolutely-positioned close button so the type icon never
                  sits underneath it. */}
              <div className="flex items-start justify-between gap-2 pl-5 pr-11 pt-5 pb-2 flex-shrink-0">
                <div className="min-w-0">
                  <p className="text-danger text-sm mb-0.5">
                    specimen n&deg;{String(dexNumber).padStart(2, '0')} / {HAZMON_TOTAL}
                  </p>
                  <h3 className="font-display text-lg sm:text-xl font-bold leading-tight truncate">
                    {hazmonCard.name}
                  </h3>
                  <p className="text-xs text-muted mt-1 truncate">{hazmonCard.subtitle}</p>
                </div>
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center border-2 flex-shrink-0"
                  style={{ borderColor: "#b54d17", backgroundColor: "#b54d1715" }}
                >
                  <HazmonIcon className="w-4 h-4" style={{ color: "#b54d17" }} strokeWidth={1.75} />
                </div>
              </div>

              {/* Art panel — flat, no holo, feels like a pressed specimen */}
              <div className="relative h-32 sm:h-40 mx-4 rounded-xl overflow-hidden border border-line flex items-center justify-center flex-shrink-0 bg-surface">
                {artworkSrc && !imageError ? (
                  <img
                    src={artworkSrc}
                    alt={hazmonCard.name}
                    className="w-full h-full object-cover"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <HazmonIcon
                    className="w-16 h-16 sm:w-20 sm:h-20"
                    style={{ color: "#b54d17" }}
                    strokeWidth={1.25}
                  />
                )}

                <div className="absolute top-2 left-2">
                  <span className="text-[10px] uppercase tracking-wider text-muted bg-canvas/90 border border-line rounded-full px-2 py-0.5">
                    {RARITY_LABEL[hazmonCard.rarity]}
                  </span>
                </div>
                {hazmonCard.isMastered && (
                  <div className="absolute top-2 right-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-ok text-canvas rounded-full px-2 py-0.5">
                      <Trophy size={11} />
                      mastered
                    </span>
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="p-4 space-y-3 flex-shrink-0">
                <div className="rounded-xl border border-line bg-surface">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-line">
                    <Shield className="w-3.5 h-3.5 text-muted" />
                    <span className="text-muted text-[10px] font-bold uppercase tracking-widest">
                      Field note
                    </span>
                  </div>
                  <p className="text-sm px-3 py-2 leading-relaxed">
                    {hazmonCard.subtitle} — a chemical hazard requiring proper safety protocol.
                  </p>
                </div>

                <div className="rounded-xl border border-line overflow-hidden">
                  <div className="flex items-center justify-between bg-raised px-3 py-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: "#b54d17" }}
                      >
                        <HazmonIcon className="w-3 h-3 text-fg" strokeWidth={2.25} />
                      </div>
                      <span className="font-display font-bold text-sm truncate">
                        {hazmonCard.typeLabel}
                      </span>
                    </div>
                    <span className="font-display font-bold text-base tabular-nums flex-shrink-0">
                      {powerScore}
                      <span className="text-[9px] text-muted font-normal ml-0.5">RISK</span>
                    </span>
                  </div>
                  <div className="px-3 py-2 bg-danger/5">
                    <p className="text-muted text-xs leading-relaxed">{hazmonCard.ghsFact}</p>
                  </div>
                </div>

                {/* Weakness / PPE / Retreat, kept but relabeled to make sense outside a battle-card frame */}
                <div className="grid grid-cols-3 divide-x divide-dashed divide-line rounded-xl border border-line bg-surface text-center">
                  <div className="px-1 py-2">
                    <p className="text-muted text-[9px] font-bold uppercase tracking-wider mb-1">
                      Reacts with
                    </p>
                    {weakness && WeaknessIcon ? (
                      <div className="flex flex-col items-center gap-1">
                        <WeaknessIcon className="w-3.5 h-3.5" style={{ color: "#b54d17" }} />
                        <span className="text-[10px] font-medium truncate w-full px-1">
                          {weakness.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted text-[9px]">None known</span>
                    )}
                  </div>
                  <div className="px-1 py-2">
                    <p className="text-muted text-[9px] font-bold uppercase tracking-wider mb-1">
                      PPE level
                    </p>
                    <div className="flex flex-col items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-ok" />
                      <span className="text-[10px] font-medium">Lv.{hazmonCard.powerLevel}</span>
                    </div>
                  </div>
                  <div className="px-1 py-2">
                    <p className="text-muted text-[9px] font-bold uppercase tracking-wider mb-1">
                      If exposed
                    </p>
                    <div className="flex flex-col items-center gap-1">
                      <DoorOpen className="w-3.5 h-3.5 text-danger" />
                      <span className="text-[10px] font-medium">Evacuate</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  {allowImageUpload && !showImageUpload && (
                    <button
                      onClick={() => setShowImageUpload(true)}
                      className="w-full h-9 text-xs inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-strong hover:border-muted/60 transition-colors"
                    >
                      <Camera size={13} />
                      {localCard.customImageUrl ? 'Change photo' : 'Add your own photo'}
                    </button>
                  )}
                  {showImageUpload && allowImageUpload && (
                    <div className="bg-surface rounded-xl p-2 border border-line">
                      <HazmonImageUploader
                        hazmonId={localCard.id}
                        currentImageUrl={localCard.customImageUrl}
                        onImageUpdated={(newUrl) => {
                          setLocalCard({ ...localCard, customImageUrl: newUrl });
                          setShowImageUpload(false);
                        }}
                      />
                      <button
                        onClick={() => setShowImageUpload(false)}
                        className="w-full mt-1 text-xs h-7 text-muted hover:text-fg"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  <button
                    onClick={onViewSafety}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-hazard text-on-hazard h-10 font-display font-semibold text-sm hover:bg-hazard-strong transition-colors"
                  >
                    <Shield className="w-4 h-4" />
                    View safety guide
                  </button>

                  <button
                    onClick={onClose}
                    className="w-full text-muted hover:text-fg text-sm font-medium transition-colors pb-1"
                  >
                    Continue scanning
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-line px-4 py-2 text-center mt-auto flex-shrink-0 bg-raised">
              <p className="text-muted text-[10px] leading-snug text-sm">
                {hazmonCard.isMastered ? (
                  <span className="text-ok font-bold">mastered — safety guide completed</span>
                ) : (
                  <span>complete the safety guide to mark this entry mastered</span>
                )}
              </p>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
