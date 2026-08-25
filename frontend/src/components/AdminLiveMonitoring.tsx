"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users, Camera, AlertTriangle, Send,
  CheckCircle2, Clock, MapPin, Eye, EyeOff, Shield, Play, Pause, RefreshCw
} from "lucide-react";

import CameraPPEOverlay from "@/components/CameraPPEOverlay";
import DeviceCameraStream from "@/components/DeviceCameraStream";

// Loading Skeleton Component
function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 bg-white/5 rounded w-1/3" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-24 bg-white/5 rounded" />
        ))}
      </div>
      <div className="h-64 bg-white/5 rounded" />
    </div>
  );
}

interface Worker {
  worker_id: string;
  zone_id: string;
  worker_name?: string;
  zone_name?: string;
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

interface ComplianceStatus {
  worker_id: string;
  compliance_status: "compliant" | "violation" | "resolved";
  detected_ppe: any[];
  detected_at: string;
}

export default function AdminLiveMonitoring() {
  const [activeWorkers, setActiveWorkers] = useState<Worker[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [monitoringStations, setMonitoringStations] = useState<MonitoringStation[]>([]);
  const [complianceData, setComplianceData] = useState<Record<string, ComplianceStatus>>({});
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"warning" | "danger" | "info">("warning");
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertSent, setAlertSent] = useState(false);
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [startingMonitoring, setStartingMonitoring] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function init() {
      await Promise.all([loadMonitoringData(), checkMonitoringStatus()]);
      setIsLoading(false);
    }
    init();

    const supabase = createClient();
    const topic = 'admin-live-monitoring';

    // Guard: Remove stale channel with same topic
    const staleChannels = supabase.getChannels().filter((ch) => ch.topic === `realtime:${topic}`);
    staleChannels.forEach((ch) => {
      console.log('Removing stale channel:', ch.topic);
      supabase.removeChannel(ch);
    });

    console.log('Setting up admin real-time subscriptions');

    // Create fresh channel
    const realtimeChannel = supabase.channel(topic);

    // Add event listeners BEFORE subscribe
    realtimeChannel
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'worker_zone_map' },
        () => {
          console.log('Worker movement detected');
          loadMonitoringData();
        }
      )
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'ppe_events' },
        (payload) => {
          console.log('PPE event detected');
          const event = payload.new as any;
          setComplianceData(prev => ({
            ...prev,
            [event.worker_id]: {
              worker_id: event.worker_id,
              compliance_status: event.compliance_status,
              detected_ppe: event.detected_ppe,
              detected_at: event.detected_at
            }
          }));
        }
      )
      .subscribe((status) => {
        console.log('Admin monitoring subscription status:', status);
      });

    return () => {
      console.log('Cleaning up admin monitoring subscription');
      supabase.removeChannel(realtimeChannel);
    };
  }, []);

  async function loadMonitoringData() {
    try {
      const supabase = createClient();
      const context = await resolveCurrentUserContext();

      console.log('Loading monitoring data for context:', context);

      if (!context.orgId) {
        console.warn("No organization ID found");
        return;
      }

      // First, get all zones (for debugging - will filter by org later in production)
      const { data: allZones } = await supabase
        .from("zones")
        .select("id, name, org_id");

      console.log("ALL zones in database:", allZones);
      console.log("Current admin org_id:", context.orgId);

      // Get zones for this org WITH required_ppe field
      const { data: orgZones, error: zoneError } = await supabase
        .from("zones")
        .select("id, name, required_ppe")
        .eq("org_id", context.orgId);

      if (zoneError) {
        console.error("Error loading zones:", zoneError);
        return;
      }

      console.log("Organization zones for this admin:", orgZones);

      if (!orgZones || orgZones.length === 0) {
        console.warn("No zones found for this organization. Admin org_id:", context.orgId);
        console.warn("Create a zone in 'Assess Hazards' tab first!");
        setActiveWorkers([]);
        setZones([]);
        return;
      }

      // Store zones with required PPE data
      setZones(orgZones);

      const zoneIds = orgZones.map(z => z.id);
      console.log("Looking for workers in these zone IDs:", zoneIds);

      // Load ALL worker check-ins first (for debugging)
      const { data: allWorkers } = await supabase
        .from("worker_zone_map")
        .select(`
          worker_id,
          zone_id,
          checked_in_at,
          profiles!worker_zone_map_worker_id_fkey (name),
          zones!worker_zone_map_zone_id_fkey (name, org_id)
        `);

      console.log("ALL workers in database:", allWorkers);

      // Load active workers with zone info (filtered by org zones)
      const { data: workers, error: workersError } = await supabase
        .from("worker_zone_map")
        .select(`
          worker_id,
          zone_id,
          checked_in_at,
          profiles!worker_zone_map_worker_id_fkey (name),
          zones!worker_zone_map_zone_id_fkey (name)
        `)
        .in("zone_id", zoneIds)
        .not("worker_id", "is", null)
        .not("checked_in_at", "is", null);

      if (workersError) {
        console.error("Error loading workers:", {
          error: workersError,
          message: workersError.message,
          details: workersError.details,
          hint: workersError.hint
        });
        return;
      }

      console.log("Workers in YOUR organization's zones:", workers);

      const formattedWorkers = (workers || []).map((w: any) => ({
        worker_id: w.worker_id,
        zone_id: w.zone_id,
        worker_name: w.profiles?.name || `Worker ${w.worker_id.slice(0, 8)}`,
        zone_name: w.zones?.name || "Unknown Zone",
        checked_in_at: w.checked_in_at
      }));

      console.log("Formatted workers for display:", formattedWorkers);
      console.log("Total active workers found:", formattedWorkers.length);

      setActiveWorkers(formattedWorkers);

      // Load monitoring stations for ALL org zones (not just zones with active workers).
      // Previously this filtered by formattedWorkers zone IDs which meant stations
      // disappeared whenever no worker was checked in — now we load by org zone IDs.
      const { data: stations, error: stationsError } = await supabase
        .from("monitoring_stations")
        .select("id, zone_id, station_name, camera_url, camera_type, camera_device_id, camera_device_label, status")
        .in("zone_id", zoneIds);

      console.log("Loaded monitoring stations:", stations);

      if (!stationsError) {
        setMonitoringStations(stations || []);
      } else {
        console.error("Error loading monitoring stations:", stationsError);
      }

      // Load latest compliance data for each worker
      const compliancePromises = formattedWorkers.map(async (worker) => {
        const { data } = await supabase
          .from("ppe_events")
          .select("compliance_status, detected_ppe, detected_at")
          .eq("worker_id", worker.worker_id)
          .order("detected_at", { ascending: false })
          .limit(1);

        return { workerId: worker.worker_id, data: data?.[0] };
      });

      const complianceResults = await Promise.all(compliancePromises);
      const complianceMap: Record<string, ComplianceStatus> = {};
      complianceResults.forEach(result => {
        if (result.data) {
          complianceMap[result.workerId] = {
            worker_id: result.workerId,
            ...result.data
          };
        }
      });
      setComplianceData(complianceMap);
    } catch (error) {
      console.error("Error in loadMonitoringData:", error);
    }
  }

  async function checkMonitoringStatus() {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/camera/monitoring-status`);
      if (response.ok) {
        const data = await response.json();
        setMonitoringActive(data.active_monitors > 0);
        console.log('Camera monitoring status:', data);
      }
    } catch (error) {
      console.error('Failed to check monitoring status:', error);
    }
  }

  async function startCameraMonitoring() {
    setStartingMonitoring(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/camera/start-monitoring`, {
        method: 'POST'
      });

      if (!response.ok) {
        throw new Error('Failed to start monitoring');
      }

      const data = await response.json();
      console.log('Camera monitoring started:', data);
      setMonitoringActive(true);
      alert(`Camera monitoring started.\n\n${data.count} stations now actively monitoring for PPE compliance.`);
    } catch (error) {
      console.error('Failed to start monitoring:', error);
      alert('Failed to start camera monitoring. Check console for details.');
    } finally {
      setStartingMonitoring(false);
    }
  }

  async function stopCameraMonitoring() {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/camera/stop-monitoring`, {
        method: 'POST'
      });

      if (!response.ok) {
        throw new Error('Failed to stop monitoring');
      }

      const data = await response.json();
      console.log('Camera monitoring stopped:', data);
      setMonitoringActive(false);
      alert('Camera monitoring stopped.');
    } catch (error) {
      console.error('Failed to stop monitoring:', error);
      alert('Failed to stop camera monitoring. Check console for details.');
    }
  }

  async function sendAlert() {
    if (!selectedWorker || !alertMessage.trim()) {
      alert("Please select a worker and enter an alert message");
      return;
    }

    setSendingAlert(true);
    try {
      const worker = activeWorkers.find(w => w.worker_id === selectedWorker);

      const body = {
        worker_id:  selectedWorker,
        zone_id:    worker?.zone_id ?? null,
        message:    alertMessage.trim(),
        alert_type: alertType,
      };

      // Primary path: backend service-role insert (bypasses client RLS).
      // The backend now derives the sender from this token instead of a
      // client-supplied field, so it has to be attached here.
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      let succeeded = false;
      let errorDetail = "";

      const supabaseAuth = createClient();
      const { data: { session } } = await supabaseAuth.auth.getSession();

      if (apiUrl && session?.access_token) {
        try {
          const res = await fetch(`${apiUrl}/alerts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${session.access_token}`,
            },
            body: JSON.stringify(body),
          });

          if (res.ok) {
            succeeded = true;
          } else {
            const errJson = await res.json().catch(() => ({}));
            errorDetail = errJson.detail ?? `HTTP ${res.status}`;
            console.warn("Backend alert failed:", errorDetail, "— trying Supabase client fallback");
          }
        } catch (fetchErr) {
          errorDetail = String(fetchErr);
          console.warn("Backend alert fetch error:", fetchErr, "— trying Supabase client fallback");
        }
      }

      // Fallback: direct Supabase client insert (works when backend is unreachable)
      if (!succeeded) {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("worker_alerts")
          .insert(body)
          .select();

        if (error) {
          console.error("Supabase fallback also failed:", error);
          throw new Error(
            `Alert could not be delivered.\n\nBackend: ${errorDetail || "unavailable"}\nSupabase: ${error.message}\n\nCheck that SUPABASE_SERVICE_KEY is set on the backend and that the worker_alerts RLS policy allows admin inserts.`
          );
        }

        if (!data || data.length === 0) {
          throw new Error(
            "Alert insert returned no rows — likely blocked by RLS.\n\nApply the RLS fix SQL from RLS_FIX.sql in your Supabase dashboard."
          );
        }

        console.log("Alert sent via Supabase client fallback:", data);
      }

      // Success — clear message but KEEP worker selected so admin can send another
      setAlertMessage("");
      setSendingAlert(false);
      // Brief success feedback without blocking alert()
      setAlertSent(true);
      setTimeout(() => setAlertSent(false), 3000);
      return;

    } catch (error: any) {
      console.error("Failed to send alert:", error);
      alert(error.message ?? "Failed to send alert. Check the console for details.");
    } finally {
      setSendingAlert(false);
    }
  }

  function getComplianceStatus(workerId: string) {
    const status = complianceData[workerId];
    if (!status) return { status: "unknown", color: "text-steel", bg: "bg-steel/20" };

    switch (status.compliance_status) {
      case "compliant":
        return { status: "Compliant", color: "text-safe", bg: "bg-safe/20" };
      case "violation":
        return { status: "Violation", color: "text-corrosive", bg: "bg-corrosive/20" };
      default:
        return { status: "Unknown", color: "text-steel", bg: "bg-steel/20" };
    }
  }

  function getStationForZone(zoneId: string) {
    return monitoringStations.find(station => station.zone_id === zoneId);
  }

  return (
    <div className="space-y-6">
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <>
      {/* Camera Monitoring Control */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                <Camera size={18} />
              </div>
              <div>
                <h3 className="font-display font-semibold text-sm">
                  PPE detection status
                </h3>
                <p className="text-xs text-steel mt-0.5">
                  {monitoringActive
                    ? 'Cameras actively monitoring for PPE compliance'
                    : 'Monitoring paused — use a device camera for secure monitoring'}
                </p>
                <p className="text-xs text-hazard mt-1">
                  IP cameras must use HTTPS URLs for Vercel deployment
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {!monitoringActive ? (
                <Button
                  onClick={startCameraMonitoring}
                  disabled={startingMonitoring || monitoringStations.length === 0}
                >
                  <Play size={14} />
                  {startingMonitoring ? 'Starting…' : 'Start monitoring'}
                </Button>
              ) : (
                <Button
                  onClick={stopCameraMonitoring}
                  variant="outline"
                  className="text-corrosive border-corrosive/40 hover:border-corrosive"
                >
                  <Pause size={14} />
                  Stop monitoring
                </Button>
              )}
              <Button
                onClick={() => { loadMonitoringData(); checkMonitoringStatus(); }}
                variant="outline"
                size="sm"
              >
                <RefreshCw size={14} />
                Refresh
              </Button>
            </div>
          </div>
          {monitoringStations.length === 0 && (
            <div className="mt-3 p-3 bg-hazard/10 border border-hazard/20 rounded text-sm flex items-start gap-2">
              <AlertTriangle size={14} className="text-hazard flex-shrink-0 mt-0.5" />
              No camera stations configured. Add cameras in the "Camera Setup" tab first.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5 text-center">
            <Users size={20} className="mx-auto mb-2 text-hazard" />
            <p className="text-2xl font-display font-bold">{activeWorkers.length}</p>
            <p className="text-xs text-steel">Active workers</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 text-center">
            <Camera size={20} className="mx-auto mb-2 text-steel" />
            <p className="text-2xl font-display font-bold">{monitoringStations.length}</p>
            <p className="text-xs text-steel">Camera stations</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 text-center">
            <CheckCircle2 size={20} className="mx-auto mb-2 text-safe" />
            <p className="text-2xl font-display font-bold">
              {Object.values(complianceData).filter(c => c.compliance_status === 'compliant').length}
            </p>
            <p className="text-xs text-steel">Compliant</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 text-center">
            <AlertTriangle size={20} className="mx-auto mb-2 text-corrosive" />
            <p className="text-2xl font-display font-bold">
              {Object.values(complianceData).filter(c => c.compliance_status === 'violation').length}
            </p>
            <p className="text-xs text-steel">Violations</p>
          </CardContent>
        </Card>
      </div>

      {/* Worker List & Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Workers */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users size={18} />
              Active workers
              <Badge variant="muted" className="ml-auto font-normal">
                {activeWorkers.length} checked in
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activeWorkers.length === 0 ? (
              <div className="text-center py-8 text-steel">
                <Users size={28} className="mx-auto mb-3 opacity-50" />
                <p className="text-sm">No workers currently checked in</p>
                <p className="text-xs mt-1">Workers appear here after scanning a QR code and checking into a zone</p>
                <Button
                  onClick={loadMonitoringData}
                  variant="outline"
                  size="sm"
                  className="mt-3"
                >
                  Refresh worker list
                </Button>

                {/* Debug Info */}
                <div className="mt-4 p-3 bg-white/5 border border-white/10 rounded text-xs text-left">
                  <p className="font-semibold mb-2">Troubleshooting</p>
                  <p>— Make sure workers have scanned QR codes</p>
                  <p>— Check browser console (F12) for errors</p>
                  <p>— Verify database has worker_zone_map entries</p>
                  <p>— Try clicking Refresh above</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeWorkers.map((worker) => {
                  const compliance = getComplianceStatus(worker.worker_id);
                  const station = getStationForZone(worker.zone_id);

                  return (
                    <div
                      key={worker.worker_id}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedWorker === worker.worker_id
                          ? "border-hazard bg-hazard/10"
                          : "border-white/10 hover:border-white/20"
                      }`}
                      onClick={() => setSelectedWorker(
                        selectedWorker === worker.worker_id ? null : worker.worker_id
                      )}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-display font-semibold text-sm">
                          {worker.worker_name}
                        </h3>
                        <Badge
                          variant={compliance.status === "Compliant" ? "safe" :
                                  compliance.status === "Violation" ? "danger" : "muted"}
                        >
                          {compliance.status}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-steel mb-1">
                        <MapPin size={12} />
                        {worker.zone_name}
                      </div>

                      <div className="flex items-center justify-between text-xs text-steel">
                        <div className="flex items-center gap-1">
                          <Clock size={11} />
                          {worker.checked_in_at
                            ? new Date(worker.checked_in_at).toLocaleTimeString()
                            : "Just now"
                          }
                        </div>

                        <div className="flex items-center gap-1">
                          {station?.status === "active" ? (
                            <>
                              <Eye size={11} className="text-steel" />
                              <span>Monitored</span>
                            </>
                          ) : (
                            <>
                              <Camera size={11} />
                              <span>No camera</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alert System */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send size={18} />
              Send safety alert
            </CardTitle>
          </CardHeader>
          <CardContent>
            {selectedWorker ? (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium mb-1">
                    {activeWorkers.find(w => w.worker_id === selectedWorker)?.worker_name}
                  </p>
                  <p className="text-xs text-steel">
                    Zone: {activeWorkers.find(w => w.worker_id === selectedWorker)?.zone_name}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Alert type</label>
                  <div className="flex gap-2">
                    {[
                      { type: "info", label: "Info", color: "bg-blue-500/20 text-blue-400" },
                      { type: "warning", label: "Warning", color: "bg-hazard/20 text-hazard" },
                      { type: "danger", label: "Danger", color: "bg-corrosive/20 text-corrosive" }
                    ].map(({ type, label, color }) => (
                      <button
                        key={type}
                        onClick={() => setAlertType(type as any)}
                        className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                          alertType === type ? color : "bg-white/5 text-steel"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Message</label>
                  <textarea
                    value={alertMessage}
                    onChange={(e) => setAlertMessage(e.target.value)}
                    placeholder="Enter alert message…"
                    className="w-full p-3 rounded-md border border-white/20 bg-white/5 text-sm min-h-20"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={sendAlert}
                    disabled={!alertMessage.trim() || sendingAlert}
                    className="flex-1"
                  >
                    {sendingAlert ? "Sending…" : "Send alert"}
                  </Button>
                  <Button
                    onClick={() => setSelectedWorker(null)}
                    variant="outline"
                  >
                    Cancel
                  </Button>
                </div>

                {alertSent && (
                  <div className="flex items-center gap-2 text-sm text-safe bg-safe/10 border border-safe/20 rounded-md px-3 py-2">
                    <CheckCircle2 size={14} className="flex-shrink-0" />
                    Alert delivered to {activeWorkers.find(w => w.worker_id === selectedWorker)?.worker_name}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-steel">
                <Send size={28} className="mx-auto mb-3 opacity-50" />
                <p className="text-sm">Select a worker to send an alert</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Camera Monitoring Stations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera size={18} />
            Live PPE monitoring stations
            {monitoringActive && (
              <Badge variant="danger" className="ml-auto">
                Active
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {monitoringStations.length === 0 ? (
            <div className="text-center py-8 text-steel">
              <Camera size={28} className="mx-auto mb-3 opacity-50" />
              <p className="text-sm">No monitoring stations configured</p>
              <p className="text-xs mt-1">Set up cameras in the "Camera Setup" tab</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {monitoringStations.map((station) => {
                const zoneData = activeWorkers.find(w => w.zone_id === station.zone_id);
                // Get zone's required PPE from zones state
                const zone = zones.find(z => z.id === station.zone_id);
                const requiredPPE: string[] = zone?.required_ppe || [];

                console.log(`Station ${station.station_name} - Zone ${zone?.name}: Required PPE =`, requiredPPE);

                return (
                  <div key={station.id}>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="font-display font-semibold text-sm">{station.station_name}</h3>
                      <Badge
                        variant={
                          station.status === "active" &&
                          (station.camera_type === "device" ? true : monitoringActive)
                            ? "safe"
                            : "muted"
                        }
                      >
                        {station.status === "active" &&
                          (station.camera_type === "device" ? true : monitoringActive)
                          ? "Active"
                          : station.status}
                      </Badge>
                    </div>

                    {station.status === "active" ? (
                      // Device cameras work entirely in-browser — no need for the backend
                      // monitoringActive flag. IP cameras still need backend monitoring started.
                      (() => {
                        if (station.camera_type === "device" && station.camera_device_id) {
                          // Device camera: browser-side getUserMedia, always available
                          return (
                            <DeviceCameraStream
                              stationId={station.id}
                              stationName={station.station_name}
                              deviceId={station.camera_device_id}
                              deviceLabel={station.camera_device_label}
                              requiredPPE={requiredPPE}
                            />
                          );
                        } else if (station.camera_url) {
                          // IP/network camera: needs backend monitoring to be running
                          if (!monitoringActive) {
                            return (
                              <div className="aspect-video bg-black rounded-lg flex items-center justify-center text-steel">
                                <div className="text-center text-sm">
                                  <Shield size={22} className="mx-auto mb-2 opacity-50" />
                                  <p>Click "Start monitoring" to begin</p>
                                  <p className="text-xs mt-1 text-hazard">IP cameras require backend monitoring</p>
                                </div>
                              </div>
                            );
                          }
                          return (
                            <CameraPPEOverlay
                              stationId={station.id}
                              stationName={station.station_name}
                              cameraUrl={station.camera_url}
                              requiredPPE={requiredPPE}
                            />
                          );
                        } else {
                          return (
                            <div className="aspect-video bg-black rounded-lg flex items-center justify-center text-steel">
                              <div className="text-center text-sm">
                                <Camera size={22} className="mx-auto mb-2 opacity-50" />
                                <p>No camera configured</p>
                              </div>
                            </div>
                          );
                        }
                      })()
                    ) : (
                      <div className="aspect-video bg-black rounded-lg flex items-center justify-center text-steel">
                        {!(station.camera_url || station.camera_device_id) ? (
                          <div className="text-center text-sm">
                            <Camera size={22} className="mx-auto mb-2 opacity-50" />
                            <p>No camera configured</p>
                          </div>
                        ) : (
                          <div className="text-center text-sm">
                            <Camera size={22} className="mx-auto mb-2 opacity-50" />
                            <p>Camera offline</p>
                          </div>
                        )}
                      </div>
                    )}

                    <p className="text-xs text-steel mt-2">
                      Zone: {zoneData?.zone_name || "Unknown"}
                      {zoneData && ` — ${activeWorkers.filter(w => w.zone_id === station.zone_id).length} worker(s) in zone`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}
    </div>
  );
}
