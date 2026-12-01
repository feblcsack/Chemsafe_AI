/**
 * Pure aggregation for the supervisor overview charts. Input is raw
 * ppe_events rows (as RLS returns them to the signed-in admin); nothing is
 * estimated or filled in: a day with no events is a zero.
 */

export type PpeEventRow = {
  zone_id: string | null;
  compliance_status: "compliant" | "violation" | "resolved" | null;
  detected_at: string;
};

export type DayPoint = { key: string; label: string; weekday: string; day: number; compliant: number; violation: number };
export type HeatRow = { zoneId: string; zone: string; counts: number[]; total: number };

/** Local-calendar day key (YYYY-MM-DD) for a timestamp. */
export function dayKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** The last `days` calendar days, oldest first, ending today. */
export function lastDays(days: number, now = new Date()) {
  const out: { key: string; label: string; weekday: string; day: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({
      key: dayKey(d),
      label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      weekday: d.toLocaleDateString(undefined, { weekday: "short" }),
      day: d.getDate(),
    });
  }
  return out;
}

/** Start of the window, for the `.gte("detected_at", …)` filter. */
export function windowStart(days: number, now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1)).toISOString();
}

/** Daily PPE checks, split compliant / violation. "resolved" rows are not counted. */
export function dailySeries(events: PpeEventRow[], days: number): DayPoint[] {
  const buckets = lastDays(days).map((d) => ({ ...d, compliant: 0, violation: 0 }));
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const e of events) {
    const i = index.get(dayKey(new Date(e.detected_at)));
    if (i === undefined) continue;
    if (e.compliance_status === "compliant") buckets[i].compliant++;
    else if (e.compliance_status === "violation") buckets[i].violation++;
  }
  return buckets;
}

/** Violations per zone per day; zones ordered by total, busiest first. */
export function violationHeat(
  events: PpeEventRow[],
  zones: { id: string; name: string }[],
  days: number,
  maxRows = 6
): HeatRow[] {
  const dayIndex = new Map(lastDays(days).map((d, i) => [d.key, i]));
  const rows = new Map(zones.map((z) => [z.id, { zoneId: z.id, zone: z.name, counts: Array(days).fill(0) as number[], total: 0 }]));
  for (const e of events) {
    if (e.compliance_status !== "violation" || !e.zone_id) continue;
    const row = rows.get(e.zone_id);
    const i = dayIndex.get(dayKey(new Date(e.detected_at)));
    if (!row || i === undefined) continue;
    row.counts[i]++;
    row.total++;
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || a.zone.localeCompare(b.zone)).slice(0, maxRows);
}

/** Round an axis maximum up to a clean number (1, 2, 5 × 10^n). */
export function niceMax(value: number) {
  if (value <= 4) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * exp >= value) return step * exp;
  }
  return 10 * exp;
}
