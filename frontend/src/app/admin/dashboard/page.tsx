"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sileo } from "sileo";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { apiJson } from "@/lib/api";
import { useHash } from "@/lib/useSession";
import { dailySeries, violationHeat, windowStart, type PpeEventRow } from "@/lib/dashboardStats";
import { adminSectionFromHash, type AdminSection } from "@/components/shell/WorkspaceShell";
import AdminOverview, { type Analytics, type WorkerInZone, type Zone } from "@/components/admin/AdminOverview";
import AdminGHSScanner from "@/components/AdminGHSScanner";
import AdminLiveMonitoring from "@/components/AdminLiveMonitoring";
import MonitoringStationSetup from "@/components/MonitoringStationSetup";
import ZoneQRDisplay from "@/components/ZoneQRDisplay";
import ErrorBoundary from "@/components/ErrorBoundary";

interface WorkerZoneRow {
  worker_id: string;
  zone_id: string;
  profiles: { name: string | null } | null;
}

/** Coalesce bursts of realtime events: at most one reload per this window. */
const RELOAD_THROTTLE_MS = 2000;
/** Chart window. */
const DAYS = 14;
const EVENT_CAP = 5000;
/** One violation toast per worker per minute, however many frames report it. */
const TOAST_COOLDOWN_MS = 60_000;

const SECTION_COPY: Record<Exclude<AdminSection, "overview">, { title: string; description: string }> = {
  monitoring: { title: "Live monitoring", description: "Who is checked in, what the cameras see, and who needs an alert." },
  scanner: { title: "Assess hazards", description: "Scan the chemical labels in an area to set up a zone with the right PPE." },
  qrcodes: { title: "QR codes", description: "Print or display a zone's code at its entrance. Workers scan it to check in." },
  setup: { title: "Camera setup", description: "Register the cameras that watch each zone for PPE compliance." },
};

export default function AdminDashboard() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [activeWorkers, setActiveWorkers] = useState<WorkerInZone[]>([]);
  const [events, setEvents] = useState<PpeEventRow[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Sections are addressed by #hash, driven from the sidebar (deep-linkable,
  // and Back returns to the previous section).
  const section = adminSectionFromHash(useHash());
  const orgIdRef = useRef<string | null>(null);
  const zoneIdsRef = useRef<Set<string>>(new Set());
  const zoneNamesRef = useRef<Map<string, string>>(new Map());
  const workerNamesRef = useRef<Map<string, string>>(new Map());

  const loadDashboardData = useCallback(async () => {
    const supabase = createClient();
    if (!orgIdRef.current) {
      const ctx = await resolveCurrentUserContext();
      orgIdRef.current = ctx.orgId;
      setName(ctx.profile?.name || ctx.user?.email?.split("@")[0] || null);
    }
    const orgId = orgIdRef.current;
    if (!orgId) {
      setLoaded(true);
      return;
    }

    // Analytics does not depend on the zone list: start it in parallel.
    const analyticsPromise = apiJson<Analytics>(`/admin/analytics/org/${orgId}`).catch(() => null);

    const { data: zoneData } = await supabase
      .from("zones")
      .select("id, name, hazard_types, required_ppe")
      .eq("org_id", orgId);
    const zoneList: Zone[] = zoneData || [];
    setZones(zoneList);
    zoneIdsRef.current = new Set(zoneList.map((z) => z.id));
    zoneNamesRef.current = new Map(zoneList.map((z) => [z.id, z.name]));

    if (zoneList.length > 0) {
      const ids = zoneList.map((z) => z.id);
      const [{ data: workerMapData }, { data: eventData }] = await Promise.all([
        supabase
          .from("worker_zone_map")
          .select("worker_id, zone_id, profiles!worker_zone_map_worker_id_fkey (name)")
          .in("zone_id", ids),
        supabase
          .from("ppe_events")
          .select("zone_id, compliance_status, detected_at")
          .in("zone_id", ids)
          .gte("detected_at", windowStart(DAYS))
          .order("detected_at", { ascending: false })
          .limit(EVENT_CAP),
      ]);
      const workers = ((workerMapData || []) as unknown as WorkerZoneRow[]).map((w) => ({
        worker_id: w.worker_id,
        zone_id: w.zone_id,
        worker_name: w.profiles?.name || `Worker ${w.worker_id.slice(0, 8)}`,
      }));
      workerNamesRef.current = new Map(workers.map((w) => [w.worker_id, w.worker_name]));
      setActiveWorkers(workers);
      setEvents((eventData || []) as PpeEventRow[]);
    } else {
      setActiveWorkers([]);
      setEvents([]);
    }

    setAnalytics(await analyticsPromise);
    setLoaded(true);
  }, []);

  // Only the overview shows this data; other sections skip realtime reloads
  // and catch up once when the overview is opened again.
  const sectionRef = useRef(section);
  const staleRef = useRef(false);
  useEffect(() => {
    sectionRef.current = section;
    if (section === "overview" && staleRef.current) {
      staleRef.current = false;
      void loadDashboardData();
    }
  }, [section, loadDashboardData]);

  useEffect(() => {
    loadDashboardData();

    // Throttle, not debounce: with a camera logging steadily, a debounce
    // that restarts on every event could postpone the reload indefinitely.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleReload = () => {
      if (sectionRef.current !== "overview") {
        staleRef.current = true;
        return;
      }
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        void loadDashboardData();
      }, RELOAD_THROTTLE_MS);
    };
    // Realtime is not org-filtered: only react to this org's zones.
    const isOurZone = (zoneId?: string) => !!zoneId && zoneIdsRef.current.has(zoneId);
    const lastToast = new Map<string, number>();

    const supabase = createClient();
    const channel = supabase
      .channel("admin-dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "worker_zone_map" }, (payload) => {
        const row = (payload.new ?? payload.old) as { zone_id?: string } | null;
        // DELETE payloads may carry only the primary key: reload to be safe.
        if (!row?.zone_id || isOurZone(row.zone_id)) scheduleReload();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ppe_events" }, (payload) => {
        const e = payload.new as { worker_id?: string; zone_id?: string; compliance_status?: string };
        if (!isOurZone(e.zone_id)) return;
        scheduleReload();
        if (e.compliance_status !== "violation" || !e.zone_id) return;
        const key = e.worker_id ?? e.zone_id;
        const now = Date.now();
        if (now - (lastToast.get(key) ?? 0) < TOAST_COOLDOWN_MS) return;
        lastToast.set(key, now);
        const who = (e.worker_id && workerNamesRef.current.get(e.worker_id)) || "A worker";
        const zone = zoneNamesRef.current.get(e.zone_id) ?? "a zone";
        sileo.warning({
          title: `PPE violation · ${who}`,
          description: `Required PPE not detected in ${zone}.`,
          duration: 8000,
          button: { title: "Open live view", onClick: () => { window.location.hash = "monitoring"; } },
        });
      })
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [loadDashboardData]);

  function refresh() {
    sileo.promise(loadDashboardData(), {
      loading: { title: "Refreshing overview" },
      success: { title: "Overview is up to date" },
      error: { title: "Couldn't refresh", description: "Check your connection and try again." },
    });
  }

  // Chart aggregation walks up to EVENT_CAP rows: only redo it when the data changes.
  const trend = useMemo(() => dailySeries(events, DAYS), [events]);
  const heat = useMemo(() => violationHeat(events, zones, DAYS), [events, zones]);

  const copy = section === "overview" ? null : SECTION_COPY[section];

  return (
    <main className="px-3 pb-10 pt-3 sm:px-4 md:px-2 md:pt-2">
      {copy && (
        <header className="mb-5 px-1 pt-2">
          <h1 className="text-3xl font-semibold sm:text-[2.1rem]">{copy.title}</h1>
          <p className="mt-1 max-w-2xl text-muted">{copy.description}</p>
        </header>
      )}

      {section === "overview" && (
        <AdminOverview
          name={name}
          loaded={loaded}
          zones={zones}
          activeWorkers={activeWorkers}
          analytics={analytics}
          trend={trend}
          heat={heat}
          eventsCapped={events.length >= EVENT_CAP}
          days={DAYS}
          onRefresh={refresh}
        />
      )}

      {section === "scanner" && (
        <div className="glass rounded-[24px] p-4 sm:p-6">
          <ErrorBoundary>
            <AdminGHSScanner />
          </ErrorBoundary>
        </div>
      )}

      {section === "qrcodes" && (
        <ErrorBoundary>
          {zones.length === 0 ? (
            <p className="glass rounded-[24px] p-10 text-center text-muted">
              No zones yet. Create one from <a href="#scanner" className="font-medium text-fg underline">Assess hazards</a> or{" "}
              <a href="/admin/zones/new" className="font-medium text-fg underline">New zone</a>.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {zones.map((zone) => (
                <ZoneQRDisplay
                  key={zone.id}
                  zoneId={zone.id}
                  zoneName={zone.name}
                  requiredPpe={zone.required_ppe}
                  hazardTypes={zone.hazard_types}
                />
              ))}
            </div>
          )}
        </ErrorBoundary>
      )}

      {section === "setup" && (
        <div className="glass rounded-[24px] p-4 sm:p-6">
          <ErrorBoundary>
            <MonitoringStationSetup />
          </ErrorBoundary>
        </div>
      )}

      {section === "monitoring" && (
        <ErrorBoundary>
          <AdminLiveMonitoring />
        </ErrorBoundary>
      )}
    </main>
  );
}
