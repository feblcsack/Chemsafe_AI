'use client';

import { useState } from 'react';
import GHSScanner from '@/components/GHSScanner';
import HazmonCardReveal from '@/components/HazmonCardReveal';
import CombinationAlert from '@/components/CombinationAlert';
import { hazmonService } from '@/lib/hazmonService';
import { HazmonCard, GHSCategory, HAZMON_DATABASE, CombinationAlert as CombinationAlertType } from '@/types/hazmon';
import { getGHSByClass, getGHSByCategory } from '@/lib/ghs';
import { Detection } from '@/lib/onnx/inference';
import { useRouter } from 'next/navigation';

interface GHSScannerWithHazmonProps {
  userId: string;
  onScanComplete?: (hazmonCard: HazmonCard) => void;
}

/**
 * Wrapper component that integrates GHSScanner with Hazmon collection system
 */
export default function GHSScannerWithHazmon({
  userId,
  onScanComplete,
}: GHSScannerWithHazmonProps) {
  const router = useRouter();
  const [revealedHazmon, setRevealedHazmon] = useState<HazmonCard | null>(null);
  const [isNewDiscovery, setIsNewDiscovery] = useState(false);
  const [combinationAlert, setCombinationAlert] = useState<CombinationAlertType | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleScanResult = async (
    detections: Detection[],
    ocrText: string,
    ocrConfidence: number
  ) => {
    if (detections.length === 0) {
      return;
    }

    setProcessing(true);

    try {
      // Get the highest confidence detection
      const primaryDetection = detections.reduce((prev, current) =>
        current.confidence > prev.confidence ? current : prev
      );

      // Map detection class to GHS category
      const ghsCategory = mapDetectionToGHSCategory(primaryDetection.class);
      
      if (!ghsCategory) {
        console.error('Unknown GHS category:', primaryDetection.class);
        return;
      }

      // No OCR in the capture flow anymore (unreliable on real-world labels
      // and added latency for text the rest of the pipeline doesn't need).
      // Fall back to a readable label derived from the hazard class itself.
      const productName = HAZMON_DATABASE[ghsCategory]?.typeLabel
        ? `Unidentified ${HAZMON_DATABASE[ghsCategory].typeLabel.toLowerCase()} product`
        : 'Unidentified product';

      // Get GHS fact and safety recommendation from your existing logic
      // For now, using placeholder - integrate with your existing system
      const ghsFact = getGHSFact(ghsCategory);
      const safetyRecommendation = getSafetyRecommendation(ghsCategory);
      const safetyScore = calculateSafetyScore(primaryDetection.confidence, ghsCategory);

      // Process through Hazmon service
      const result = await hazmonService.processGHSScan({
        userId,
        ghsCategory,
        productName,
        ghsFact,
        safetyRecommendation,
        safetyScore,
        // Add scan ID if you have it from your existing scan table
        // scanId: existingScanId,
      });

      // Show Hazmon card reveal
      setRevealedHazmon(result.hazmonCard);
      setIsNewDiscovery(result.isNewDiscovery);

      // Check for dangerous combinations
      if (result.combinationAlert) {
        // Show combination alert after Hazmon reveal
        setTimeout(() => {
          setCombinationAlert(result.combinationAlert!);
        }, 2000);
      }

      // Callback
      if (onScanComplete) {
        onScanComplete(result.hazmonCard);
      }
    } catch (error) {
      console.error('Error processing Hazmon scan:', error);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <>
      <GHSScanner onResult={handleScanResult} />

      {/* Hazmon Card Reveal */}
      {revealedHazmon && (
        <HazmonCardReveal
          hazmonCard={revealedHazmon}
          isNew={isNewDiscovery}
          onClose={() => {
            setRevealedHazmon(null);
            setIsNewDiscovery(false);
          }}
          onViewSafety={() => {
            // The hazard reference table on the landing page is the safety guide.
            router.push(`/#hazard-${revealedHazmon.ghsCategory}`);
          }}
        />
      )}

      {/* Combination Alert */}
      {combinationAlert && (
        <CombinationAlert
          combination={combinationAlert}
          onClose={() => setCombinationAlert(null)}
          onViewProcedure={() => {
            // Navigate to detailed procedure
            router.push(`/safety/combinations/${combinationAlert.id}`);
          }}
        />
      )}
    </>
  );
}

// Helper functions (integrate with your existing logic)

function mapDetectionToGHSCategory(detectionClass: string): GHSCategory | null {
  return getGHSByClass(detectionClass)?.category ?? null;
}

function getGHSFact(category: GHSCategory): string {
  const info = getGHSByCategory(category);
  return info ? `${info.hCode}: ${info.hStatement} ${info.plainMeaning}` : "Hazard details unavailable.";
}

function getSafetyRecommendation(category: GHSCategory): string {
  return getGHSByCategory(category)?.ppeRecommendation ?? "Follow standard PPE precautions for this hazard class.";
}

function calculateSafetyScore(confidence: number, category: GHSCategory): number {
  // Base danger level by category
  const baseDanger: Record<GHSCategory, number> = {
    'explosive': 5,
    'acute-toxic': 5,
    'health-hazard': 4,
    'corrosive': 4,
    'oxidizing': 4,
    'flammable': 3,
    'compressed-gas': 3,
    'environment': 3,
    'irritant': 2,
  };

  return baseDanger[category] || 3;
}
