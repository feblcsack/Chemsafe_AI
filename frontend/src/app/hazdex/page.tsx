'use client';

import { useEffect, useState } from 'react';
import { householdHazmonService } from '@/lib/hazmonService.household';
import HazdexGrid from '@/components/HazdexGrid';
import HazmonCardReveal from '@/components/HazmonCardReveal';
import { HazmonCard } from '@/types/hazmon';
import { motion } from 'framer-motion';
import { BookMarked, Target, Flame, ArrowLeft, Star, ScanLine, Layers } from 'lucide-react';
import Link from 'next/link';

export default function HazdexPage() {
  const [collectedHazmons, setCollectedHazmons] = useState<HazmonCard[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedHazmon, setSelectedHazmon] = useState<HazmonCard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  function loadData() {
    try {
      const hazdex = householdHazmonService.getUserHazdex();
      setCollectedHazmons(hazdex);

      const hazdexStats = householdHazmonService.getHazdexStats();
      setStats(hazdexStats);
    } catch (error) {
      console.error('Error loading Hazdex:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4EC] flex items-center justify-center">
        <div className="text-[#5B5548] text-lg font-hand">loading your field log…</div>
      </div>
    );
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

      <div className="relative z-10 max-w-5xl mx-auto">
        {/* ---- top bar, orientation stays visible ---- */}
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/scan"
            className="inline-flex items-center gap-1.5 text-sm text-[#5B5548] hover:text-[#1C1A16] transition-colors"
          >
            <ArrowLeft size={14} /> Back to scanner
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <span className="font-hand text-[#B8481E] text-base -rotate-1 inline-block mb-2">
            your chemical safety record
          </span>
          <h1 className="font-display text-2xl md:text-3xl font-bold mb-2 inline-flex items-center gap-2">
            <BookMarked size={26} />
            Field log
          </h1>
          <p className="text-[#5B5548] text-sm max-w-lg">
            Every hazard class you've encountered while scanning, in one place —
            open a card to review the safety guide again.
          </p>
        </motion.div>

        {/* ---- summary row: flat, scannable, no emoji tiles ---- */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8"
          >
            {[
              { icon: Layers, value: `${stats.totalCollected}/${stats.totalPossible}`, label: 'Logged', sub: `${stats.completionPercent}% complete` },
              { icon: Star, value: stats.masteredCount, label: 'Mastered', sub: stats.masteredCount > 0 ? `+${stats.masteredCount * 10} pts` : undefined },
              { icon: ScanLine, value: stats.totalScans, label: 'Total scans', sub: stats.totalScans > 20 ? 'Frequent scanner' : undefined },
              { icon: Target, value: `${stats.completionPercent}%`, label: 'Progress', sub: stats.completionPercent === 100 ? 'Log complete' : undefined },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="border border-dashed border-[#1C1A16]/25 rounded-sm bg-[#FBF9F3] p-4"
                >
                  <Icon size={16} className="text-[#B8481E] mb-2" strokeWidth={1.75} />
                  <div className="text-[#1C1A16] text-xl font-display font-bold tabular-nums">
                    {stat.value}
                  </div>
                  <div className="text-[#8A8478] text-xs mt-0.5">{stat.label}</div>
                  {stat.sub && (
                    <div className="text-[#5B5548] text-[11px] mt-1">{stat.sub}</div>
                  )}
                </div>
              );
            })}
          </motion.div>
        )}

        {/* Recently logged */}
        {stats?.recentDiscoveries && stats.recentDiscoveries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <div className="border border-dashed border-[#1C1A16]/25 rounded-sm bg-[#FBF9F3] p-5">
              <h3 className="text-[#1C1A16] font-display font-bold mb-3 flex items-center gap-2 text-sm">
                <Flame className="w-4 h-4 text-[#B8481E]" />
                Recently logged
              </h3>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {stats.recentDiscoveries.map((hazmon: HazmonCard) => (
                  <button
                    key={hazmon.id}
                    onClick={() => setSelectedHazmon(hazmon)}
                    className="flex-shrink-0 w-28 bg-[#F7F4EC] hover:border-[#1C1A16]/60 rounded-sm p-3 transition-colors border border-[#1C1A16]/15 text-left"
                  >
                    <div className="text-2xl mb-2">{hazmon.iconEmoji}</div>
                    <div className="text-[#1C1A16] text-xs font-bold truncate">
                      {hazmon.name}
                    </div>
                    <div className="text-[#8A8478] text-[10px] truncate">
                      {new Date(hazmon.discoveredAt).toLocaleDateString()}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Main grid */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <HazdexGrid
            collectedHazmons={collectedHazmons}
            onCardClick={(hazmon) => setSelectedHazmon(hazmon)}
          />
        </motion.div>

        {/* Empty state CTA */}
        {collectedHazmons.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="border-2 border-dashed border-[#1C1A16]/25 rounded-sm text-center py-12 mt-6"
          >
            <BookMarked size={36} className="mx-auto mb-4 text-[#8A8478]" strokeWidth={1.25} />
            <h3 className="text-[#1C1A16] text-xl font-display font-bold mb-2">
              Your log is empty
            </h3>
            <p className="text-[#5B5548] mb-6 max-w-md mx-auto text-sm">
              Scan your first chemical label to start building your safety record.
            </p>
            <Link href="/scan">
              <span className="inline-flex items-center gap-2 bg-[#1C1A16] hover:bg-[#3A362E] text-[#F7F4EC] font-display font-semibold py-3 px-8 rounded-md transition-colors">
                <Target className="w-4 h-4" />
                Start scanning
              </span>
            </Link>
          </motion.div>
        )}
      </div>

      {/* Detail modal */}
      {selectedHazmon && (
        <HazmonCardReveal
          hazmonCard={selectedHazmon}
          isNew={false}
          onClose={() => setSelectedHazmon(null)}
          onViewSafety={() => {
            setSelectedHazmon(null);
            window.location.href = '/scan';
          }}
        />
      )}
    </main>
  );
}
