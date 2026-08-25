"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ScanLine,
  ShieldCheck,
  Eye,
  BookMarked,
  Target,
  QrCode,
  Camera,
  Shield,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  PenLine,
} from "lucide-react";
import { GHS_CLASSES } from "@/lib/ghs";

/* ---------------------------------------------------------
   Design notes (kept here on purpose, not decoration):
   - No gradients anywhere. Flat paper (#F7F4EC), ink (#1C1A16),
     one hazard red (#B8481E) and one checklist green (#3D6B4F),
     used sparingly, never as backgrounds.
   - "Coret-coretan" is literal: dashed hand-drawn borders,
     slight rotation on annotation elements, underline strokes
     drawn as SVG rather than CSS border, margin notes in a
     handwriting typeface (Kalam) that mimic what a worker
     might actually scribble in a field logbook.
   - Layout follows a logbook: a ruled left margin, entries
     stacked like a real inspection notebook rather than a
     symmetrical marketing hero.
--------------------------------------------------------- */

const pillars = [
  {
    icon: ScanLine,
    title: "GHS Lens",
    description:
      "Point the camera at a label. The system reads the pictogram and tells you what it means in plain language.",
    action: "Open scanner",
    href: "/scan",
    note: "works even on damaged labels",
  },
  {
    icon: BookMarked,
    title: "Field Log",
    description:
      "Every label you scan is saved to a personal reference list, so the next time you see it, you already know it.",
    action: "View my log",
    href: "/worker/hazdex",
    note: "builds up over time",
  },
  {
    icon: ShieldCheck,
    title: "Zone Watch",
    description:
      "Supervisors get a live view of which zones are compliant and where PPE checks are overdue.",
    action: "Open dashboard",
    href: "/login",
    note: "for team leads",
  },
];

const gameplayLoop = [
  {
    icon: Camera,
    title: "Point",
    detail: "Aim your phone or laptop camera at a hazard label, even a faded or torn one.",
  },
  {
    icon: Eye,
    title: "Read",
    detail: "GHS Lens identifies the pictogram and explains the risk in your language.",
  },
  {
    icon: PenLine,
    title: "Log it",
    detail: "The label is added to your reference log, so you recognize it faster next time.",
  },
  {
    icon: Shield,
    title: "Act",
    detail: "You get the PPE needed and, if you're on a job site, the zone gets briefed automatically.",
  },
];

// All nine GHS pictogram classes, pulled from the shared reference data so
// the icon/H-code/signal word here always match what the scanner reports.
const hazardClasses = GHS_CLASSES;

const faqs = [
  {
    q: "What does GHS Lens actually recognize?",
    a: "It reads the nine standard GHS hazard pictograms, including on labels that are partly torn, faded, or printed in a language you don't read. It tells you the hazard class and the PPE that applies.",
  },
  {
    q: "What is the field log for?",
    a: "It's a running record of every label you've scanned. Instead of forgetting what a symbol meant last month, you can look it up, and your team lead can see which hazards your crew has already encountered.",
  },
  {
    q: "Is this meant for supervisors or field workers?",
    a: "Both. Field workers use the scanner day to day. Supervisors use the dashboard to see zone compliance and flag where a briefing or PPE check is overdue.",
  },
  {
    q: "Does scanning send my camera feed anywhere?",
    a: "No. Recognition runs on the device itself, so nothing leaves your phone or laptop just to identify a label.",
  },
];

export default function Home() {
  return (
    <main className="relative min-h-screen bg-[#F7F4EC] text-[#1C1A16] font-body">
      <style jsx global>{`
        @import url("https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap");
        .font-display {
          font-family: "Space Grotesk", sans-serif;
        }
        .font-hand {
          font-family: "Kalam", cursive;
        }
        .font-body {
          font-family: "Inter", sans-serif;
        }
      `}</style>

      {/* ambient ruled-paper texture, very quiet, no gradient */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(transparent, transparent 35px, #D8D2C2 35px, #D8D2C2 36px)",
        }}
      />
      {/* logbook margin rule */}
      <div className="pointer-events-none fixed left-8 md:left-16 top-0 bottom-0 w-px bg-[#C74B2E]/30 z-0" />

      {/* ---------------- HERO ---------------- */}
      <section className="relative z-10 px-8 md:px-24 pt-24 pb-20 max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 mb-8 -rotate-1"
        >
          <span className="font-hand text-lg text-[#B8481E] border border-dashed border-[#B8481E]/60 rounded-full px-4 py-1">
            entry 001 — new in the field kit
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="font-display font-semibold text-4xl md:text-6xl leading-[1.08] mb-6 max-w-3xl"
        >
          Read the label before it
          <br />
          reads <span className="relative inline-block">
            you.
            <HandUnderline className="absolute -bottom-2 left-0 w-full text-[#B8481E]" />
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
          className="text-[#5B5548] text-lg max-w-xl leading-relaxed mb-10"
        >
          Hazmon turns a phone camera into a hazard label reader. Scan a
          chemical symbol, understand what it means, and know what to wear
          before you touch anything — even when the label is torn, faded,
          or in a language you don't read.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.18 }}
          className="flex flex-col sm:flex-row gap-4 mb-20"
        >
          <Link
            href="/scan"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1C1A16] text-[#F7F4EC] px-6 py-3 font-medium text-sm hover:bg-[#3A362E] transition-colors"
          >
            <QrCode size={16} />
            Scan a label
            <ArrowRight size={16} />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-[#1C1A16]/25 px-6 py-3 font-medium text-sm hover:border-[#1C1A16] transition-colors"
          >
            <ShieldCheck size={16} />
            Team dashboard
          </Link>
        </motion.div>

        {/* pillars — logbook entry cards, dashed hand-drawn borders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {pillars.map((pillar, i) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.24 + i * 0.08 }}
              >
                <Link href={pillar.href} className="group block h-full">
                  <div className="h-full rounded-sm border border-dashed border-[#1C1A16]/30 bg-[#FBF9F3] p-5 hover:border-[#1C1A16]/70 transition-colors relative">
                    <span className="absolute -top-3 -left-2 font-hand text-xs text-[#8A8478] rotate-[-4deg]">
                      {pillar.note}
                    </span>
                    <div className="w-9 h-9 rounded-sm border border-[#1C1A16]/20 flex items-center justify-center mb-4">
                      <Icon size={18} strokeWidth={1.75} />
                    </div>
                    <h3 className="font-display font-semibold text-base mb-1.5">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#5B5548] leading-relaxed mb-4">
                      {pillar.description}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      {pillar.action}
                      <ArrowUpRight
                        size={14}
                        className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
                      />
                    </span>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="relative z-10 px-8 md:px-24 py-20 border-t border-dashed border-[#1C1A16]/20">
        <div className="max-w-5xl">
          <p className="font-hand text-[#B8481E] text-lg mb-2 rotate-[-1deg]">
            how it works
          </p>
          <h2 className="font-display font-semibold text-3xl md:text-4xl mb-4 max-w-xl">
            One scan, four things happen
          </h2>
          <p className="text-[#5B5548] text-base max-w-xl mb-14">
            No points, no leaderboard. Just a shorter path from seeing a
            symbol to knowing what to do about it.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
            {gameplayLoop.map((item, i) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: i * 0.08 }}
                  className="relative"
                >
                  <span className="font-hand text-2xl text-[#B8481E] block mb-3">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="w-10 h-10 rounded-full border border-[#1C1A16]/25 flex items-center justify-center mb-4">
                    <Icon size={18} strokeWidth={1.75} />
                  </div>
                  <h3 className="font-display font-semibold text-base mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#5B5548] leading-relaxed">
                    {item.detail}
                  </p>
                  {i < gameplayLoop.length - 1 && (
                    <ArrowRight
                      size={16}
                      className="hidden md:block absolute top-1 -right-5 text-[#1C1A16]/25"
                    />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- HAZARD REFERENCE ---------------- */}
      <section className="relative z-10 px-8 md:px-24 py-20 border-t border-dashed border-[#1C1A16]/20">
        <div className="max-w-5xl">
          <p className="font-hand text-[#B8481E] text-lg mb-2 rotate-[-1deg]">
            what it recognizes
          </p>
          <h2 className="font-display font-semibold text-3xl md:text-4xl mb-4 max-w-xl">
            All nine GHS hazard classes, explained plainly
          </h2>
          <p className="text-[#5B5548] text-base max-w-xl mb-12">
            Every pictogram in the Globally Harmonized System maps to a
            hazard class, a signal word, and a specific precaution. Hazmon
            recognizes all nine — here's what each one actually means.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {hazardClasses.map((h, i) => {
              const Icon = h.icon;
              const rotations = ["-rotate-1", "rotate-1", "-rotate-[0.5deg]"];
              const isDanger = h.signalWord === "Danger";
              return (
                <motion.div
                  key={h.category}
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.05 }}
                  className={`border border-dashed border-[#1C1A16]/30 rounded-sm p-4 bg-[#FBF9F3] ${rotations[i % rotations.length]}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center border-2 border-dashed flex-shrink-0"
                      style={{
                        borderColor: isDanger ? "#B8481E" : "#1C1A16",
                        backgroundColor: isDanger ? "#B8481E12" : "#1C1A1608",
                      }}
                    >
                      <Icon
                        size={19}
                        strokeWidth={1.6}
                        className={isDanger ? "text-[#B8481E]" : "text-[#1C1A16]/70"}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 flex-shrink-0 ${
                        isDanger
                          ? "bg-[#B8481E] text-[#F7F4EC]"
                          : "border border-[#1C1A16]/40 text-[#5B5548]"
                      }`}
                    >
                      {h.signalWord}
                    </span>
                  </div>

                  <p className="font-hand text-[#B8481E] text-xs mb-0.5">
                    {h.pictogramCode}
                  </p>
                  <h3 className="font-display font-semibold text-base mb-1.5">
                    {h.title}
                  </h3>
                  <p className="text-xs text-[#5B5548] leading-relaxed mb-2">
                    {h.plainMeaning}
                  </p>
                  <p className="text-[10px] text-[#1C1A16]/50 font-mono border-t border-dashed border-[#1C1A16]/15 pt-2">
                    {h.hCode} — {h.hStatement}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section className="relative z-10 px-8 md:px-24 py-20 border-t border-dashed border-[#1C1A16]/20">
        <div className="max-w-2xl">
          <p className="font-hand text-[#B8481E] text-lg mb-2 rotate-[-1deg]">
            questions
          </p>
          <h2 className="font-display font-semibold text-3xl md:text-4xl mb-10">
            Before you scan
          </h2>

          <div className="space-y-0 divide-y divide-dashed divide-[#1C1A16]/20 border-t border-b border-dashed border-[#1C1A16]/20">
            {faqs.map((item, i) => (
              <motion.details
                key={item.q}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: i * 0.05 }}
                className="group py-5"
              >
                <summary className="list-none cursor-pointer flex items-start justify-between gap-4">
                  <span className="font-medium text-[#1C1A16] leading-snug">
                    {item.q}
                  </span>
                  <ArrowRight
                    size={16}
                    className="shrink-0 mt-1 text-[#8A8478] group-open:rotate-90 transition-transform"
                  />
                </summary>
                <p className="text-sm text-[#5B5548] mt-3 leading-relaxed pr-8">
                  {item.a}
                </p>
              </motion.details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CLOSING CTA ---------------- */}
      <section className="relative z-10 px-8 md:px-24 py-24 border-t border-dashed border-[#1C1A16]/20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="max-w-2xl"
        >
          <h2 className="font-display font-semibold text-3xl md:text-4xl mb-4 leading-tight">
            The next label you see,
            <br />
            scan it before you guess.
          </h2>
          <p className="text-[#5B5548] text-base mb-8">
            Free to use in the field. No account needed to scan — sign in
            only if you're managing a team.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 mb-10">
            <Link
              href="/scan"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1C1A16] text-[#F7F4EC] px-6 py-3 font-medium text-sm hover:bg-[#3A362E] transition-colors"
            >
              <Target size={16} />
              Scan now
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#1C1A16]/25 px-6 py-3 font-medium text-sm hover:border-[#1C1A16] transition-colors"
            >
              <ShieldCheck size={16} />
              Worker sign-in
            </Link>
          </div>

          <div className="flex items-center gap-6 text-sm text-[#5B5548] flex-wrap font-hand text-base">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-[#3D6B4F]" />
              runs on your device
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-[#3D6B4F]" />
              reads damaged labels
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={15} className="text-[#3D6B4F]" />
              keeps a field log
            </span>
          </div>
        </motion.div>
      </section>
    </main>
  );
}

/** Hand-drawn underline stroke, drawn as SVG so it reads as ink, not CSS border. */
function HandUnderline({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 12"
      preserveAspectRatio="none"
      className={className}
      style={{ height: 10 }}
    >
      <path
        d="M2 8 C 40 2, 90 10, 130 5 C 155 2, 175 7, 198 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}