'use client';

import { motion } from 'framer-motion';
import { HazmonCard, HAZMON_DATABASE, HAZMON_TOTAL } from '@/types/hazmon';
import { Lock, Star, HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface HazdexGridProps {
  collectedHazmons: HazmonCard[];
  onCardClick: (hazmon: HazmonCard) => void;
}

export default function HazdexGrid({ collectedHazmons, onCardClick }: HazdexGridProps) {
  const [filter, setFilter] = useState<'all' | 'collected' | 'mastered'>('all');

  // Create a map of collected hazmons by ID
  const collectedMap = new Map(collectedHazmons.map((h) => [h.id, h]));

  // Get all possible hazmons, sorted by their fixed Hazdex number
  const allHazmons = Object.values(HAZMON_DATABASE).sort((a, b) => a.dexNumber - b.dexNumber);

  const filteredHazmons = allHazmons
    .map((hazmonData) => {
      const collected = collectedMap.get(hazmonData.id);
      return collected || { ...hazmonData, isLocked: true };
    })
    .filter((hazmon) => {
      if (filter === 'collected') return !('isLocked' in hazmon);
      if (filter === 'mastered') return 'isMastered' in hazmon && hazmon.isMastered;
      return true;
    });

  const collectedCount = collectedHazmons.length;
  const totalCount = HAZMON_TOTAL;
  const masteredCount = collectedHazmons.filter((h) => h.isMastered).length;
  const completionPercent = totalCount > 0 ? Math.round((collectedCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Stats — flat paper panel, no gradient */}
      <div className="rounded-sm border border-[#1C1A16]/20 bg-[#FBF9F3] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1C1A16] mb-1">Field log</h2>
            <p className="text-[#5B5548] text-sm">Every hazard class you've logged so far</p>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl font-bold text-[#1C1A16] tabular-nums">
              {collectedCount}/{totalCount}
            </div>
            <div className="text-sm text-[#8A8478]">{completionPercent}% logged</div>
          </div>
        </div>

        {/* Progress Bar — flat ink fill, no gradient */}
        <div className="relative w-full h-2 bg-[#1C1A16]/10 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${completionPercent}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute left-0 top-0 h-full bg-[#1C1A16]"
          />
        </div>

        {/* Sub Stats */}
        <div className="grid grid-cols-3 gap-4 mt-5 pt-4 border-t border-dashed border-[#1C1A16]/20">
          <div className="text-center">
            <div className="font-display text-xl font-bold text-[#B8481E] tabular-nums">
              {masteredCount}
            </div>
            <div className="text-xs text-[#8A8478]">Mastered</div>
          </div>
          <div className="text-center">
            <div className="font-display text-xl font-bold text-[#3D6B4F] tabular-nums">
              {collectedHazmons.reduce((sum, h) => sum + h.timesEncountered, 0)}
            </div>
            <div className="text-xs text-[#8A8478]">Total scans</div>
          </div>
          <div className="text-center">
            <div className="font-display text-xl font-bold text-[#1C1A16] tabular-nums">
              {new Set(collectedHazmons.map((h) => h.ghsCategory)).size}
            </div>
            <div className="text-xs text-[#8A8478]">Categories</div>
          </div>
        </div>
      </div>

      {/* Filter Buttons */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: 'all' as const, label: 'All', count: allHazmons.length },
          { key: 'collected' as const, label: 'Logged', count: collectedCount },
          { key: 'mastered' as const, label: 'Mastered', count: masteredCount },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`
              px-4 py-1.5 rounded-full font-display font-semibold text-sm transition-colors border
              ${
                filter === f.key
                  ? 'bg-[#1C1A16] text-[#F7F4EC] border-[#1C1A16]'
                  : 'bg-transparent text-[#5B5548] border-dashed border-[#1C1A16]/30 hover:border-[#1C1A16]/60'
              }
            `}
          >
            {f.label} ({f.count})
          </button>
        ))}
      </div>

      {/* Grid */}
      {filteredHazmons.length === 0 ? (
        <EmptyState filter={filter} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredHazmons.map((hazmon, index) => (
            <HazmonGridCard
              key={hazmon.id}
              hazmon={hazmon}
              index={index}
              onClick={() => !('isLocked' in hazmon) && onCardClick(hazmon as HazmonCard)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface HazmonGridCardProps {
  hazmon: any;
  index: number;
  onClick: () => void;
}

function HazmonGridCard({ hazmon, index, onClick }: HazmonGridCardProps) {
  const isLocked = 'isLocked' in hazmon;
  const rotations = ['-rotate-1', 'rotate-1', '-rotate-[0.5deg]', 'rotate-[0.5deg]'];
  const rotation = isLocked ? '' : rotations[index % rotations.length];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.5) }}
      whileHover={!isLocked ? { y: -3 } : {}}
      className={`relative cursor-pointer ${isLocked ? 'cursor-not-allowed' : ''} ${rotation}`}
      onClick={onClick}
    >
      <div
        className={`
          relative aspect-[3/4] p-3 flex flex-col rounded-sm bg-[#FBF9F3]
          border ${isLocked ? 'border-dashed border-[#1C1A16]/20' : 'border-[#1C1A16]/30'}
          ${hazmon.isMastered ? 'ring-1 ring-[#B8481E]' : ''}
        `}
      >
        {/* Dex number */}
        <span className="absolute top-1.5 left-2 text-[#8A8478] text-[9px] font-display font-bold tabular-nums z-10">
          #{String(hazmon.dexNumber).padStart(2, '0')}
        </span>

        {/* Locked Overlay */}
        {isLocked && (
          <div className="absolute inset-0 bg-[#F7F4EC]/90 backdrop-blur-[1px] flex flex-col items-center justify-center z-10 gap-2 text-center px-2">
            <Lock className="w-6 h-6 text-[#8A8478]" strokeWidth={1.5} />
            <p className="text-[#8A8478] text-[10px] font-medium leading-snug font-hand">not yet found</p>
          </div>
        )}

        {/* Mastered Badge */}
        {hazmon.isMastered && (
          <div className="absolute top-1.5 right-1.5 z-20">
            <Star className="w-3.5 h-3.5 text-[#B8481E]" fill="#B8481E" strokeWidth={0} />
          </div>
        )}

        {/* Artwork Area */}
        <div className="relative flex-1 rounded-sm mb-2 flex items-center justify-center border border-dashed border-[#1C1A16]/15 bg-[#F7F4EC]">
          <div className="text-3xl opacity-90">
            {isLocked ? <HelpCircle className="w-7 h-7 text-[#8A8478]/60" /> : hazmon.iconEmoji}
          </div>
        </div>

        {/* Info */}
        <div className="space-y-0.5">
          <h4 className="font-display font-bold text-sm truncate text-[#1C1A16]">
            {isLocked ? '???' : hazmon.name}
          </h4>
          <p className="text-xs truncate text-[#8A8478]">
            {isLocked ? 'Scan to find' : hazmon.subtitle}
          </p>

          {/* Power Level */}
          {!isLocked && (
            <div className="flex gap-0.5 mt-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1 w-3 rounded-full ${
                    i < hazmon.powerLevel ? 'bg-[#1C1A16]' : 'bg-[#1C1A16]/10'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Times Encountered */}
          {!isLocked && hazmon.timesEncountered > 1 && (
            <div className="text-[#8A8478] text-[10px] mt-1">
              Seen {hazmon.timesEncountered}×
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function EmptyState({ filter }: { filter: string }) {
  const messages: Record<string, string> = {
    all: 'No hazard classes in the database yet.',
    collected: "You haven't logged anything yet. Scan your first chemical label to start your field log.",
    mastered: 'Nothing mastered yet. Complete a safety guide to mark a hazard class as mastered.',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-2 border-dashed border-[#1C1A16]/20 rounded-sm p-12 text-center"
    >
      <p className="font-hand text-lg text-[#5B5548] max-w-sm mx-auto">{messages[filter]}</p>
    </motion.div>
  );
}
