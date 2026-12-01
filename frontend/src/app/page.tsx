import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookMarked, Camera, ChevronRight, Eye, Lock, PenLine, ScanLine, Shield, ShieldCheck } from "lucide-react";
import { GHS_CLASSES } from "@/lib/ghs";
import { HAZMON_DATABASE } from "@/types/hazmon";
import { hazmonArt } from "@/lib/hazmonArt";
import HeroHeadline from "@/components/landing/HeroHeadline";
import HazmonFan from "@/components/landing/HazmonFan";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import Logo from "@/components/shell/Logo";

/*
  Landing page / household mode.
 
  Layout follows the landing reference: floating pill navbar, centred
  two-line headline with one script word, a fanned row of character cards
  cropped by the hero's bottom edge. The characters are the Hazmon, one per
  GHS hazard class. Light "label paper" palette shared with the app.

  Server component; only the hero headline, the card fan and the spotlight
  cards hydrate.
*/

const pillars = [
  {
    icon: ScanLine,
    title: "GHS Lens",
    description:
      "Point the camera at a label. The pictogram is recognised on your device and explained in plain language.",
    action: "Open scanner",
    href: "/scan",
  },
  {
    icon: BookMarked,
    title: "Hazdex",
    description:
      "Every hazard you scan is caught as a Hazmon card and kept in your Hazdex, so next time you already know it.",
    action: "Open my Hazdex",
    href: "/hazdex",
  },
  {
    icon: ShieldCheck,
    title: "Zone watch",
    description:
      "Supervisors see which zones are compliant, live from their cameras, and alert the worker who needs to act.",
    action: "Workplace sign in",
    href: "/login",
  },
];

const steps = [
  { icon: Camera, title: "Point", detail: "Aim your phone or laptop camera at a hazard label, even a faded or torn one." },
  { icon: Eye, title: "Read", detail: "GHS Lens identifies the pictogram and explains the risk in plain words." },
  { icon: PenLine, title: "Log it", detail: "The hazard is added to your Hazdex, so you recognise it faster next time." },
  { icon: Shield, title: "Act", detail: "You see the PPE required and, on a job site, the zone's own requirements." },
];

const faqs = [
  {
    q: "What does GHS Lens recognise?",
    a: "The nine standard GHS hazard pictograms, including on labels that are partly torn, faded, or printed in a language you don't read. It tells you the hazard class and the PPE that applies.",
  },
  {
    q: "Does scanning send my camera feed anywhere?",
    a: "No. Label recognition runs on the device itself, so nothing leaves your phone or laptop just to identify a label.",
  },
  {
    q: "What are Hazmon?",
    a: "Each of the nine hazard classes has a mascot. Scanning a label with that pictogram adds its Hazmon card to your Hazdex, with the real hazard statement and the PPE advice on the back.",
  },
  {
    q: "Is this for supervisors or field workers?",
    a: "Both. Field workers use the scanner and check into zones. Supervisors create zones, set the PPE each one requires, and watch compliance from their cameras.",
  },
];

const dex = Object.values(HAZMON_DATABASE).sort((a, b) => a.dexNumber - b.dexNumber);

export default function Home() {
  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden pt-28 sm:pt-36">
        <div aria-hidden className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,black,transparent)]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[70%] bg-[radial-gradient(50%_60%_at_50%_100%,rgb(181_77_23/0.16),transparent)]" />

        {/* Pointer tags, after the reference's floating name cursors. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-40 mx-auto hidden max-w-5xl lg:block">
          <span className="absolute left-6 top-24 flex -rotate-3 items-start gap-1">
            <span className="mt-5 rounded-full bg-fg px-3 py-1 text-xs font-medium text-canvas shadow-[var(--shadow-float)]">Flammable · GHS02</span>
            <svg width="18" height="18" viewBox="0 0 24 24" className="-scale-x-100 text-fg"><path d="M4 3l16 7-7 2-2 7z" fill="currentColor" /></svg>
          </span>
          <span className="absolute right-4 top-44 flex rotate-2 items-start gap-1">
            <svg width="18" height="18" viewBox="0 0 24 24" className="text-hazard"><path d="M4 3l16 7-7 2-2 7z" fill="currentColor" /></svg>
            <span className="mt-5 rounded-full bg-hazard px-3 py-1 text-xs font-medium text-on-hazard shadow-[var(--shadow-float)]">Corrosive · GHS05</span>
          </span>
        </div>

        <div className="mx-auto max-w-4xl px-5 text-center">
          <HeroHeadline />
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            ChemSafe turns a phone camera into a hazard label reader. Scan a chemical symbol, understand what it
            means, and know what to wear before you touch anything.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/scan"
              className="inline-flex h-12 items-center gap-2 rounded-full bg-fg pl-6 pr-2 text-[15px] font-medium text-canvas shadow-[var(--shadow-float)] transition-transform hover:-translate-y-0.5"
            >
              Scan a label
              <span className="flex size-8 items-center justify-center rounded-full bg-hazard text-on-hazard">
                <ScanLine size={16} aria-hidden />
              </span>
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center gap-1.5 rounded-full border border-line-strong bg-surface/70 px-6 text-[15px] font-medium text-fg backdrop-blur transition-colors hover:bg-surface"
            >
              Team dashboard
              <ChevronRight size={16} aria-hidden />
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted">
            <li className="flex items-center gap-2"><Lock size={14} aria-hidden />Runs on your device</li>
            <li className="flex items-center gap-2"><span aria-hidden className=" text-hazard" />No account needed to scan</li>
          </ul>
        </div>

        <div className="mt-10 sm:mt-12">
          <HazmonFan />
        </div>
      </section>

      {/* ── Three tools ──────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="font-[family-name:var(--font-hand)] text-2xl text-hazard">one product</p>
          <h2 className="mt-1 text-3xl font-semibold sm:text-4xl">Three jobs, from the kitchen shelf to the plant floor</h2>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, description, action, href }, i) => (
            <SpotlightCard
              key={title}
              theme="light"
              spotlightColor="#b54d17"
              intensity={0.35}
              className={i === 0 ? "!p-0 md:row-span-1" : "!p-0"}
            >
              <Link href={href} className="group flex h-full flex-col gap-3 p-7">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-raised text-hazard">
                  <Icon size={20} aria-hidden />
                </span>
                <h3 className="mt-2 text-xl font-semibold">{title}</h3>
                <p className="leading-relaxed text-muted">{description}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-fg">
                  {action}
                  <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
          <h2 className="text-3xl font-semibold sm:text-4xl">One scan, four things happen</h2>
          <p className="mt-3 max-w-xl text-muted">A shorter path from seeing a symbol to knowing what to do about it.</p>
          <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {steps.map(({ icon: Icon, title, detail }, i) => (
              <li key={title} className="relative">
                <span aria-hidden className="font-[family-name:var(--font-hand)] text-5xl leading-none text-hazard/80">
                  {i + 1}
                </span>
                <div className="mt-3 flex items-center gap-2.5">
                  <Icon size={18} aria-hidden className="text-fg" />
                  <h3 className="text-lg font-semibold">
                    <span className="sr-only">Step {i + 1}: </span>
                    {title}
                  </h3>
                </div>
                <p className="mt-2 leading-relaxed text-muted">{detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Hazdex preview ───────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="font-[family-name:var(--font-hand)] text-2xl text-hazard">gotta know &apos;em all</p>
            <h2 className="mt-1 text-3xl font-semibold sm:text-4xl">Nine hazard classes, nine Hazmon</h2>
            <p className="mt-3 text-muted">
              Scan a label and its Hazmon joins your Hazdex, with the real hazard statement and what to wear.
            </p>
          </div>
          <Link href="/hazdex" className="inline-flex h-11 shrink-0 items-center gap-1.5 self-start rounded-full border border-line-strong bg-surface px-5 text-sm font-medium hover:bg-raised sm:self-auto">
            Open my Hazdex <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {dex.map((h) => {
            const ghs = GHS_CLASSES.find((g) => g.category === h.ghsCategory);
            const Icon = ghs?.icon;
            const art = hazmonArt(h.id, h.artworkPath);
            return (
              <li key={h.id} className="group relative aspect-[4/5] overflow-hidden rounded-[22px] border border-line bg-surface shadow-[var(--shadow-card)] first:col-span-2 first:aspect-[8/5] lg:first:row-span-2 lg:first:aspect-auto">
                {art ? (
                  <Image
                    src={art}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <span aria-hidden className="absolute inset-0 flex items-center justify-center bg-raised">
                    <span className="flex size-16 rotate-45 items-center justify-center rounded-md border-[3px] border-hazard/40 bg-surface">
                      {Icon && <Icon className="size-7 -rotate-45 text-fg/25" />}
                    </span>
                  </span>
                )}
                <span className={art ? "absolute inset-x-0 bottom-0 bg-gradient-to-t from-fg/80 to-transparent p-4 pt-10 text-canvas" : "absolute inset-x-0 bottom-0 p-4 text-fg"}>
                  <span className="block text-xs opacity-75">#{String(h.dexNumber).padStart(3, "0")} · {ghs?.title}</span>
                  <span className="block text-base font-semibold">{art ? h.name : `${h.name} · art coming`}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── Hazard reference ─────────────────────────────────── */}
      <section id="hazards" className="scroll-mt-24 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
          <h2 className="text-3xl font-semibold sm:text-4xl">All nine GHS hazard classes, explained plainly</h2>
          <p className="mt-3 max-w-2xl text-muted">
            Every pictogram in the Globally Harmonized System maps to a hazard class, a signal word, and a precaution.
          </p>
          <div className="mt-10 overflow-hidden rounded-[var(--radius-panel)] border border-line bg-canvas sm:overflow-x-auto">
            {/* Below 640px each row stacks as a card; the anchors stay on the rows. */}
            <table className="w-full border-collapse text-left text-sm max-sm:block sm:min-w-[640px]">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted max-sm:hidden">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-medium">Pictogram</th>
                  <th scope="col" className="px-5 py-3.5 font-medium">Signal word</th>
                  <th scope="col" className="px-5 py-3.5 font-medium">What it means</th>
                  <th scope="col" className="hidden px-5 py-3.5 font-medium lg:table-cell">Statement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line max-sm:block">
                {GHS_CLASSES.map((h) => {
                  const Icon = h.icon;
                  const danger = h.signalWord === "Danger";
                  return (
                    <tr key={h.category} id={`hazard-${h.category}`} className="scroll-mt-24 align-top transition-colors target:bg-hazard/10 hover:bg-surface max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:py-3">
                      <th scope="row" className="px-5 py-4 font-normal max-sm:pb-1">
                        <div className="flex items-center gap-4">
                          <span aria-hidden className="ml-1 flex size-8 shrink-0 rotate-45 items-center justify-center rounded-[4px] border-2 border-hazard bg-surface">
                            <Icon className="size-4 -rotate-45 text-fg" strokeWidth={2.2} />
                          </span>
                          <div>
                            <p className="font-semibold text-fg">{h.title}</p>
                            <p className="font-mono text-xs text-muted">{h.pictogramCode}</p>
                          </div>
                        </div>
                      </th>
                      <td className="px-5 py-4 max-sm:pb-1">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${danger ? "bg-hazard text-on-hazard" : "border border-hazard/40 text-hazard"}`}>
                          {h.signalWord}
                        </span>
                      </td>
                      <td className="max-w-md px-5 py-4 leading-relaxed text-muted max-sm:col-span-2 max-sm:pt-0">{h.plainMeaning}</td>
                      <td className="hidden px-5 py-4 text-muted lg:table-cell">
                        <span className="font-mono text-xs text-fg">{h.hCode}</span> {h.hStatement}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────── */}
      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="font-[family-name:var(--font-hand)] text-2xl text-hazard">good questions</p>
          <h2 className="mt-1 text-3xl font-semibold sm:text-4xl">Before you scan</h2>
        </div>
        <div className="flex flex-col gap-3">
          {faqs.map((item) => (
            <details key={item.q} className="group rounded-[var(--radius-panel)] border border-line bg-surface px-5 shadow-[var(--shadow-card)] open:pb-1">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-raised transition-transform group-open:rotate-90">
                  <ChevronRight size={16} aria-hidden />
                </span>
              </summary>
              <p className="max-w-2xl pb-5 leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── Closing ──────────────────────────────────────────── */}
      <section className="px-3 pb-3 sm:px-5 sm:pb-5">
        <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-fg px-6 py-14 text-canvas sm:px-12 sm:py-16">
          <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-hazard/35 blur-3xl" />
          <div className="flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="max-w-xl text-3xl font-semibold sm:text-4xl">
                The next label you see,{" "}
                <span className="font-[family-name:var(--font-hand)] text-[1.15em] font-bold tracking-normal text-[#e2783f]">scan it</span>{" "}
                before you guess.
              </h2>
              <p className="mt-3 text-canvas/70">Free to use in the field. Sign in only if you manage a team or a zone.</p>
            </div>
            <Link
              href="/scan"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-canvas pl-6 pr-2 text-[15px] font-medium text-fg transition-transform hover:-translate-y-0.5"
            >
              Scan now
              <span className="flex size-8 items-center justify-center rounded-full bg-hazard text-on-hazard">
                <ScanLine size={16} aria-hidden />
              </span>
            </Link>
          </div>
        </div>
        <footer className="mx-auto mt-8 flex max-w-6xl flex-col items-center justify-between gap-4 px-2 pb-4 text-sm text-muted sm:flex-row">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link href="/scan" className="hover:text-fg">Scanner</Link>
            <Link href="/hazdex" className="hover:text-fg">Hazdex</Link>
            <Link href="/#hazards" className="hover:text-fg">Hazard guide</Link>
            <Link href="/login" className="hover:text-fg">Workplace sign in</Link>
          </nav>
        </footer>
      </section>
    </main>
  );
}
