'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { hazmonService } from '@/lib/hazmonService';
import FieldLogView, { type FieldLogStats } from '@/components/FieldLogView';
import { PageLoading } from '@/components/PageHeader';
import type { HazmonCard } from '@/types/hazmon';

export default function WorkerHazdexPage() {
  const router = useRouter();
  const [collected, setCollected] = useState<HazmonCard[]>([]);
  const [stats, setStats] = useState<FieldLogStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!user) {
          router.push('/login');
          return;
        }
        // One query: stats are derived from the collection we already have.
        const hazdex = await hazmonService.getUserHazdex(user.id);
        setCollected(hazdex);
        setStats(hazmonService.statsFor(hazdex));
      } catch (error) {
        console.error('Error loading field log:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [router]);

  if (loading) return <PageLoading label="Loading field log" />;

  return (
    <FieldLogView
      collected={collected}
      stats={stats}
      scanHref="/worker/scan"
      back={{ href: '/worker/dashboard', label: 'Dashboard' }}
      description="Every hazard class you have scanned, with what it means and what to wear."
      allowImageUpload
    />
  );
}
