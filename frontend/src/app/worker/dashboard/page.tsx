"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
// Type only: the library itself (~370 kB) loads when the scanner opens.
import type { Html5Qrcode } from "html5-qrcode";
import { sileo } from "sileo";
import {
  AlertOctagon,
  AlertTriangle,
  BookMarked,
  Camera,
  CheckCircle2,
  Info,
  LogOut,
  QrCode,
  ScanLine,
  ShieldCheck,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hazmonService } from "@/lib/hazmonService";
import { hazmonArt } from "@/lib/hazmonArt";
import { HAZMON_DATABASE, type HazmonCard } from "@/types/hazmon";
import { apiJson } from "@/lib/api";
import { GHS_CLASSES } from "@/lib/ghs";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Zone {
  id: string;
  name: string;
  hazard_types: string[];
  required_ppe: string[];
  additional_requirements?: string;
}

type AlertType = "warning" | "danger" | "info";

interface WorkerAlert {
  id: string;
  message: string;
  type: AlertType;
  timestamp: string;
}

const ALERT_STYLE: Record<AlertType, { label: string; icon: typeof Info; tone: string }> = {
  danger: { label: "Danger", icon: AlertOctagon, tone: "border-transparent bg-hazard text-on-hazard [&_.alert-body]:text-on-hazard [&_.alert-meta]:text-on-hazard/80" },
  warning: { label: "Warning", icon: AlertTriangle, tone: "border-hazard/40 bg-hazard/10 text-hazard" },
  info: { label: "Notice", icon: Info, tone: "border-line bg-surface/80 text-muted" },
};

/** Alerts from the last 12 hours stay on screen across reloads. */
const ALERT_WINDOW_MS = 12 * 60 * 60 * 1000;

const hazardTitle = (cls: string) =>
  GHS_CLASSES.find((g) => `GHS_Symbol_${g.classSuffix}` === cls)?.title ?? cls.replace("GHS_Symbol_", "");

interface AlertRow {
  id: string;
  message: string;
  alert_type: string | null;
  created_at: string;
}

const toAlert = (row: AlertRow): WorkerAlert => ({
  id: row.id,
  message: row.message,
  type: (row.alert_type as AlertType) ?? "warning",
  timestamp: row.created_at,
});

export default function WorkerDashboard() {
  const [zone, setZone] = useState<Zone | null>(null);
  const [workerId, setWorkerId] = useState<string | null>(null);
  const [workerName, setWorkerName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [alerts, setAlerts] = useState<WorkerAlert[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [logged, setLogged] = useState<HazmonCard[] | null>(null);
  const qrContainerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<Html5Qrcode | null>(null);
  const qrStoppingRef = useRef(false);
  // The signed-in worker, verified once on load (getUser() is a network
  // round-trip; it used to run again on every check-in and check-out).
  const workerIdRef = useRef<string | null>(null);

  // ── Initial load ──────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadWorkerData() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setWorkerId(user.id);
      workerIdRef.current = user.id;

      // Independent reads, in parallel.
      const [{ data: profile }, { data: assignment }, { data: recent }] = await Promise.all([
        supabase.from("profiles").select("name").eq("id", user.id).single(),
        supabase.from("worker_zone_map").select("zone_id").eq("worker_id", user.id).maybeSingle(),
        supabase
          .from("worker_alerts")
          .select("id, message, alert_type, created_at")
          .eq("worker_id", user.id)
          .is("acknowledged_at", null)
          .gte("created_at", new Date(Date.now() - ALERT_WINDOW_MS).toISOString())
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      setWorkerName(profile?.name || "there");
      hazmonService
        .getUserHazdex(user.id)
        .then(setLogged)
        .catch(() => setLogged([]));
      setAlerts((recent || []).map(toAlert));

      if (assignment?.zone_id) {
        try {
          setZone(await apiJson<Zone>(`/zones/${assignment.zone_id}`));
        } catch {
          /* zone removed or service unreachable: show check-in instead */
        }
      }
      setLoading(false);
    }
    loadWorkerData();
  }, []);

  // ── Realtime alerts for this worker ───────────────────────────────────────
  useEffect(() => {
    if (!workerId) return;
    const supabase = createClient();
    const topic = `worker-alerts-${workerId}`;

    // Remove a stale channel with the same topic (Fast Refresh / remount),
    // otherwise adding callbacks after subscribe() throws.
    supabase
      .getChannels()
      .filter((ch) => ch.topic === `realtime:${topic}`)
      .forEach((ch) => supabase.removeChannel(ch));

    const channel = supabase.channel(topic);
    channel.on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "worker_alerts", filter: `worker_id=eq.${workerId}` },
      (payload) => {
        const alert = toAlert(payload.new as AlertRow);
        setAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id).slice(0, 4)]);
        // The persistent alert list above is the record; the toast just
        // draws attention when the page is already open.
        const notify = alert.type === "danger" ? sileo.error : alert.type === "info" ? sileo.info : sileo.warning;
        notify({
          title: `Supervisor ${ALERT_STYLE[alert.type].label.toLowerCase()}`,
          description: alert.message,
          duration: 10000,
          button: {
            title: "Got it",
            onClick: () => {
              setAlerts((prev) => prev.filter((a) => a.id !== alert.id));
              void supabase.from("worker_alerts").update({ acknowledged_at: new Date().toISOString() }).eq("id", alert.id);
            },
          },
        });
      }
    );
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [workerId]);

  // ── Zone check-in / out ───────────────────────────────────────────────────
  const joinZoneById = useCallback(async (zoneId: string) => {
    setCheckingIn(true);
    const work = async () => {
      const supabase = createClient();
      let userId = workerIdRef.current;
      if (!userId) {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Your session has expired. Sign in again.");
        userId = workerIdRef.current = user.id;
      }

      // Zone details don't depend on the check-in write: fetch in parallel.
      const zonePromise = apiJson<Zone>(`/zones/${zoneId}`, {}, "Zone details could not be loaded.");
      zonePromise.catch(() => {}); // handled below; avoid an unhandled rejection meanwhile

      // Clean slate: one active check-in per worker. The awaited delete has
      // committed before the insert starts, so no pause is needed in between.
      await supabase.from("worker_zone_map").delete().eq("worker_id", userId);
      const { error: insertError } = await supabase
        .from("worker_zone_map")
        .insert({ worker_id: userId, zone_id: zoneId, checked_in_at: new Date().toISOString() })
        .select()
        .single();
      if (insertError) throw new Error("That QR code isn't a valid zone, or check-in was refused.");

      return zonePromise;
    };
    try {
      const zoneData = await sileo.promise(work(), {
        loading: { title: "Checking you in" },
        success: (z) => ({
          title: `Checked in to ${z.name}`,
          description: z.required_ppe.length ? `Wear: ${z.required_ppe.join(", ")}.` : "No PPE is set for this zone.",
        }),
        error: (err) => ({
          title: "Check-in failed",
          description: err instanceof Error ? err.message : "Try scanning the code again.",
        }),
      });
      setZone(zoneData);
      setAcknowledged(false);
    } catch (error) {
      console.error("Check-in failed:", error);
    } finally {
      setCheckingIn(false);
    }
  }, []);

  async function checkOut() {
    const supabase = createClient();
    let userId = workerIdRef.current;
    if (!userId) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      userId = user.id;
    }
    const { error } = await supabase.from("worker_zone_map").delete().eq("worker_id", userId);
    if (error) {
      sileo.error({ title: "Check-out failed", description: "Try again in a moment." });
      return;
    }
    const left = zone;
    setZone(null);
    setAcknowledged(false);
    sileo.info({
      title: left ? `Checked out of ${left.name}` : "Checked out",
      duration: 6000,
      button: left ? { title: "Undo", onClick: () => void joinZoneById(left.id) } : undefined,
    });
  }

  async function acknowledgeRequirements() {
    setAcknowledged(true);
    const { error } = await createClient().from("worker_acknowledgments").insert({
      worker_id: workerId,
      zone_id: zone?.id,
      acknowledged_at: new Date().toISOString(),
      requirements_version: zone?.required_ppe.join(",") || "",
    });
    if (error) {
      console.error("Acknowledgement not recorded:", error);
      sileo.warning({ title: "Cleared on this device only", description: "Your confirmation couldn't be saved. Tell your supervisor." });
    } else {
      sileo.success({ title: "Cleared for work", description: "Stay safe. Check out when you leave the zone." });
    }
  }

  async function dismissAlert(alertId: string) {
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    // Best effort: mark as read so it doesn't return on reload. If RLS
    // doesn't allow worker updates, the dismissal stays local.
    await createClient().from("worker_alerts").update({ acknowledged_at: new Date().toISOString() }).eq("id", alertId);
  }

  // ── QR scanner ────────────────────────────────────────────────────────────
  async function stopScanner() {
    const scanner = qrRef.current;
    if (!scanner || qrStoppingRef.current) return;
    qrStoppingRef.current = true;
    try {
      await scanner.stop();
    } catch {
      /* already stopped */
    } finally {
      try {
        await scanner.clear();
      } catch {
        /* nothing to clear */
      }
      qrRef.current = null;
      qrStoppingRef.current = false;
    }
  }

  useEffect(() => {
    if (!scanning || !qrContainerRef.current || qrRef.current) return;
    const containerId = qrContainerRef.current.id;
    let cancelled = false;

    import("html5-qrcode")
      .then(({ Html5Qrcode }) => {
        if (cancelled || qrRef.current) return;
        const scanner = new Html5Qrcode(containerId);
        qrRef.current = scanner;
        return scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 250 },
          async (decodedText) => {
            if (cancelled) return;
            await stopScanner();
            setScanning(false);
            await joinZoneById(decodedText);
          },
          () => {}
        );
      })
      .catch(() => {
        if (cancelled) return;
        qrRef.current = null;
        setScanning(false);
        sileo.error({
          title: "Camera unavailable",
          description: "Allow camera access in your browser settings to scan the zone code.",
        });
      });

    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [scanning, joinZoneById]);

  useEffect(() => () => void stopScanner(), []);

  // ── Render ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div role="status" className="px-3 pb-10 pt-3 sm:px-4 md:px-2 md:pt-2">
        <span className="sr-only">Loading your dashboard</span>
        <div aria-hidden className="skeleton mt-4 h-10 w-72" />
        <div aria-hidden className="mt-6 grid gap-4 lg:grid-cols-12">
          <div className="skeleton h-80 rounded-[24px] lg:col-span-7" />
          <div className="skeleton h-80 rounded-[24px] lg:col-span-5" />
        </div>
      </div>
    );
  }

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const loggedIds = new Set((logged ?? []).map((c) => c.id));
  const dex = Object.values(HAZMON_DATABASE).sort((x, y) => x.dexNumber - y.dexNumber);

  return (
    <main className="px-3 pb-10 pt-3 sm:px-4 md:px-2 md:pt-2">
      <div className="px-1 pb-2 pt-2">
        <p className="text-sm text-muted">{today}</p>
        <h1 className="mt-1 text-3xl font-semibold leading-tight sm:text-[2.1rem]">
          <span className="text-muted/70">Hi, {workerName?.split(" ")[0]}.</span>
          <br />
          {zone ? `You're in ${zone.name}.` : "Where are you working today?"}
        </h1>
      </div>

      {/* Supervisor alerts: persistent, highest on the page. */}
      {alerts.length > 0 && (
        <section aria-labelledby="alerts-heading" className="mt-4">
          <h2 id="alerts-heading" className="sr-only">Alerts from your supervisor</h2>
          <ul className="space-y-2" aria-live="polite">
            {alerts.map((alert) => {
              const style = ALERT_STYLE[alert.type] ?? ALERT_STYLE.warning;
              const Icon = style.icon;
              return (
                <li key={alert.id} className={cn("flex items-start gap-3 rounded-[20px] border p-4 shadow-[var(--shadow-card)]", style.tone)}>
                  <Icon size={20} className="mt-0.5 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide">{style.label} · from your supervisor</p>
                    <p className="alert-body mt-0.5 font-medium text-fg">{alert.message}</p>
                    <p className="alert-meta tabular mt-1 text-xs text-muted">
                      {new Date(alert.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissAlert(alert.id)}
                    aria-label="Dismiss alert"
                    className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full opacity-80 hover:bg-fg/10 hover:opacity-100"
                  >
                    <X size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* ── Not checked in ─────────────────────────────────────── */}
          {!zone && (
            <section className="glass rounded-[24px] p-5 sm:p-6" aria-labelledby="checkin-heading">
              <h2 id="checkin-heading" className="flex items-center gap-2.5 text-lg font-semibold">
                <span className="flex size-9 items-center justify-center rounded-full bg-surface shadow-[var(--shadow-card)]">
                  <QrCode size={17} aria-hidden />
                </span>
                Check into a work zone
              </h2>
              <p className="mt-2 text-muted">Scan the QR code posted at the zone entrance. You&apos;ll see the PPE it requires.</p>

              <div
                id="qr-reader"
                ref={qrContainerRef}
                className={scanning ? "mt-5 w-full overflow-hidden rounded-[20px] bg-fg" : "hidden"}
              />

              {checkingIn ? (
                <p role="status" className="mt-5 flex items-center gap-2 text-sm text-muted">
                  <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-hazard border-t-transparent" />
                  Checking in…
                </p>
              ) : scanning ? (
                <Button onClick={() => setScanning(false)} variant="outline" className="mt-5 w-full">
                  Cancel
                </Button>
              ) : (
                <Button onClick={() => setScanning(true)} size="lg" className="mt-5 w-full">
                  <QrCode size={18} aria-hidden /> Scan zone QR code
                </Button>
              )}
            </section>
          )}

          {/* ── Checked in ─────────────────────────────────────────── */}
          {zone && (
            <section className="glass rounded-[24px] p-5 sm:p-6" aria-labelledby="ppe-heading">
              <div className="flex items-start justify-between gap-4">
                <h2 id="ppe-heading" className="text-lg font-semibold">Required PPE</h2>
                <Button onClick={checkOut} variant="outline" size="sm">
                  <LogOut size={15} aria-hidden /> Check out
                </Button>
              </div>
              {zone.required_ppe.length > 0 ? (
                <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {zone.required_ppe.map((ppe) => (
                    <li key={ppe} className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-surface px-4 text-sm font-medium capitalize shadow-[var(--shadow-card)]">
                      <span aria-hidden className="ghs-diamond text-hazard" />
                      {ppe.replace(/[_-]/g, " ")}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">No PPE specified for this zone.</p>
              )}

              {zone.additional_requirements && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold">Also required</h3>
                  <p className="mt-1 text-sm text-muted">{zone.additional_requirements}</p>
                </div>
              )}

              {zone.hazard_types.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold">Hazards in this zone</h3>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {Array.from(new Set(zone.hazard_types)).map((h) => (
                      <li key={h} className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-sm text-danger">
                        <span aria-hidden className="ghs-diamond" />
                        {hazardTitle(h)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!acknowledged ? (
                <div className="mt-6 border-t border-line pt-5">
                  <p className="text-sm text-muted">
                    Confirm you are wearing the PPE above, have read the requirements, and will follow this zone&apos;s
                    safety rules.
                  </p>
                  <Button onClick={acknowledgeRequirements} className="mt-4 w-full" size="lg" variant="accent">
                    <CheckCircle2 size={18} aria-hidden /> I&apos;m equipped, start work
                  </Button>
                </div>
              ) : (
                <p className="mt-6 flex items-center gap-2 border-t border-line pt-5 font-medium text-ok">
                  <CheckCircle2 size={18} aria-hidden /> Cleared for work. Check out when you leave the zone.
                </p>
              )}
            </section>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          {/* Shift status: the dark hero panel */}
          <section aria-label="Shift status" className="relative isolate overflow-hidden rounded-[24px] bg-fg p-6 text-canvas shadow-[var(--shadow-float)]">
            <div aria-hidden className="absolute -right-20 -top-20 -z-10 size-64 rounded-full bg-hazard/45 blur-3xl" />
            <p className="text-sm text-canvas/70">Shift status</p>
            <p className="mt-2 flex items-center gap-2.5 text-2xl font-semibold">
              {zone ? (
                acknowledged ? (
                  <><ShieldCheck size={24} aria-hidden /> Cleared for work</>
                ) : (
                  <><AlertTriangle size={24} aria-hidden className="text-[#e2783f]" /> Confirm your PPE</>
                )
              ) : (
                <><QrCode size={24} aria-hidden /> Not checked in</>
              )}
            </p>
            <p className="mt-2 flex items-start gap-2 text-sm text-canvas/75">
              <Camera size={16} className="mt-0.5 shrink-0" aria-hidden />
              {zone
                ? "Cameras in this zone check PPE automatically. Your supervisor is alerted to violations."
                : "Scan the zone's QR code to see its PPE and start your shift."}
            </p>
          </section>

          {/* Field log progress: one cell per hazard class */}
          <section className="glass rounded-[24px] p-5" aria-labelledby="log-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 id="log-heading" className="flex items-center gap-2.5 text-[15px] font-semibold">
                <span className="flex size-8 items-center justify-center rounded-full bg-surface shadow-[var(--shadow-card)]">
                  <BookMarked size={15} aria-hidden />
                </span>
                Field log
              </h2>
              <Link href="/worker/hazdex" className="inline-flex h-8 items-center rounded-full border border-line bg-surface/70 px-3 text-xs font-medium text-muted hover:text-fg">
                View all
              </Link>
            </div>
            <p className="mt-4 text-4xl font-semibold tracking-tight">
              {logged === null ? <span className="skeleton inline-block h-9 w-20 align-middle" /> : loggedIds.size}
              <span className="text-xl text-muted"> / {dex.length}</span>
            </p>
            <p className="text-xs text-muted">hazard classes you can recognise</p>
            <ul className="mt-4 grid grid-cols-9 gap-1.5" aria-label="Hazard classes logged">
              {dex.map((h) => {
                const has = loggedIds.has(h.id);
                const art = hazmonArt(h.id, h.artworkPath);
                return (
                  <li
                    key={h.id}
                    title={`${h.name}${has ? "" : " (not yet logged)"}`}
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-lg",
                      has ? "ring-2 ring-hazard" : "bg-raised"
                    )}
                  >
                    {has && art ? (
                      <Image src={art} alt="" fill sizes="48px" className="object-cover" />
                    ) : has ? (
                      <span className="block h-full w-full bg-hazard" />
                    ) : null}
                    <span className="sr-only">{h.name}: {has ? "logged" : "not yet logged"}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <nav aria-label="Worker tools" className="grid grid-cols-2 gap-3">
            <Link href="/worker/scan" className="glass group flex flex-col gap-6 rounded-[24px] p-5 transition-transform hover:-translate-y-0.5">
              <span className="flex size-10 items-center justify-center rounded-full bg-hazard text-on-hazard">
                <ScanLine size={18} aria-hidden />
              </span>
              <span className="font-medium">Scan a label</span>
            </Link>
            <Link href="/worker/hazdex" className="glass group flex flex-col gap-6 rounded-[24px] p-5 transition-transform hover:-translate-y-0.5">
              <span className="flex size-10 items-center justify-center rounded-full bg-fg text-canvas">
                <BookMarked size={18} aria-hidden />
              </span>
              <span className="font-medium">Field log</span>
            </Link>
          </nav>
        </div>
      </div>
    </main>
  );
}
