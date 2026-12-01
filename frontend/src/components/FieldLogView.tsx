'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ScanLine } from 'lucide-react';
import HazdexGrid from '@/components/HazdexGrid';
import HazmonCardReveal from '@/components/HazmonCardReveal';
import PageHeader from '@/components/PageHeader';
import { GHS_CLASSES } from '@/lib/ghs';
import type { HazmonCard } from '@/types/hazmon';

export interface FieldLogStats {
  totalCollected: number;
  totalPossible: number;
  masteredCount: number;
  totalScans: number;
  completionPercent: number;
  recentDiscoveries: HazmonCard[];
}

const scanButton =
  'inline-flex h-11 items-center gap-2 rounded-full bg-fg px-5 text-sm font-medium text-canvas shadow-[var(--shadow-card)] transition-colors hover:bg-fg/85';

/**
 * The field log screen, shared by the anonymous household flow (/hazdex,
 * localStorage) and the signed-in worker flow (/worker/hazdex, Supabase).
 * Pages only load data; everything visible lives here.
 */
export default function FieldLogView({
  collected,
  stats,
  scanHref,
  back,
  description,
  allowImageUpload = false,
  publicPage = false,
}: {
  collected: HazmonCard[];
  stats: FieldLogStats | null;
  scanHref: string;
  back: { href: string; label: string };
  description: string;
  allowImageUpload?: boolean;
  /** Under the floating navbar (household) instead of the workspace shell. */
  publicPage?: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<HazmonCard | null>(null);

  const figures = stats
    ? [
        { label: 'Hazard classes logged', value: `${stats.totalCollected} / ${stats.totalPossible}` },
        { label: 'Completion', value: `${stats.completionPercent}%` },
        { label: 'Total scans', value: String(stats.totalScans) },
        { label: 'Mastered', value: String(stats.masteredCount) },
      ]
    : [];

  return (
    <main className={publicPage ? "mx-auto max-w-6xl px-4 pb-16 pt-24 sm:px-6 sm:pt-28" : "mx-auto max-w-6xl px-3 pb-10 pt-4 sm:px-4 md:px-2"}>
      <PageHeader
        title="Field log"
        description={description}
        back={back}
        actions={
          <Link href={scanHref} className={scanButton}>
            <ScanLine size={16} aria-hidden /> Scan a label
          </Link>
        }
      />

      {stats && (
        <div className={`mb-8 overflow-hidden rounded-[var(--radius-panel)] ${publicPage ? "border border-line bg-surface shadow-[var(--shadow-card)]" : "glass"}`}>
          <dl className="grid grid-cols-2 sm:grid-cols-4">
            {figures.map((f, i) => (
              <div
                key={f.label}
                className={`border-line p-4 ${i % 2 === 1 ? 'border-l' : ''} ${i < 2 ? 'border-b sm:border-b-0' : ''} ${i === 2 ? 'sm:border-l' : ''}`}
              >
                <dt className="text-xs text-muted">{f.label}</dt>
                <dd className="tabular mt-1 text-2xl font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
          <div
            className="h-1 bg-raised"
            role="progressbar"
            aria-label="Field log completion"
            aria-valuenow={stats.completionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-hazard" style={{ width: `${stats.completionPercent}%` }} />
          </div>
        </div>
      )}

      {stats && stats.recentDiscoveries.length > 0 && (
        <section className="mb-8" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="mb-3 text-base font-semibold">Recently logged</h2>
          <ul className="flex gap-3 overflow-x-auto pb-2">
            {stats.recentDiscoveries.map((h) => {
              const Icon = GHS_CLASSES.find((g) => g.category === h.ghsCategory)?.icon ?? ScanLine;
              return (
                <li key={h.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelected(h)}
                    className="flex w-36 flex-col items-start gap-2 rounded-[var(--radius-control)] border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong hover:bg-raised"
                  >
                    <Icon size={20} className="text-hazard" aria-hidden />
                    <span className="w-full truncate text-sm font-semibold">{h.name}</span>
                    <span className="tabular text-xs text-muted">{new Date(h.discoveredAt).toLocaleDateString()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {collected.length === 0 && (
        <section className="mb-8 rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">Nothing logged yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            Scan your first GHS label. Each hazard class you identify is saved here for quick reference.
          </p>
          <Link href={scanHref} className={`${scanButton} mt-6`}>
            <ScanLine size={16} aria-hidden /> Scan a label
          </Link>
        </section>
      )}

      <HazdexGrid collectedHazmons={collected} onCardClick={setSelected} />

      {selected && (
        <HazmonCardReveal
          hazmonCard={selected}
          isNew={false}
          onClose={() => setSelected(null)}
          onViewSafety={() => router.push(`/#hazard-${selected.ghsCategory}`)}
          allowImageUpload={allowImageUpload}
        />
      )}
    </main>
  );
}
