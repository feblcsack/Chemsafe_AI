'use client';

import { useState } from 'react';
import { HelpCircle, Lock, Star } from 'lucide-react';
import { HAZMON_DATABASE, type HazmonCard } from '@/types/hazmon';
import { GHS_CLASSES } from '@/lib/ghs';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'collected' | 'mastered';

interface HazdexGridProps {
  collectedHazmons: HazmonCard[];
  onCardClick: (hazmon: HazmonCard) => void;
}

const iconFor = (category: string) => GHS_CLASSES.find((g) => g.category === category)?.icon ?? HelpCircle;

export default function HazdexGrid({ collectedHazmons, onCardClick }: HazdexGridProps) {
  const [filter, setFilter] = useState<Filter>('all');

  const collectedMap = new Map(collectedHazmons.map((h) => [h.id, h]));
  const all = Object.values(HAZMON_DATABASE).sort((a, b) => a.dexNumber - b.dexNumber);
  const masteredCount = collectedHazmons.filter((h) => h.isMastered).length;

  const entries = all
    .map((data) => ({ data, card: collectedMap.get(data.id) }))
    .filter(({ card }) => {
      if (filter === 'collected') return !!card;
      if (filter === 'mastered') return !!card?.isMastered;
      return true;
    });

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: all.length },
    { key: 'collected', label: 'Logged', count: collectedHazmons.length },
    { key: 'mastered', label: 'Mastered', count: masteredCount },
  ];

  return (
    <section aria-labelledby="hazdex-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="hazdex-heading" className="text-base font-semibold">Hazard classes</h2>
        <div role="group" aria-label="Filter" className="inline-flex rounded-[var(--radius-control)] border border-line-strong p-0.5">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'h-9 rounded-md px-3 text-sm font-medium transition-colors',
                filter === f.key ? 'bg-raised text-fg' : 'text-muted hover:text-fg'
              )}
            >
              {f.label} <span className="tabular text-muted">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-[var(--radius-panel)] border border-line-strong p-10 text-center text-muted">
          {filter === 'mastered'
            ? 'Nothing mastered yet. Review a safety guide to mark a hazard class as mastered.'
            : 'Nothing logged yet. Scan your first chemical label to start your field log.'}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {entries.map(({ data, card }) => {
            const Icon = iconFor(data.ghsCategory);
            const dex = `#${String(data.dexNumber).padStart(2, '0')}`;
            if (!card) {
              return (
                <li key={data.id}>
                  <div className="flex h-full min-h-40 flex-col justify-between rounded-[var(--radius-panel)] border border-line-strong p-4 text-muted">
                    <span className="tabular font-mono text-xs">{dex}</span>
                    <Lock size={20} aria-hidden className="self-center opacity-60" />
                    <span className="text-sm">Not yet logged</span>
                  </div>
                </li>
              );
            }
            return (
              <li key={data.id}>
                <button
                  type="button"
                  onClick={() => onCardClick(card)}
                  className={cn(
                    'flex h-full min-h-40 w-full flex-col gap-3 rounded-[var(--radius-panel)] border bg-surface p-4 text-left transition-colors hover:bg-raised',
                    card.isMastered ? 'border-hazard/60' : 'border-line hover:border-line-strong'
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="tabular font-mono text-xs text-muted">{dex}</span>
                    {card.isMastered && (
                      <span className="inline-flex items-center gap-1 text-xs text-hazard">
                        <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden /> Mastered
                      </span>
                    )}
                  </div>
                  <Icon size={26} className="text-hazard" aria-hidden />
                  <div className="mt-auto min-w-0">
                    <p className="truncate font-semibold">{card.name}</p>
                    <p className="truncate text-sm text-muted">{card.subtitle}</p>
                    {card.timesEncountered > 1 && (
                      <p className="tabular mt-1 text-xs text-muted">Seen {card.timesEncountered}×</p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
