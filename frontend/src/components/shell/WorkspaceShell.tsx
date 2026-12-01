"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookMarked,
  Cctv,
  Gauge,
  LayoutDashboard,
  LogOut,
  PlusSquare,
  QrCode,
  ScanLine,
  ScanSearch,
} from "lucide-react";
import { sileo } from "sileo";
import { Sidebar, SidebarLink, SidebarSection, useSidebar } from "@/components/aceternity/sidebar";
import Logo from "@/components/shell/Logo";
import { createClient } from "@/lib/supabase/client";
import { initials, useHash, useSession, type Role } from "@/lib/useSession";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: React.ReactNode; section?: string; match: (path: string, hash: string) => boolean };

/** Sections of /admin/dashboard, addressed by #hash (see that page). */
export const ADMIN_SECTIONS = ["overview", "monitoring", "scanner", "qrcodes", "setup"] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export const adminSectionFromHash = (hash: string): AdminSection =>
  (ADMIN_SECTIONS as readonly string[]).includes(hash) ? (hash as AdminSection) : "overview";

const onAdminDash = (p: string) => p === "/admin/dashboard";

const NAV: Record<Role, { title: string; items: Item[] }[]> = {
  admin: [
    {
      title: "General",
      items: [
        { href: "/admin/dashboard#overview", label: "Overview", icon: <LayoutDashboard />, match: (p, h) => onAdminDash(p) && adminSectionFromHash(h) === "overview" },
        { href: "/admin/dashboard#monitoring", label: "Live monitoring", icon: <Activity />, match: (p, h) => onAdminDash(p) && h === "monitoring" },
        { href: "/admin/dashboard#scanner", label: "Assess hazards", icon: <ScanSearch />, match: (p, h) => onAdminDash(p) && h === "scanner" },
      ],
    },
    {
      title: "Zones",
      items: [
        { href: "/admin/zones/new", label: "New zone", icon: <PlusSquare />, match: (p) => p.startsWith("/admin/zones/new") },
        { href: "/admin/dashboard#qrcodes", label: "QR codes", icon: <QrCode />, match: (p, h) => onAdminDash(p) && h === "qrcodes" },
        { href: "/admin/dashboard#setup", label: "Camera setup", icon: <Cctv />, match: (p, h) => onAdminDash(p) && h === "setup" },
      ],
    },
  ],
  worker: [
    {
      title: "General",
      items: [
        { href: "/worker/dashboard", label: "Dashboard", icon: <Gauge />, match: (p) => p === "/worker/dashboard" },
        { href: "/worker/scan", label: "Scan label", icon: <ScanLine />, match: (p) => p === "/worker/scan" },
        { href: "/worker/hazdex", label: "Field log", icon: <BookMarked />, match: (p) => p === "/worker/hazdex" },
      ],
    },
  ],
};

function Brand({ home }: { home: string }) {
  const { open } = useSidebar();
  return <Logo href={home} markOnly={!open} />;
}

function Account({ name, role }: { name: string; role: Role }) {
  const { open } = useSidebar();
  const router = useRouter();

  async function signOut() {
    await createClient().auth.signOut();
    sileo.info({ title: "Signed out", description: "See you on the next shift." });
    router.push("/login");
  }

  return (
    <div className="flex flex-col gap-1">
      <div className={cn("flex items-center gap-3 rounded-[var(--radius-control)] px-[7px] py-1.5", !open && "justify-center px-0")}>
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-hazard text-xs font-semibold text-on-hazard"
        >
          {initials(name)}
        </span>
        {open && (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-medium">{name}</span>
            <span className="block text-xs capitalize text-muted">{role === "admin" ? "Supervisor" : "Field worker"}</span>
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={signOut}
        title={open ? undefined : "Sign out"}
        className="flex h-11 items-center gap-3 rounded-[var(--radius-control)] px-[14px] text-sm font-medium text-muted transition-colors hover:bg-raised hover:text-fg"
      >
        <LogOut size={18} aria-hidden className="shrink-0" />
        <span className={cn("whitespace-nowrap", !open && "sr-only")}>Sign out</span>
      </button>
    </div>
  );
}

/** Sidebar layout for every /admin/* and /worker/* screen. */
export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hash = useHash();
  const session = useSession();
  // The proxy already limits /admin to admins; the path is a safe fallback
  // while the session loads.
  const role: Role = session?.role ?? (pathname.startsWith("/admin") ? "admin" : "worker");
  const home = role === "admin" ? "/admin/dashboard" : "/worker/dashboard";

  return (
    <div className="app-backdrop min-h-dvh">
      <a href="#workspace-content" className="skip-to-content">Skip to content</a>
      <div className="mx-auto flex max-w-[1680px] flex-col md:flex-row md:gap-3 md:p-3">
        <Sidebar
          label={role === "admin" ? "Supervisor workspace" : "Worker workspace"}
          brand={<Brand home={home} />}
          footer={session ? <Account name={session.name} role={session.role} /> : <div className="skeleton h-12" />}
        >
          {NAV[role].map((group) => (
            <div key={group.title} className="flex flex-col gap-0.5">
              <SidebarSection title={group.title} />
              {group.items.map((item) => (
                <SidebarLink
                  key={item.href}
                  href={item.href}
                  label={item.label}
                  icon={item.icon}
                  active={item.match(pathname, hash)}
                  samePage={item.href.includes("#") && pathname === item.href.split("#")[0]}
                />
              ))}
            </div>
          ))}
        </Sidebar>
        <div id="workspace-content" className="min-w-0 flex-1">
          {children}
        </div>
      </div>
    </div>
  );
}
