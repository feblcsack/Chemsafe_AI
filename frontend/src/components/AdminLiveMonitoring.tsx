"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sileo } from "sileo";
import { Camera, CameraOff, Clock, MapPin, Pause, Play, RefreshCw, Send, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { ApiError, apiJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import CameraPPEOverlay from "@/components/CameraPPEOverlay";
import DeviceCameraStream from "@/components/DeviceCameraStream";

interface Worker {
  worker_id: string;
  zone_id: string;
  worker_name: string;
  zone_name: string;
  checked_in_at?: string;
}

interface Zone {
  id: string;
  name: string;
  required_ppe: string[];
}

interface MonitoringStation {
  id: string;
  zone_id: string;
  station_name: string;
  camera_url?: string;
  camera_type?: string;
  camera_device_id?: string;
  camera_device_label?: string;
  status: "active" | "inactive" | "maintenance";
}

type Compliance = "compliant" | "violation" | "resolved";

interface ComplianceStatus {
  worker_id: string;
  compliance_status: Compliance;
  detected_at: string;
}

type AlertType = "info" | "warning" | "danger";

const ALERT_TYPES: { type: AlertType; label: string; tone: string }[] = [
  { type: "info", label: "Notice", tone: "border-info text-info bg-info/10" },
  { type: "warning", label: "Warning", tone: "border-warn text-warn bg-warn/10" },
  { type: "danger", label: "Danger", tone: "border-danger text-danger bg-danger/10" },
];

function Placeholder({ icon: Icon, title, hint }: { icon: typeof Camera; title: string; hint?: string }) {
  return (
    <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-[var(--radius-control)] border border-line bg-canvas p-4 text-center text-sm text-muted">
      <Icon size={22} aria-hidden className="opacity-70" />
      <p className="font-medium text-fg">{title}</p>
      {hint && <p className="max-w-xs text-xs">{hint}</p>}
    </div>
  );
}

export default function AdminLiveMonitoring() {
  const [activeWorkers, setActiveWorkers] = useState<Worker[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [stations, setStations] = useState<MonitoringStation[]>([]);
  const [compliance, setCompliance] = useState<Record<string, ComplianceStatus>>({});
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<AlertType>("warning");
  const [sendingAlert, setSendingAlert] = useState(false);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [togglingMonitoring, setTogglingMonitoring] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const orgIdRef = useRef<string | null>(null);
  const zoneIdsRef = useRef<Set<string>>(new Set());

  const loadMonitoringData = useCallback(async () => {
    try {
      const supabase = createClient();
      // The org doesn't change during a session: resolve it once, not on
      // every realtime reload (it costs an auth round-trip + a profile read).
      if (!orgIdRef.current) orgIdRef.current = (await resolveCurrentUserContext()).orgId;
      const orgId = orgIdRef.current;
      if (!orgId) return;

      const { data: orgZones, error: zoneError } = await supabase
        .from("zones")
        .select("id, name, required_ppe")
        .eq("org_id", orgId);
      if (zoneError) throw zoneError;

      setZones(orgZones || []);
      zoneIdsRef.current = new Set((orgZones || []).map((z) => z.id));
      if (!orgZones?.length) {
        setActiveWorkers([]);
        setStations([]);
        return;
      }
      const zoneIds = orgZones.map((z) => z.id);
      const zoneName = new Map(orgZones.map((z) => [z.id, z.name]));

      // Workers and stations only depend on the zone list: fetch in parallel.
      const [workersRes, stationsRes] = await Promise.all([
        supabase
          .from("worker_zone_map")
          .select("worker_id, zone_id, checked_in_at, profiles!worker_zone_map_worker_id_fkey (name)")
          .in("zone_id", zoneIds)
          .not("worker_id", "is", null)
          .not("checked_in_at", "is", null),
        supabase
          .from("monitoring_stations")
          .select("id, zone_id, station_name, camera_url, camera_type, camera_device_id, camera_device_label, status")
          .in("zone_id", zoneIds),
      ]);
      if (workersRes.error) throw workersRes.error;

      type Row = { worker_id: string; zone_id: string; checked_in_at: string; profiles: { name: string | null } | null };
      const workers: Worker[] = ((workersRes.data || []) as unknown as Row[]).map((w) => ({
        worker_id: w.worker_id,
        zone_id: w.zone_id,
        worker_name: w.profiles?.name || `Worker ${w.worker_id.slice(0, 8)}`,
        zone_name: zoneName.get(w.zone_id) || "Unknown zone",
        checked_in_at: w.checked_in_at,
      }));
      setActiveWorkers(workers);
      if (!stationsRes.error) setStations(stationsRes.data || []);

      // Latest compliance per worker in ONE query (was one query per worker).
      if (workers.length) {
        const { data: events } = await supabase
          .from("ppe_events")
          .select("worker_id, compliance_status, detected_at")
          .in("worker_id", workers.map((w) => w.worker_id))
          .order("detected_at", { ascending: false })
          .limit(workers.length * 10);
        const latest: Record<string, ComplianceStatus> = {};
        for (const e of events || []) if (!latest[e.worker_id]) latest[e.worker_id] = e as ComplianceStatus;
        setCompliance(latest);
      } else {
        setCompliance({});
      }
    } catch (error) {
      console.error("Error loading monitoring data:", error);
      sileo.error({ title: "Monitoring data unavailable", description: "Refresh to try again." });
    }
  }, []);

  const checkMonitoringStatus = useCallback(async () => {
    try {
      const data = await apiJson<{ active_monitors: number }>("/camera/monitoring-status");
      setMonitoringActive(data.active_monitors > 0);
    } catch {
      /* backend unreachable: device cameras still work */
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([loadMonitoringData(), checkMonitoringStatus()]);
      if (!cancelled) setIsLoading(false);
    })();

    const supabase = createClient();
    const topic = "admin-live-monitoring";
    supabase
      .getChannels()
      .filter((ch) => ch.topic === `realtime:${topic}`)
      .forEach((ch) => supabase.removeChannel(ch));

    // Check-ins/outs arrive in bursts (a shift starting): one reload per window.
    let reloadTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleReload = () => {
      if (reloadTimer) return;
      reloadTimer = setTimeout(() => {
        reloadTimer = null;
        void loadMonitoringData();
      }, 1000);
    };
    // Realtime is not org-filtered: ignore other organizations' rows.
    const isOurZone = (zoneId?: string) => !!zoneId && zoneIdsRef.current.has(zoneId);

    const channel = supabase.channel(topic);
    channel
      .on("postgres_changes", { event: "*", schema: "public", table: "worker_zone_map" }, (payload) => {
        const row = (payload.new ?? payload.old) as { zone_id?: string } | null;
        if (!row?.zone_id || isOurZone(row.zone_id)) scheduleReload();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ppe_events" }, (payload) => {
        const e = payload.new as ComplianceStatus & { zone_id?: string };
        if (!isOurZone(e.zone_id)) return;
        setCompliance((prev) => ({
          ...prev,
          [e.worker_id]: { worker_id: e.worker_id, compliance_status: e.compliance_status, detected_at: e.detected_at },
        }));
      })
      .subscribe();

    return () => {
      cancelled = true;
      if (reloadTimer) clearTimeout(reloadTimer);
      supabase.removeChannel(channel);
    };
  }, [loadMonitoringData, checkMonitoringStatus]);

  async function toggleMonitoring() {
    setTogglingMonitoring(true);
    const starting = !monitoringActive;
    try {
      const data = await sileo.promise(
        apiJson<{ count: number }>(
          starting ? "/camera/start-monitoring" : "/camera/stop-monitoring",
          { method: "POST" },
          starting ? "Monitoring could not start." : "Monitoring could not stop."
        ),
        {
          loading: { title: starting ? "Starting camera monitoring…" : "Stopping camera monitoring…" },
          success: (d) =>
            starting
              ? {
                  title: d.count > 0 ? "Camera monitoring on" : "Nothing new to monitor",
                  description:
                    d.count > 0
                      ? `${d.count} IP camera station${d.count === 1 ? "" : "s"} now checking PPE.`
                      : "Active IP camera stations are already running, or none are configured.",
                }
              : { title: "Camera monitoring stopped" },
          error: (e) => ({ title: starting ? "Monitoring not started" : "Monitoring not stopped", description: (e as Error).message }),
        }
      );
      setMonitoringActive(starting ? data.count > 0 || monitoringActive : false);
      if (starting) checkMonitoringStatus();
    } catch {
      /* surfaced by the toast */
    } finally {
      setTogglingMonitoring(false);
    }
  }

  async function sendAlert() {
    const worker = activeWorkers.find((w) => w.worker_id === selectedWorker);
    if (!worker || !alertMessage.trim()) return;

    const body = {
      worker_id: worker.worker_id,
      zone_id: worker.zone_id,
      message: alertMessage.trim(),
      alert_type: alertType,
    };

    setSendingAlert(true);
    try {
      try {
        await apiJson("/alerts", { method: "POST", body: JSON.stringify(body) }, "The alert could not be saved.");
      } catch (e) {
        // Only fall back to a direct insert when the service is unreachable.
        // A refusal (401/403/4xx) must not be bypassed from the browser.
        if (!(e instanceof ApiError) || e.status !== 0) throw e;
        const { data, error } = await createClient().from("worker_alerts").insert(body).select();
        if (error || !data?.length) throw new Error("The alert could not be delivered. Try again.");
      }
      setAlertMessage("");
      sileo.success({ title: `Alert sent to ${worker.worker_name}`, description: "It appears on their dashboard." });
    } catch (error) {
      sileo.error({ title: "Alert not sent", description: (error as Error).message });
    } finally {
      setSendingAlert(false);
    }
  }

  if (isLoading) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading live monitoring</span>
        <div aria-hidden className="skeleton h-16" />
        <div aria-hidden className="grid gap-4 lg:grid-cols-2">
          <div className="skeleton h-64" />
          <div className="skeleton h-64" />
        </div>
      </div>
    );
  }

  // Lookup tables, built once per render instead of a .find() per row.
  const activeIds = new Set(activeWorkers.map((w) => w.worker_id));
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const workersPerZone = new Map<string, number>();
  for (const w of activeWorkers) workersPerZone.set(w.zone_id, (workersPerZone.get(w.zone_id) ?? 0) + 1);
  const activeStationByZone = new Map<string, MonitoringStation>();
  for (const st of stations) if (st.status === "active" && !activeStationByZone.has(st.zone_id)) activeStationByZone.set(st.zone_id, st);

  const statuses = Object.values(compliance).filter((c) => activeIds.has(c.worker_id));
  const violations = statuses.filter((c) => c.compliance_status === "violation").length;
  const compliant = statuses.filter((c) => c.compliance_status === "compliant").length;
  const selected = activeWorkers.find((w) => w.worker_id === selectedWorker);
  const hasIpStations = stations.some((s) => s.camera_url && s.camera_type !== "device");

  return (
    <div className="space-y-6">
      {/* ── Status strip + control ─────────────────────────────────────── */}
      <div className="flex flex-col gap-4 glass rounded-[24px] p-4 lg:flex-row lg:items-center lg:justify-between">
        <dl className="tabular grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:gap-8">
          <div>
            <dt className="text-xs text-muted">Checked in</dt>
            <dd className="text-xl font-semibold">{activeWorkers.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Camera stations</dt>
            <dd className="text-xl font-semibold">{stations.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Compliant</dt>
            <dd className="flex items-center gap-1.5 text-xl font-semibold text-ok">
              <span aria-hidden className="ghs-diamond text-sm" />
              {compliant}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">In violation</dt>
            <dd className={cn("flex items-center gap-1.5 text-xl font-semibold", violations > 0 ? "text-danger" : "text-fg")}>
              <span aria-hidden className="ghs-diamond text-sm" data-hollow={violations > 0 ? undefined : ""} />
              {violations}
            </dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center gap-2">
          {hasIpStations && (
            <Button
              onClick={toggleMonitoring}
              disabled={togglingMonitoring}
              variant={monitoringActive ? "outline" : "default"}
            >
              {monitoringActive ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              {monitoringActive ? "Stop IP cameras" : "Start IP cameras"}
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              loadMonitoringData();
              checkMonitoringStatus();
            }}
          >
            <RefreshCw size={16} aria-hidden /> Refresh
          </Button>
        </div>
      </div>

      {/* ── Workers + alert composer ───────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="workers-heading" className="glass rounded-[24px]">
          <h2 id="workers-heading" className="flex items-center gap-2 border-b border-line px-4 py-3 text-base font-semibold">
            <Users size={18} aria-hidden /> Workers on site
          </h2>
          {activeWorkers.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-medium">No workers checked in</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Workers appear here after scanning a zone&apos;s QR code from their dashboard.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {activeWorkers.map((worker) => {
                const status = compliance[worker.worker_id]?.compliance_status;
                const station = activeStationByZone.get(worker.zone_id);
                const isSelected = selectedWorker === worker.worker_id;
                return (
                  <li key={worker.worker_id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedWorker(isSelected ? null : worker.worker_id)}
                      className={cn(
                        "flex w-full items-center gap-4 px-4 py-3 text-left transition-colors",
                        isSelected ? "bg-hazard/10" : "hover:bg-raised"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{worker.worker_name}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                          <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden />{worker.zone_name}</span>
                          <span className="tabular inline-flex items-center gap-1">
                            <Clock size={12} aria-hidden />
                            {worker.checked_in_at
                              ? new Date(worker.checked_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                              : "Just now"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {station ? <Camera size={12} aria-hidden /> : <CameraOff size={12} aria-hidden />}
                            {station ? "Camera" : "No camera"}
                          </span>
                        </p>
                      </div>
                      <Badge variant={status === "compliant" ? "safe" : status === "violation" ? "danger" : "muted"}>
                        {status === "compliant" ? "Compliant" : status === "violation" ? "Violation" : "No reading"}
                      </Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="alert-heading" className="glass rounded-[24px] p-4">
          <h2 id="alert-heading" className="flex items-center gap-2 text-base font-semibold">
            <Send size={18} aria-hidden /> Send a safety alert
          </h2>
          {!selected ? (
            <p className="mt-3 text-sm text-muted">Select a worker on the left to alert them on their device.</p>
          ) : (
            <form
              className="mt-4 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                sendAlert();
              }}
            >
              <p className="text-sm">
                To <span className="font-semibold">{selected.worker_name}</span>
                <span className="text-muted"> · {selected.zone_name}</span>
              </p>
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Severity</legend>
                <div className="grid grid-cols-3 gap-2">
                  {ALERT_TYPES.map(({ type, label, tone }) => (
                    <label
                      key={type}
                      className={cn(
                        "flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--radius-control)] border text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-hazard",
                        alertType === type ? tone : "border-line-strong text-muted hover:bg-raised"
                      )}
                    >
                      <input
                        type="radio"
                        name="alert-type"
                        value={type}
                        checked={alertType === type}
                        onChange={() => setAlertType(type)}
                        className="sr-only"
                      />
                      {type !== "info" && <span aria-hidden className="ghs-diamond" />}
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Message" htmlFor="alert-message">
                <Textarea
                  id="alert-message"
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="e.g. Put on safety goggles before continuing."
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" disabled={!alertMessage.trim() || sendingAlert} className="flex-1">
                  {sendingAlert ? "Sending…" : "Send alert"}
                </Button>
                <Button variant="outline" onClick={() => setSelectedWorker(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* ── Camera stations ────────────────────────────────────────────── */}
      <section aria-labelledby="stations-heading">
        <h2 id="stations-heading" className="mb-3 flex items-center gap-2 text-base font-semibold">
          <Camera size={18} aria-hidden /> Camera stations
        </h2>
        {stations.length === 0 ? (
          <p className="rounded-[var(--radius-panel)] border border-dashed border-line-strong p-8 text-center text-muted">
            No cameras yet. Add one in <span className="text-fg">Camera setup</span>.
          </p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {stations.map((station) => {
              const zone = zoneById.get(station.zone_id);
              const requiredPPE = zone?.required_ppe || [];
              const workersInZone = workersPerZone.get(station.zone_id) ?? 0;
              const isDevice = station.camera_type === "device";
              const live = station.status === "active" && (isDevice ? !!station.camera_device_id : monitoringActive);

              let view: React.ReactNode;
              if (station.status !== "active") {
                view = <Placeholder icon={CameraOff} title={`Station ${station.status}`} hint="Set it to active in Camera setup." />;
              } else if (isDevice && station.camera_device_id) {
                view = (
                  <DeviceCameraStream
                    stationId={station.id}
                    stationName={station.station_name}
                    deviceId={station.camera_device_id}
                    deviceLabel={station.camera_device_label}
                    requiredPPE={requiredPPE}
                  />
                );
              } else if (station.camera_url) {
                view = monitoringActive ? (
                  <CameraPPEOverlay
                    stationId={station.id}
                    stationName={station.station_name}
                    cameraUrl={station.camera_url}
                    requiredPPE={requiredPPE}
                  />
                ) : (
                  <Placeholder icon={Play} title="IP camera paused" hint="Start IP cameras above to stream and check PPE." />
                );
              } else {
                view = <Placeholder icon={CameraOff} title="No camera configured" />;
              }

              return (
                <article key={station.id} aria-label={station.station_name}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="truncate font-semibold">{station.station_name}</h3>
                    <Badge variant={live ? "safe" : "muted"}>{live ? "Live" : station.status === "active" ? "Paused" : station.status}</Badge>
                  </div>
                  {view}
                  <p className="mt-2 text-xs text-muted">
                    {zone?.name ?? "Unknown zone"}
                    {` · ${workersInZone} worker${workersInZone === 1 ? "" : "s"} in zone`}
                    {requiredPPE.length > 0 && ` · requires ${requiredPPE.join(", ")}`}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
