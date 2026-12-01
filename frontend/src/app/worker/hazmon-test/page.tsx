'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { hazmonService } from '@/lib/hazmonService';
import HazmonCardReveal from '@/components/HazmonCardReveal';
import { HazmonCard } from '@/types/hazmon';
import { notFound } from 'next/navigation';
import { sileo } from 'sileo';

/**
 * Developer test harness for the Hazmon flow. Its buttons write test scans
 * into the signed-in user's real collection, so it only exists in
 * development builds.
 */
export default function HazmonTestPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <HazmonTestHarness />;
}

function HazmonTestHarness() {
  const [hazmon, setHazmon] = useState<HazmonCard | null>(null);
  const [isNew, setIsNew] = useState(false);
  const supabase = createClient();

  async function testFlammableScan() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      sileo.warning({ title: 'Sign in first' });
      return;
    }

    try {
      const result = await hazmonService.processGHSScan({
        userId: user.id,
        ghsCategory: 'flammable',
        productName: 'Test Ethanol 95%',
        ghsFact: 'H225: Cairan dan uap sangat mudah terbakar.',
        safetyRecommendation: 'P210: Jauhkan dari panas/api. Gunakan sarung tangan nitrile.',
        safetyScore: 3,
      });

      setHazmon(result.hazmonCard);
      setIsNew(result.isNewDiscovery);
    } catch (error) {
      console.error('Error:', error);
      sileo.error({ title: 'Test scan failed', description: (error as Error).message });
    }
  }

  async function testCombination() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Scan 1: Flammable
    await hazmonService.processGHSScan({
      userId: user.id,
      ghsCategory: 'flammable',
      productName: 'Ethanol',
      ghsFact: 'H225: Highly flammable',
      safetyRecommendation: 'P210: Keep away from heat',
      safetyScore: 3,
    });

    // Scan 2: Oxidizing (should trigger alert!)
    const result = await hazmonService.processGHSScan({
      userId: user.id,
      ghsCategory: 'oxidizing',
      productName: 'Hydrogen Peroxide',
      ghsFact: 'H272: May intensify fire',
      safetyRecommendation: 'P220: Keep away from combustible materials',
      safetyScore: 4,
    });

    if (result.combinationAlert) {
      sileo.warning({ title: 'Combination alert', description: result.combinationAlert.warningMessage });
    }

    setHazmon(result.hazmonCard);
    setIsNew(result.isNewDiscovery);
  }

  return (
    <div className="p-4 sm:p-8">
      <div className="max-w-md mx-auto">
        <h1 className="text-fg text-3xl font-semibold mb-2">🧪 Hazmon Test</h1>
        <p className="text-muted mb-6">Test Hazmon system without real scanner</p>
        
        <div className="space-y-3">
          <button
            onClick={testFlammableScan}
            className="w-full bg-hazard hover:bg-hazard-strong text-on-hazard px-6 py-4 rounded-[var(--radius-panel)] font-semibold text-left"
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">🔥</span>
              <div>
                <div className="font-bold">Test: Ignivore (Flammable)</div>
                <div className="text-sm text-on-hazard/80">Simulate ethanol scan</div>
              </div>
            </div>
          </button>

          <button
            onClick={testCombination}
            className="w-full bg-fg hover:bg-fg/85 text-canvas px-6 py-4 rounded-[var(--radius-panel)] font-semibold text-left"
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <div className="font-bold">Test: Dangerous Combination</div>
                <div className="text-sm text-canvas/75">Flammable + Oxidizing alert</div>
              </div>
            </div>
          </button>

          <a
            href="/worker/hazdex"
            className="block w-full glass text-fg px-6 py-4 rounded-[var(--radius-panel)] font-semibold text-center"
          >
            🎴 View My Hazdex
          </a>

          <a
            href="/worker/dashboard"
            className="block w-full border border-line-strong bg-surface hover:bg-raised text-fg px-6 py-4 rounded-[var(--radius-panel)] font-semibold text-center"
          >
            ← Back to Dashboard
          </a>
        </div>
      </div>

      {hazmon && (
        <HazmonCardReveal
          hazmonCard={hazmon}
          isNew={isNew}
          onClose={() => setHazmon(null)}
          onViewSafety={() => sileo.info({ title: 'Safety guide', description: 'Opens the hazard table on the home page.' })}
        />
      )}
    </div>
  );
}