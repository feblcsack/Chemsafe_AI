'use client';

import Link from 'next/link';
import { BookMarked, ScanLine, ArrowUpRight } from 'lucide-react';

interface QuickActionButton {
  href: string;
  emoji: string;
  title: string;
  description: string;
  gradient: string;
  hoverGradient: string;
  textColor: string;
}

interface QuickActionButtonsProps {
  actions?: QuickActionButton[];
}

// icon lookup so we don't render the emoji glyph directly, without changing the data shape
const ICONS: Record<string, any> = {
  '🎴': BookMarked,
  '🔍': ScanLine,
};

const defaultActions: QuickActionButton[] = [
  {
    href: '/worker/hazdex',
    emoji: '🎴',
    title: 'My Log',
    description: 'Field collection',
    gradient: 'from-purple-600 to-blue-600',
    hoverGradient: 'from-purple-700 to-blue-700',
    textColor: 'text-purple-200',
  },
  {
    href: '/worker/scan',
    emoji: '🔍',
    title: 'Scan Label',
    description: 'GHS detection',
    gradient: 'from-orange-600 to-red-600',
    hoverGradient: 'from-orange-700 to-red-700',
    textColor: 'text-orange-200',
  },
];

export default function QuickActionButtons({ actions = defaultActions }: QuickActionButtonsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {actions.map((action, index) => {
        const Icon = ICONS[action.emoji] || ScanLine;
        return (
          <Link key={index} href={action.href} className="group">
            <div className="w-full border border-dashed border-[#1C1A16]/30 hover:border-[#1C1A16]/70 bg-[#FBF9F3] rounded-sm p-4 text-left transition-colors">
              <div className="flex items-center justify-between mb-3">
                <div className="w-8 h-8 rounded-sm border border-[#1C1A16]/20 flex items-center justify-center">
                  <Icon size={16} className="text-[#1C1A16]" strokeWidth={1.75} />
                </div>
                <ArrowUpRight
                  size={14}
                  className="text-[#8A8478] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                />
              </div>
              <h3 className="font-display text-[#1C1A16] text-sm font-bold mb-0.5">{action.title}</h3>
              <p className="text-[#8A8478] text-xs">{action.description}</p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

// Export pre-configured button sets for different contexts
export const workerQuickActions: QuickActionButton[] = [
  {
    href: '/worker/hazdex',
    emoji: '🎴',
    title: 'My Log',
    description: 'Field collection',
    gradient: 'from-purple-600 to-blue-600',
    hoverGradient: 'from-purple-700 to-blue-700',
    textColor: 'text-purple-200',
  },
  {
    href: '/worker/scan',
    emoji: '🔍',
    title: 'Scan Label',
    description: 'GHS detection',
    gradient: 'from-orange-600 to-red-600',
    hoverGradient: 'from-orange-700 to-red-700',
    textColor: 'text-orange-200',
  },
];

export const householdQuickActions: QuickActionButton[] = [
  {
    href: '/hazdex',
    emoji: '🎴',
    title: 'My Log',
    description: 'Chemical collection',
    gradient: 'from-purple-600 to-blue-600',
    hoverGradient: 'from-purple-700 to-blue-700',
    textColor: 'text-purple-200',
  },
  {
    href: '/scan',
    emoji: '🔍',
    title: 'Scan Label',
    description: 'GHS detection',
    gradient: 'from-orange-600 to-red-600',
    hoverGradient: 'from-orange-700 to-red-700',
    textColor: 'text-orange-200',
  },
];
