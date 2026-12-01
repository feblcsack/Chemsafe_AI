"use client";

/*
  Sidebar, adapted from Aceternity UI "Sidebar"
  (https://ui.aceternity.com/components/sidebar).

  Changes from the original:
  - Collapse is an explicit, remembered toggle instead of hover-to-open
    (a supervisor uses this all shift; hover-expand fights the pointer).
  - Mobile drawer has a backdrop, closes on Escape / link click, and its
    toggles are real <button>s with labels. Icons are lucide (already a
    dependency) instead of @tabler/icons-react.
  - Links are next/link (or a plain <a> for same-page #section links, so
    the browser fires hashchange), with aria-current.
  - Palette tokens and the translucent .glass panel instead of neutral-*.
*/

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { cn } from "@/lib/utils";

type SidebarContextProps = { open: boolean; setOpen: (open: boolean) => void; mobile: boolean };
const SidebarContext = createContext<SidebarContextProps | undefined>(undefined);

export function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used within <Sidebar>");
  return context;
}

const STORAGE_KEY = "chemsafe_sidebar_collapsed";
const listeners = new Set<() => void>();
function subscribeCollapsed(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    /* private mode: the toggle still works for this page view */
  }
  listeners.forEach((l) => l());
}

/** Desktop + mobile sidebar. `brand` sits at the top, `footer` at the bottom. */
export function Sidebar({
  brand,
  footer,
  children,
  label = "Workspace",
}: {
  brand: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  label?: string;
}) {
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <MotionConfig reducedMotion="user">
      {/* Desktop */}
      <SidebarContext.Provider value={{ open: !collapsed, setOpen: (o) => writeCollapsed(!o), mobile: false }}>
        <motion.aside
          aria-label={label}
          initial={false}
          animate={{ width: collapsed ? 76 : 264 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="glass sticky top-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col overflow-hidden rounded-[24px] p-3 md:flex"
        >
          <div className="flex h-12 items-center justify-between gap-2 pl-1">
            {brand}
          </div>
          <nav aria-label={label} className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
            {children}
          </nav>
          {footer && <div className="mt-3 border-t border-line pt-3">{footer}</div>}
          <button
            type="button"
            onClick={() => writeCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            className="mt-2 flex h-10 w-full items-center gap-3 rounded-[var(--radius-control)] px-[14px] text-sm text-muted transition-colors hover:bg-raised hover:text-fg"
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
            {!collapsed && <span className="whitespace-nowrap">Collapse</span>}
          </button>
        </motion.aside>
      </SidebarContext.Provider>

      {/* Mobile */}
      <SidebarContext.Provider value={{ open: true, setOpen: setMobileOpen, mobile: true }}>
        <div className="glass sticky top-2 z-40 mx-2 mt-2 flex h-14 items-center justify-between rounded-full px-3 md:hidden">
          {brand}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            aria-controls="sidebar-drawer"
            className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-raised"
          >
            <Menu size={20} aria-hidden />
          </button>
        </div>
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                key="backdrop"
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-[90] bg-fg/25 backdrop-blur-[2px] md:hidden"
              />
              <motion.div
                key="drawer"
                id="sidebar-drawer"
                role="dialog"
                aria-modal="true"
                aria-label={label}
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-y-0 left-0 z-[100] flex w-[min(86vw,320px)] flex-col bg-surface p-4 shadow-[var(--shadow-float)] md:hidden"
              >
                <div className="flex h-12 items-center justify-between">
                  {brand}
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-fg hover:bg-raised"
                  >
                    <X size={20} aria-hidden />
                  </button>
                </div>
                <nav aria-label={label} className="mt-4 flex flex-1 flex-col gap-0.5 overflow-y-auto">
                  {children}
                </nav>
                {footer && <div className="mt-3 border-t border-line pt-3">{footer}</div>}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </SidebarContext.Provider>
    </MotionConfig>
  );
}

/** Small uppercase group heading ("General", "Tools"). Hidden when collapsed. */
export function SidebarSection({ title }: { title: string }) {
  const { open } = useSidebar();
  return (
    <p
      className={cn(
        "px-[14px] pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted/80 first:pt-0",
        !open && "invisible h-4 pb-0 pt-2"
      )}
    >
      {title}
    </p>
  );
}

export function SidebarLink({
  href,
  label,
  icon,
  active,
  samePage,
  badge,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  /** Use a plain <a> so a same-page #hash link fires hashchange. */
  samePage?: boolean;
  badge?: React.ReactNode;
}) {
  const { open, mobile, setOpen } = useSidebar();
  const className = cn(
    "group/sidebar relative flex h-11 shrink-0 items-center gap-3 rounded-[var(--radius-control)] px-[14px] text-sm font-medium transition-colors",
    active ? "bg-fg text-canvas" : "text-muted hover:bg-raised hover:text-fg"
  );
  const body = (
    <>
      <span className="flex w-[18px] shrink-0 justify-center [&_svg]:size-[18px]">{icon}</span>
      <motion.span
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        transition={{ duration: 0.15 }}
        className={cn("whitespace-nowrap transition-transform duration-150 group-hover/sidebar:translate-x-0.5", !open && "sr-only")}
      >
        {label}
      </motion.span>
      {badge && open && <span className="ml-auto">{badge}</span>}
    </>
  );
  const common = {
    className,
    "aria-current": active ? ("page" as const) : undefined,
    title: open ? undefined : label,
    onClick: mobile ? () => setOpen(false) : undefined,
  };
  return samePage ? (
    <a href={href} {...common}>
      {body}
    </a>
  ) : (
    <Link href={href} {...common}>
      {body}
    </Link>
  );
}
