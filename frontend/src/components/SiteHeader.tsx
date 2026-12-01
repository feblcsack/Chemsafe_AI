"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, BookMarked, Home, LayoutDashboard, LogIn, ScanLine, ShieldAlert } from "lucide-react";
import { FloatingNav, type FloatingNavItem } from "@/components/aceternity/floating-navbar";
import Logo from "@/components/shell/Logo";
import { useSession } from "@/lib/useSession";

const LINKS: FloatingNavItem[] = [
  { name: "Home", link: "/", icon: Home },
  { name: "Scanner", link: "/scan", icon: ScanLine },
  { name: "Hazdex", link: "/hazdex", icon: BookMarked },
  { name: "Hazard guide", link: "/#hazards", icon: ShieldAlert },
];

/** Workplace screens have their own sidebar shell (see WorkspaceShell). */
const WORKSPACE = /^\/(admin|worker)(\/|$)/;

/**
 * Household / public header: the floating pill navbar. Renders nothing on
 * workplace routes.
 */
export default function SiteHeader() {
  const pathname = usePathname();
  const session = useSession();
  if (WORKSPACE.test(pathname)) return null;

  const dashboardHref = session ? (session.role === "admin" ? "/admin/dashboard" : "/worker/dashboard") : null;
  const activeHref = LINKS.some((l) => l.link === pathname) ? pathname : null;

  return (
    <header>
      <a href="#main" className="skip-to-content">Skip to content</a>
      <FloatingNav
        navItems={LINKS}
        activeHref={activeHref}
        brand={<Logo />}
        actions={
          <>
            {dashboardHref ? (
              <Link
                href={dashboardHref}
                className="flex h-12 items-center gap-2 rounded-full bg-fg px-5 text-sm font-medium text-canvas shadow-[var(--shadow-float)] transition-colors hover:bg-fg/85"
              >
                <LayoutDashboard size={16} aria-hidden />
                My workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="flex h-12 items-center rounded-full px-4 text-sm font-medium text-fg transition-colors hover:bg-surface/80"
                >
                  Workplace sign in
                </Link>
                <Link
                  href="/scan"
                  className="flex h-12 items-center gap-1.5 rounded-full bg-fg pl-5 pr-4 text-sm font-medium text-canvas shadow-[var(--shadow-float)] transition-colors hover:bg-fg/85"
                >
                  Scan a label
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </>
            )}
          </>
        }
        mobileActions={
          <Link
            href={dashboardHref ?? "/login"}
            className="flex h-12 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium text-fg hover:bg-raised"
          >
            {dashboardHref ? <LayoutDashboard size={18} aria-hidden /> : <LogIn size={18} aria-hidden />}
            {dashboardHref ? "My workspace" : "Workplace sign in"}
          </Link>
        }
      />
    </header>
  );
}
