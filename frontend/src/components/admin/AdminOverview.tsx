"use client";

import Link from "next/link";
import { ArrowUpRight, HardHat, MapPin, Plus, RefreshCw, ScanSearch, ShieldAlert, Users } from "lucide-react";
import CountUp from "@/components/reactbits/CountUp";
import { ComplianceSparkline, ComplianceTrend, RankedBars, SplitBar, ViolationHeatmap } from "@/components/charts/Charts";
import ErrorBoundary from "@/components/ErrorBoundary";
import SystemStatus from "@/components/SystemStatus";
import { GHS_CLASSES } from "@/lib/ghs";
import { lastDays, type DayPoint, type HeatRow } from "@/lib/dashboardStats";
import { cn } from "@/lib/utils";

export interface Zone {
  id: string;
  name: string;
  hazard_types: string[];
  required_ppe: string[];
}

export interface WorkerInZone {
  worker_id: string;
  zone_id: string;
  worker_name?: string;
}

export interface Analytics {
  total_zones: number;
  total_scans: number;
  most_common_hazard: string | null;
  hazard_breakdown: Record<string, number>;
  ppe_compliance_rate: number | null;
  total_violations: number;
}

export const hazardTitle = (cls: string) =>
  GHS_CLASSES.find((g) => `GHS_Symbol_${g.classSuffix}` === cls)?.title ?? cls.replace("GHS_Symbol_", "");

/** A translucent panel with the reference's "title · action" header row. */
function Panel({
  title,
  icon,
  action,
  className,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("glass flex flex-col rounded-[24px] p-5", className)} aria-label={title}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold">
          {icon && <span className="flex size-8 items-center justify-center rounded-full bg-surface text-fg shadow-[var(--shadow-card)] [&_svg]:size-4">{icon}</span>}
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function PanelLink({ href, children, samePage }: { href: string; children: React.ReactNode; samePage?: boolean }) {
  const cls = "inline-flex h-8 items-center gap-1 rounded-full border border-line bg-surface/70 px-3 text-xs font-medium text-muted transition-colors hover:text-fg";
  return samePage ? <a href={href} className={cls}>{children}</a> : <Link href={href} className={cls}>{children}</Link>;
}

function Stat({ label, value, suffix, icon, note, alert }: { label: string; value: number | null; suffix?: string; icon: React.ReactNode; note: string; alert?: boolean }) {
  return (
    <Panel title={label} icon={icon}>
      <p className={cn("text-4xl font-semibold tracking-tight", alert && "text-danger")}>
        {value === null ? <span className="text-2xl text-muted">No data</span> : <CountUp to={value} duration={1.2} separator="," suffix={suffix} />}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        {alert && <span aria-hidden className="ghs-diamond text-danger" />}
        {note}
      </p>
    </Panel>
  );
}

export default function AdminOverview({
  name,
  loaded,
  zones,
  activeWorkers,
  analytics,
  trend,
  heat,
  eventsCapped,
  days,
  onRefresh,
}: {
  name: string | null;
  loaded: boolean;
  zones: Zone[];
  activeWorkers: WorkerInZone[];
  analytics: Analytics | null;
  trend: DayPoint[];
  heat: HeatRow[];
  eventsCapped: boolean;
  days: number;
  onRefresh: () => void;
}) {
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const checks = trend.reduce((s, d) => s + d.compliant + d.violation, 0);
  const compliant = trend.reduce((s, d) => s + d.compliant, 0);
  const violations = analytics?.total_violations ?? 0;
  const rate = analytics?.ppe_compliance_rate ?? null;
  const perZone = zones
    .map((z) => ({ label: z.name, value: activeWorkers.filter((w) => w.zone_id === z.id).length }))
    .sort((a, b) => b.value - a.value);
  const hazards = Object.entries(analytics?.hazard_breakdown ?? {})
    .map(([k, v]) => ({ label: hazardTitle(k), value: v }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  return (
    <div className="space-y-4">
      {/* Greeting row */}
      <div className="flex flex-col gap-4 px-1 pb-2 pt-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">{today}</p>
          <h1 className="mt-1 text-3xl font-semibold leading-tight sm:text-[2.1rem]">
            <span className="text-muted/70">Hi{name ? `, ${name.split(" ")[0]}` : ""}.</span>
            <br />
            Here&apos;s your site today.
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface/70 px-4 text-sm font-medium backdrop-blur hover:bg-surface"
          >
            <RefreshCw size={15} aria-hidden /> Refresh
          </button>
          <Link
            href="/admin/zones/new"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-fg px-5 text-sm font-medium text-canvas shadow-[var(--shadow-card)] hover:bg-fg/85"
          >
            <Plus size={16} aria-hidden /> New zone
          </Link>
        </div>
      </div>

      {!loaded ? (
        <div role="status" className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
          <span className="sr-only">Loading overview</span>
          <div className="skeleton h-72 rounded-[24px] lg:col-span-3" />
          <div className="skeleton h-72 rounded-[24px] lg:col-span-6" />
          <div className="skeleton h-72 rounded-[24px] lg:col-span-3" />
        </div>
      ) : (
        <>
          {/* Row 1: workers · hero · zones */}
          <div className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
            <Panel title="Checked in" icon={<Users />} action={<PanelLink href="#monitoring" samePage>Live</PanelLink>} className="lg:col-span-3">
              <p className="text-5xl font-semibold tracking-tight">
                <CountUp to={activeWorkers.length} duration={1.1} />
              </p>
              <p className="mt-1 text-xs text-muted">workers in {zones.length} zone{zones.length === 1 ? "" : "s"} right now</p>
              <div className="mt-6 flex-1">
                <RankedBars rows={perZone.slice(0, 4)} unit="workers" tone="fg" empty="No zones yet." />
              </div>
            </Panel>

            <section
              aria-label="PPE compliance"
              className="relative isolate flex min-h-72 flex-col justify-between overflow-hidden rounded-[24px] bg-fg p-6 text-canvas shadow-[var(--shadow-float)] lg:col-span-6"
            >
              <div aria-hidden className="absolute -right-16 -top-24 -z-10 size-80 rounded-full bg-hazard/45 blur-3xl" />
              <div aria-hidden className="absolute -bottom-32 left-10 -z-10 size-72 rounded-full bg-hazard/20 blur-3xl" />
              <div aria-hidden className="dot-grid absolute inset-0 -z-10 opacity-[0.15] invert" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-canvas/70">PPE compliance</p>
                  <p className="mt-2 text-6xl font-semibold tracking-tight sm:text-7xl">
                    {rate === null ? <span className="text-4xl text-canvas/60">No data yet</span> : <CountUp to={rate} duration={1.4} suffix="%" />}
                  </p>
                </div>
                <a
                  href="#monitoring"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-canvas pl-4 pr-1.5 text-sm font-medium text-fg"
                >
                  Live view
                  <span className="flex size-7 items-center justify-center rounded-full bg-hazard text-on-hazard">
                    <ArrowUpRight size={14} aria-hidden />
                  </span>
                </a>
              </div>
              <div className="my-4 flex-1 content-end">
                <ComplianceSparkline data={trend} />
              </div>
              <div>
                <SplitBar a={compliant} b={checks - compliant} aLabel="Compliant checks" bLabel="Violations" />
                <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-canvas/75">
                  <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-canvas" />{compliant.toLocaleString()} compliant checks</span>
                  <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full bg-[#e2783f]" />{(checks - compliant).toLocaleString()} violations</span>
                  <span>last {days} days</span>
                </div>
              </div>
            </section>

            <Panel title="Work zones" icon={<MapPin />} action={<PanelLink href="#qrcodes" samePage>QR codes</PanelLink>} className="lg:col-span-3">
              {zones.length === 0 ? (
                <p className="flex-1 text-sm text-muted">No zones yet. Scan a chemical label to assess an area and create its first zone.</p>
              ) : (
                <ul className="flex flex-1 flex-col gap-2">
                  {zones.slice(0, 4).map((z) => {
                    const count = activeWorkers.filter((w) => w.zone_id === z.id).length;
                    return (
                      <li key={z.id} className="rounded-2xl bg-surface/80 px-3.5 py-2.5 shadow-[var(--shadow-card)]">
                        <p className="truncate text-sm font-medium">{z.name}</p>
                        <p className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted">
                          <span className="truncate">{z.required_ppe.length ? z.required_ppe.join(", ") : "No PPE set"}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                            <HardHat size={12} aria-hidden /> {count}
                          </span>
                        </p>
                      </li>
                    );
                  })}
                  {zones.length > 4 && <li className="px-1 text-xs text-muted">+{zones.length - 4} more below</li>}
                </ul>
              )}
              <Link href="/admin/zones/new" className="mt-4 inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-hazard text-sm font-medium text-on-hazard hover:bg-hazard-strong">
                <Plus size={15} aria-hidden /> Create zone
              </Link>
            </Panel>
          </div>

          {/* Row 2: small stats · heatmap */}
          <div className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5">
              <Stat label="Violations" value={violations} icon={<ShieldAlert />} note={violations > 0 ? "Logged PPE incidents" : "None logged"} alert={violations > 0} />
              <Stat label="Assessments" value={analytics ? analytics.total_scans : null} icon={<ScanSearch />} note="Workplace label scans" />
              <Stat label="Zones" value={zones.length} icon={<MapPin />} note={`${zones.filter((z) => z.required_ppe.length > 0).length} with PPE rules`} />
              <Panel title="Top hazard" icon={<ShieldAlert />}>
                <p className="text-2xl font-semibold leading-tight">
                  {analytics?.most_common_hazard ? hazardTitle(analytics.most_common_hazard) : <span className="text-muted">None yet</span>}
                </p>
                <p className="mt-1 text-xs text-muted">Most frequent in assessments</p>
              </Panel>
            </div>
            <Panel title="Violations by zone" icon={<ShieldAlert />} className="lg:col-span-7">
              <ViolationHeatmap rows={heat} days={lastDays(days)} />
            </Panel>
          </div>

          {/* Row 3: trend · hazards */}
          <div className="grid gap-4 lg:grid-cols-12 [&>*]:min-w-0">
            <Panel title={`PPE checks, last ${days} days`} icon={<HardHat />} className="lg:col-span-8">
              <ComplianceTrend data={trend} />
              {eventsCapped && <p className="mt-3 text-xs text-muted">Showing the most recent 5,000 checks.</p>}
            </Panel>
            <Panel title="Hazards found" icon={<ScanSearch />} action={<PanelLink href="#scanner" samePage>Assess</PanelLink>} className="lg:col-span-4">
              <RankedBars rows={hazards} unit="assessments" empty="No hazard assessments yet. Scan a label from Assess hazards." />
            </Panel>
          </div>

          {/* Row 4: all zones · health */}
          {zones.length > 0 && (
            <Panel title={`All zones (${zones.length})`} icon={<MapPin />}>
              <div className="-mx-5 -mb-5 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr className="border-y border-line">
                      <th scope="col" className="px-5 py-2.5 font-medium">Zone</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Checked in</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Required PPE</th>
                      <th scope="col" className="px-5 py-2.5 font-medium">Hazards</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {zones.map((z) => {
                      const count = activeWorkers.filter((w) => w.zone_id === z.id).length;
                      return (
                        <tr key={z.id} className="transition-colors hover:bg-surface/60">
                          <th scope="row" className="px-5 py-3 font-semibold">{z.name}</th>
                          <td className="tabular px-5 py-3">
                            <span className={cn("inline-flex items-center gap-1.5", count > 0 ? "text-fg" : "text-muted")}>
                              <span aria-hidden className="ghs-diamond" data-hollow={count > 0 ? undefined : ""} />
                              {count}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-muted">{z.required_ppe.length ? z.required_ppe.join(", ") : "None specified"}</td>
                          <td className="px-5 py-3 text-muted">
                            {z.hazard_types.length ? Array.from(new Set(z.hazard_types)).map(hazardTitle).join(", ") : "None detected"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <ErrorBoundary>
            <SystemStatus />
          </ErrorBoundary>
        </>
      )}
    </div>
  );
}
