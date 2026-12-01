'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BookMarked, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import GHSScannerWithHazmon from '@/components/GHSScannerWithHazmon';
import PageHeader, { PageLoading } from '@/components/PageHeader';
import { hazmonService } from '@/lib/hazmonService';

type Stats = Awaited<ReturnType<typeof hazmonService.getHazdexStats>>;

const TIPS = [
  'Light the label evenly; avoid glare from a torch.',
  'Hold the camera steady for one to two seconds.',
  'Centre the pictogram in the frame.',
];

export default function WorkerScanPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    async function loadUser() {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!user) {
          router.push('/login');
          return;
        }
        setUserId(user.id);
        setStats(await hazmonService.getHazdexStats(user.id));
      } catch (error) {
        console.error('Error loading user:', error);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [router]);

  async function handleScanComplete() {
    if (userId) setStats(await hazmonService.getHazdexStats(userId));
  }

  if (loading) return <PageLoading label="Loading scanner" />;
  if (!userId) return null;

  return (
    <main className="mx-auto max-w-4xl px-3 pb-10 pt-4 sm:px-4 md:px-2">
      <PageHeader
        title="Scan a hazard label"
        description="Identify GHS pictograms, see what they mean and what to wear. Recognition runs on this device."
        back={{ href: '/worker/dashboard', label: 'Dashboard' }}
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto]">
        <ul className="glass flex flex-col gap-1.5 rounded-[var(--radius-panel)] p-4 text-sm text-muted">
          {TIPS.map((tip) => (
            <li key={tip} className="flex items-center gap-2.5">
              <span aria-hidden className="ghs-diamond text-hazard" />
              {tip}
            </li>
          ))}
        </ul>
        {stats && stats.totalCollected > 0 && (
          <Link
            href="/worker/hazdex"
            className="glass group flex items-center gap-3 rounded-[var(--radius-panel)] p-4 transition-transform hover:-translate-y-0.5"
          >
            <BookMarked size={20} className="text-hazard" aria-hidden />
            <div>
              <p className="text-sm font-semibold">Field log</p>
              <p className="tabular text-xs text-muted">
                {stats.totalCollected} of {stats.totalPossible} hazard classes logged
              </p>
            </div>
            <ChevronRight size={16} className="ml-2 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </div>

      <GHSScannerWithHazmon userId={userId} onScanComplete={handleScanComplete} />
    </main>
  );
}
