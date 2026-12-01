"use client";

/*
  Supervisor charts, hand-built (no chart library) to the dataviz rules:
  thin marks with a 4px rounded data-end and a square baseline, a 2px
  surface gap between stacked parts, hairline solid grid, legend for every
  multi-series chart, a hover + keyboard tooltip on every mark, and a
  screen-reader table for each chart.

  Colour, within the three-colour system:
    ink  = compliant / neutral magnitude
    rust = violations / hazards (always with the legend word)
  The heatmap is one hue (rust), light to dark, with a scale legend.
*/

import { useState } from "react";
import { cn } from "@/lib/utils";
import { niceMax, type DayPoint, type HeatRow } from "@/lib/dashboardStats";

function Tooltip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      role="tooltip"
      className={cn(
        "pointer-events-none absolute z-20 min-w-36 rounded-xl bg-fg px-3 py-2 text-xs text-canvas shadow-[var(--shadow-float)]",
        className
      )}
    >
      {children}
    </div>
  );
}

function LegendKey({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span aria-hidden className={cn("size-2.5 rounded-[3px]", className)} />
      {label}
    </span>
  );
}

/* ── Stacked daily columns: compliant (ink) + violation (rust) ─────────── */

export function ComplianceTrend({ data }: { data: DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...data.map((d) => d.compliant + d.violation)));
  const ticks = [max, max / 2, 0];
  const total = data.reduce((s, d) => s + d.compliant + d.violation, 0);
  const labelEvery = data.length > 10 ? 2 : 1;

  return (
    <figure className="flex h-full flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <LegendKey className="bg-fg" label="Compliant" />
        <LegendKey className="bg-hazard" label="Violation" />
      </div>
      {total === 0 ? (
        <p className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line-strong py-10 text-center text-sm text-muted">
          No PPE checks logged in the last {data.length} days. They appear here once a monitored camera sees a worker.
        </p>
      ) : (
        <div className="relative flex flex-1 gap-3" aria-hidden>
          {/* y axis */}
          <div className="flex h-44 flex-col justify-between pb-0 text-right text-[11px] tabular-nums text-muted">
            {ticks.map((t) => (
              <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
                {t.toLocaleString()}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            <div className="absolute inset-x-0 top-0 h-44">
              {ticks.map((t, i) => (
                <span key={t} className="absolute inset-x-0 h-px bg-line" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
              ))}
            </div>
            <ol className="relative flex h-44 items-end justify-between gap-1">
              {data.map((d, i) => {
                const sum = d.compliant + d.violation;
                const h = (sum / max) * 100;
                const vShare = sum ? d.violation / sum : 0;
                return (
                  <li
                    key={d.key}
                    className="group relative flex h-full flex-1 items-end justify-center"
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive((a) => (a === i ? null : a))}
                  >
                    <span className="flex w-full max-w-6 flex-col gap-[2px]" style={{ height: `${h}%` }}>
                      {d.violation > 0 && (
                        <span className="w-full rounded-t-[4px] bg-hazard" style={{ flexGrow: vShare }} />
                      )}
                      {d.compliant > 0 && (
                        <span
                          className={cn("w-full bg-fg", d.violation === 0 && "rounded-t-[4px]")}
                          style={{ flexGrow: 1 - vShare }}
                        />
                      )}
                    </span>
                    {active === i && <span className="absolute inset-y-0 -z-10 w-full rounded-lg bg-fg/[0.04]" />}
                    {active === i && (
                      <Tooltip className={cn("bottom-[calc(100%+8px)]", i > data.length / 2 ? "right-0" : "left-0")}>
                        <p className="font-medium">{d.weekday}, {d.label}</p>
                        <p className="mt-1 flex justify-between gap-4"><span>Compliant</span><span className="tabular-nums">{d.compliant}</span></p>
                        <p className="flex justify-between gap-4"><span>Violation</span><span className="tabular-nums">{d.violation}</span></p>
                      </Tooltip>
                    )}
                  </li>
                );
              })}
            </ol>
            <ol className="mt-2 flex justify-between gap-1 text-[11px] text-muted">
              {data.map((d, i) => (
                <li key={d.key} className="flex-1 text-center">
                  {i % labelEvery === (data.length - 1) % labelEvery ? d.day : ""}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
      <div className="sr-only"><table>
        <caption>PPE checks per day</caption>
        <thead>
          <tr><th scope="col">Day</th><th scope="col">Compliant</th><th scope="col">Violation</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}><th scope="row">{d.weekday} {d.label}</th><td>{d.compliant}</td><td>{d.violation}</td></tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
}

/* ── Ranked horizontal bars (single series) ───────────────────────────── */

export function RankedBars({
  rows,
  unit,
  empty,
  tone = "hazard",
}: {
  rows: { label: string; value: number }[];
  unit: string;
  empty: string;
  tone?: "hazard" | "fg";
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">{empty}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.label}: ${r.value} ${unit}`}>
          <span className="truncate text-muted">{r.label}</span>
          <span className="h-2.5 rounded-full bg-raised">
            <span
              className={cn("block h-full rounded-full", tone === "hazard" ? "bg-hazard" : "bg-fg")}
              style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }}
            />
          </span>
          <span className="tabular-nums font-medium">
            {r.value}
            <span className="sr-only"> {unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ── Heatmap: violations per zone per day (sequential rust) ────────────── */

const HEAT_STEPS = ["bg-raised", "bg-hazard/20", "bg-hazard/40", "bg-hazard/70", "bg-hazard"];
function heatStep(v: number, max: number) {
  if (v === 0) return 0;
  if (max <= 4) return Math.min(4, v);
  return Math.min(4, 1 + Math.floor(((v - 1) / max) * 4));
}

export function ViolationHeatmap({ rows, days }: { rows: HeatRow[]; days: { key: string; label: string; weekday: string; day: number }[] }) {
  const [active, setActive] = useState<{ r: number; c: number } | null>(null);
  const max = Math.max(0, ...rows.flatMap((r) => r.counts));

  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">Create a zone to see its violations here.</p>;
  }

  return (
    <figure>
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[30rem]" aria-hidden>
          {rows.map((row, r) => (
            <div key={row.zoneId} className="grid grid-cols-[7rem_1fr] items-center gap-3 py-[3px]">
              <span className="truncate text-xs font-medium text-muted">{row.zone}</span>
              <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                {row.counts.map((v, c) => (
                  <span
                    key={c}
                    className={cn("relative h-7 rounded-[6px] transition-transform", HEAT_STEPS[heatStep(v, max)], active?.r === r && active.c === c && "ring-2 ring-fg")}
                    onMouseEnter={() => setActive({ r, c })}
                    onMouseLeave={() => setActive(null)}
                  >
                    {active?.r === r && active.c === c && (
                      <Tooltip className={cn("bottom-[calc(100%+8px)] whitespace-nowrap", c > days.length / 2 ? "right-0" : "left-0")}>
                        <p className="font-medium">{row.zone}</p>
                        <p className="mt-0.5 text-canvas/80">{days[c].weekday}, {days[c].label}</p>
                        <p className="mt-1">{v} violation{v === 1 ? "" : "s"}</p>
                      </Tooltip>
                    )}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[7rem_1fr] gap-3 pt-1.5">
            <span />
            <div className="grid gap-[3px] text-center text-[11px] text-muted" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((d, i) => (
                <span key={d.key}>{i % 2 === (days.length - 1) % 2 ? d.day : ""}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 flex items-center justify-end gap-2 text-[11px] text-muted">
        None
        {HEAT_STEPS.map((s) => (
          <span key={s} aria-hidden className={cn("size-3 rounded-[3px]", s)} />
        ))}
        {max > 0 ? `${max}+ a day` : "More"}
      </figcaption>
      <div className="sr-only"><table>
        <caption>Violations per zone per day</caption>
        <thead>
          <tr>
            <th scope="col">Zone</th>
            {days.map((d) => <th key={d.key} scope="col">{d.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.zoneId}>
              <th scope="row">{row.zone}</th>
              {row.counts.map((v, i) => <td key={i}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
}

/* ── Segmented bar: one whole, two parts ──────────────────────────────── */

export function SplitBar({ a, b, aLabel, bLabel }: { a: number; b: number; aLabel: string; bLabel: string }) {
  const total = a + b;
  if (!total) return <div className="h-2 rounded-full bg-canvas/15" aria-hidden />;
  return (
    <div className="flex h-2 gap-[2px]" role="img" aria-label={`${aLabel} ${a}, ${bLabel} ${b}`}>
      {a > 0 && <span className="rounded-full bg-canvas" style={{ flexGrow: a }} />}
      {b > 0 && <span className="rounded-full bg-[#e2783f]" style={{ flexGrow: b }} />}
    </div>
  );
}

/* ── Sparkline: daily compliance %, for the dark hero panel ───────────── */

export function ComplianceSparkline({ data }: { data: DayPoint[] }) {
  const pts = data.map((d, i) => {
    const n = d.compliant + d.violation;
    return { i, rate: n ? d.compliant / n : null, d };
  });
  const known = pts.filter((p) => p.rate !== null);
  if (known.length < 2) return null;
  const W = 600;
  const H = 120;
  const x = (i: number) => (i / (data.length - 1)) * W;
  const y = (r: number) => H - 8 - r * (H - 16);
  const line = known.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.rate!).toFixed(1)}`).join(" ");
  const area = `${line} L${x(known[known.length - 1].i).toFixed(1)},${H} L${x(known[0].i).toFixed(1)},${H} Z`;
  const last = known[known.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full overflow-visible" role="img" aria-label={`Daily compliance over ${data.length} days, latest ${Math.round(last.rate! * 100)}%`}>
      <path d={area} className="fill-canvas/10" />
      <path d={line} fill="none" className="stroke-canvas" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
