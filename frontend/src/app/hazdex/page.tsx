'use client';

import FieldLogView from '@/components/FieldLogView';
import { PageLoading } from '@/components/PageHeader';
import { useHouseholdHazdex } from '@/lib/useHouseholdHazdex';

export default function HazdexPage() {
  // Stored in this browser only (localStorage): no account needed.
  const hazdex = useHouseholdHazdex();
  if (!hazdex) return <div className="pt-16"><PageLoading label="Loading field log" /></div>;

  return (
    <FieldLogView
      collected={hazdex.collected}
      stats={hazdex.stats}
      publicPage
      scanHref="/scan"
      back={{ href: '/scan', label: 'Scanner' }}
      description="Every hazard class you have scanned on this device. Open one to review what it means."
    />
  );
}
