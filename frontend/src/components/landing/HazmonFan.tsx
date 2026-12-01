"use client";

import Image from "next/image";
import Link from "next/link";
import { MotionConfig, motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { HAZMON_DATABASE } from "@/types/hazmon";
import { GHS_CLASSES } from "@/lib/ghs";
import type { GHSCategory } from "@/types/hazmon";

/** Left-to-right; the middle one is the front card. */
const FAN: GHSCategory[] = ["acute-toxic", "corrosive", "flammable", "explosive", "environment"];

/**
 * The hero's fanned card row (layout from the landing reference): each
 * Hazmon is the mascot of one GHS hazard class. Cards rise in on load and
 * lift on hover/focus; the row is cropped by the hero's bottom edge.
 */
export default function HazmonFan() {
  const mid = (FAN.length - 1) / 2;
  return (
    <MotionConfig reducedMotion="user">
      <ul
        aria-label="Hazmon: one mascot per hazard class"
        className="relative mx-auto h-[170px] w-full max-w-6xl [--card-w:150px] [--spread:92px] sm:h-[230px] sm:[--card-w:210px] sm:[--spread:150px] lg:h-[270px] lg:[--card-w:236px] lg:[--spread:196px]"
      >
        {FAN.map((cat, i) => {
          const h = HAZMON_DATABASE[cat];
          const ghs = GHS_CLASSES.find((g) => g.category === cat);
          const offset = i - mid;
          const front = offset === 0;
          const rotate = offset * 6;
          const y = Math.abs(offset) * 26 + (front ? 0 : 10);
          return (
            <motion.li
              key={cat}
              className="absolute top-0"
              style={{
                left: `calc(50% + ${offset} * var(--spread) - var(--card-w) / 2)`,
                zIndex: 10 - Math.abs(offset) * 2,
                width: "var(--card-w)",
              }}
              initial={{ y: 220, rotate: 0, opacity: 0 }}
              animate={{ y, rotate, opacity: 1 }}
              whileHover={{ y: y - 24, rotate: rotate * 0.5 }}
              transition={{ type: "spring", stiffness: 140, damping: 18, delay: 0.25 + Math.abs(offset) * 0.08 }}
            >
              <Link
                href="/hazdex"
                className="group relative block aspect-[3/4] overflow-hidden rounded-[28px] bg-fg shadow-[0_30px_60px_-30px_rgb(28_25_23/0.55)] ring-1 ring-fg/10"
              >
                <Image
                  src={h.artworkPath!}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 236px, (min-width: 640px) 210px, 150px"
                  priority={front}
                  className="object-cover object-[50%_45%] transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <span aria-hidden className="absolute inset-x-0 top-0 h-2/5 bg-gradient-to-b from-fg/70 via-fg/25 to-transparent" />
                <span className="absolute left-4 top-4 right-4 text-canvas sm:left-5 sm:top-5">
                  <span className="block text-lg font-semibold leading-tight tracking-tight sm:text-2xl">{h.name}</span>
                  <span className="mt-0.5 block text-xs text-canvas/80 sm:text-sm">
                    {ghs?.title} · {ghs?.pictogramCode}
                  </span>
                </span>
              </Link>
              {front && (
                <Link
                  href="/scan"
                  className="absolute -right-3 top-[38%] z-20 hidden items-center gap-2 rounded-full bg-surface py-1.5 pl-4 pr-1.5 text-sm font-medium text-fg shadow-[var(--shadow-float)] transition-transform hover:-translate-y-0.5 sm:flex"
                >
                  Catch one
                  <span className="flex size-7 items-center justify-center rounded-full bg-hazard text-on-hazard">
                    <ArrowUpRight size={15} aria-hidden />
                  </span>
                </Link>
              )}
            </motion.li>
          );
        })}
      </ul>
    </MotionConfig>
  );
}
