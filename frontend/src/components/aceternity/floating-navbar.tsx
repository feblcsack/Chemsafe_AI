"use client";

/*
  Floating navbar, adapted from Aceternity UI "Floating Navbar"
  (https://ui.aceternity.com/components/floating-navbar).

  Changes from the original:
  - Visible on load (the original starts hidden), hides while scrolling
    down past the hero and returns on any upward scroll.
  - Three-part layout from the landing reference: brand left, link pill
    centred, actions right. Collapses to brand + menu below md.
  - Real links (next/link) with aria-current, a keyboard-reachable mobile
    menu that closes on Escape and on navigation, and reduced-motion support
    through MotionConfig.
  - Palette tokens instead of neutral and dark: classes.
*/

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useScroll } from "motion/react";
import { Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type FloatingNavItem = { name: string; link: string; icon: LucideIcon };

export function FloatingNav({
  navItems,
  activeHref,
  brand,
  actions,
  mobileActions,
}: {
  navItems: FloatingNavItem[];
  activeHref: string | null;
  brand: React.ReactNode;
  actions: React.ReactNode;
  mobileActions: React.ReactNode;
}) {
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setScrolled(y > 12);
    // Never hide near the top, or while the mobile menu is open.
    setHidden(!open && y > 240 && y > prev);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Close the menu when the route changes (adjusting state during render).
  const [seenHref, setSeenHref] = useState(activeHref);
  if (seenHref !== activeHref) {
    setSeenHref(activeHref);
    setOpen(false);
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={false}
        animate={{ y: hidden ? -110 : 0, opacity: hidden ? 0 : 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-x-0 top-3 z-[5000] px-3 sm:top-4 sm:px-5"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div
            className={cn(
              "flex h-12 shrink-0 items-center rounded-full border bg-surface/90 px-3 backdrop-blur-md transition-[border-color,box-shadow] duration-200",
              scrolled ? "border-line shadow-[var(--shadow-float)]" : "border-transparent"
            )}
          >
            {brand}
          </div>

          <nav
            aria-label="Main"
            className={cn(
              "mx-auto hidden h-12 items-center gap-1 rounded-full border bg-surface/80 p-1 backdrop-blur-md md:flex",
              "border-line shadow-[var(--shadow-float)]"
            )}
          >
            {navItems.map((item) => {
              const active = activeHref === item.link;
              return (
                <Link
                  key={item.link}
                  href={item.link}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative isolate flex h-10 items-center rounded-full px-4 text-sm font-medium transition-colors",
                    active ? "text-canvas" : "text-muted hover:text-fg"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="floating-nav-active"
                      className="absolute inset-0 -z-10 rounded-full bg-fg"
                      transition={{ type: "spring", bounce: 0.18, duration: 0.45 }}
                    />
                  )}
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto hidden items-center gap-2 md:flex">{actions}</div>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="floating-nav-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="ml-auto flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface/90 text-fg shadow-[var(--shadow-float)] backdrop-blur-md md:hidden"
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>

        <AnimatePresence>
          {open && (
            <motion.nav
              id="floating-nav-menu"
              aria-label="Main"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="mx-auto mt-2 max-w-6xl origin-top rounded-[var(--radius-panel)] border border-line bg-surface p-2 shadow-[var(--shadow-float)] md:hidden"
            >
              {navItems.map(({ link, name, icon: Icon }) => (
                <Link
                  key={link}
                  href={link}
                  onClick={() => setOpen(false)}
                  aria-current={activeHref === link ? "page" : undefined}
                  className={cn(
                    "flex h-12 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium",
                    activeHref === link ? "bg-raised text-fg" : "text-muted hover:bg-raised hover:text-fg"
                  )}
                >
                  <Icon size={18} aria-hidden />
                  {name}
                </Link>
              ))}
              <div className="mt-2 border-t border-line pt-2">{mobileActions}</div>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}
