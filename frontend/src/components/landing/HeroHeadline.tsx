"use client";

import { motion, MotionConfig } from "motion/react";
import BlurText from "@/components/reactbits/BlurText";
import ShinyText from "@/components/reactbits/ShinyText";

/**
 * Hero title: React Bits BlurText for the type, one handwritten word in the
 * logo's crayon voice. The real heading is the sr-only <h1>; the animated
 * copy is decorative so screen readers hear the sentence once.
 */
export default function HeroHeadline() {
  return (
    <MotionConfig reducedMotion="user">
      <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[13px] shadow-[var(--shadow-card)] backdrop-blur">
        {/* <span aria-hidden className="ghs-diamond text-hazard" /> */}
        <span className="font-medium text-hazard">GHS-Lens</span>
        <span aria-hidden className="text-line-strong">/</span>
        <ShinyText color="#5f574f" shineColor="#1c1917" speed={3} delay={1.5} className="font-medium">
          Recognised on your device
        </ShinyText>
      </p>

      <h1 className="sr-only">Read the label. Know the hazard.</h1>
      <div aria-hidden className="mt-6 select-none">
        <BlurText
          text="Read the label."
          trigger="load"
          delay={90}
          className="justify-center text-[clamp(2.6rem,7vw,5.25rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-fg"
        />
        <div className="flex flex-wrap items-baseline justify-center gap-x-[0.28em] text-[clamp(2.6rem,7vw,5.25rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-fg/45">
          <BlurText text="Know the" trigger="load" delay={90} stepDuration={0.35} className="justify-center" />
          <motion.span
            initial={{ opacity: 0, y: 18, rotate: -6, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, rotate: -3, filter: "blur(0px)" }}
            transition={{ delay: 0.55, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="relative inline-block font-[family-name:var(--font-hand)] text-[1.28em] font-bold leading-none tracking-normal text-hazard"
          >
            hazard.
            <svg viewBox="0 0 200 18" className="absolute -bottom-[0.08em] left-0 h-[0.22em] w-full" preserveAspectRatio="none">
              <motion.path
                d="M3 12 C 50 4, 120 3, 197 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 1.05, duration: 0.6, ease: "easeOut" }}
              />
            </svg>
          </motion.span>
        </div>
      </div>
    </MotionConfig>
  );
}
