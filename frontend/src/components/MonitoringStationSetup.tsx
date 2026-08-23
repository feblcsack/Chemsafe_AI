"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { motion, AnimatePresence } from "framer-motion";
import CameraSourceSelector, { type CameraSourceType } from "@/components/CameraSourceSelector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Camera, Plus, Settings, Trash2, Eye, EyeOff, Loader2, CheckCircle, ListChecks, Terminal, MapPin, ShieldCheck } from "lucide-react";

interface Zone {
  id: string;
  name: string;
}

interface MonitoringStation {
  id: string;
  zone_id: string;
  station_name: string;
  camera_url?: string;
  camera_type?: CameraSourceType;
  camera_device_id?: string;
  camera_device_label?: string;
  stream_key?: string;
  status: "active" | "inactive" | "maintenance";
  zone_name?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

/**
 * Tells the backend to (re)start its monitor loop for a single station,
 * re-reading camera_url fresh from Supabase. Must be called after every
 * create/update/status-toggle — the backend caches camera_url in memory
 * per station_id and will NOT pick up DB changes on its own (see
 * /camera/restart-station/{id} on the backend for why).
 */
async function restartStationMonitor(stationId: string) {
  if (!API_BASE) {
    console.warn("NEXT_PUBLIC_API_URL not set — skipping backend monitor restart");
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/camera/restart-station/${stationId}`, {
      method: "POST",
    });
    if (!res.ok) {
      console.error("Failed to restart station monitor:", await res.text());
    }
  } catch (error) {
    console.error("Failed to reach backend to restart station monitor:", error);
  }
}

export default function MonitoringStationSetup() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [stations, setStations] = useState<MonitoringStation[]>([]);
  const [isAddingStation, setIsAddingStation] = useState(false);
  const [editingStation, setEditingStation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showCameraSelector, setShowCameraSelector] = useState(false);

  // Form state
  const [stationName, setStationName] = useState("");
  const [selectedZone, setSelectedZone] = useState("");
  const [cameraUrl, setCameraUrl] = useState("");
  const [cameraType, setCameraType] = useState<CameraSourceType | null>(null);
  const [cameraDeviceId, setCameraDeviceId] = useState("");
  const [cameraDeviceLabel, setCameraDeviceLabel] = useState("");
  const [streamKey, setStreamKey] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    const supabase = createClient();
    const context = await resolveCurrentUserContext();
    if (!context.orgId) return;

    try {
      // Load zones
      const { data: zonesData } = await supabase
        .from("zones")
        .select("id, name")
        .eq("org_id", context.orgId);
      setZones(zonesData || []);

      // Load monitoring stations
      const { data: stationsData } = await supabase
        .from("monitoring_stations")
        .select(`
          id, zone_id, station_name, camera_url, camera_type, camera_device_id, camera_device_label, stream_key, status,
          zones!monitoring_stations_zone_id_fkey (name)
        `)
        .in("zone_id", (zonesData || []).map(z => z.id));

      const formattedStations = (stationsData || []).map((station: any) => ({
        ...station,
        zone_name: (station.zones && Array.isArray(station.zones) ? station.zones[0]?.name : station.zones?.name) || "Unknown Zone"
      }));
      setStations(formattedStations);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  }

  async function saveStation() {
    if (!stationName.trim() || !selectedZone) return;

    const supabase = createClient();
    const context = await resolveCurrentUserContext();

    try {
      const stationData = {
        zone_id: selectedZone,
        station_name: stationName,
        camera_url: cameraUrl.trim() || null,
        camera_type: cameraType || null,
        camera_device_id: cameraDeviceId || null,
        camera_device_label: cameraDeviceLabel || null,
        stream_key: streamKey.trim() || null,
        status: (cameraUrl.trim() || cameraDeviceId) ? "active" : "inactive",
        created_by: context.user?.id
      };

      if (editingStation) {
        // Update existing station
        const { error } = await supabase
          .from("monitoring_stations")
          .update(stationData)
          .eq("id", editingStation);

        if (error) throw error;

        // Critical: the backend keeps a running monitor task per station
        // that caches camera_url at start time. Without this call, a
        // camera_url change (e.g. new ngrok URL) silently never takes
        // effect until the whole backend process restarts.
        await restartStationMonitor(editingStation);
      } else {
        // Create new station
        const { data: inserted, error } = await supabase
          .from("monitoring_stations")
          .insert(stationData)
          .select("id")
          .single();

        if (error) throw error;
        if (inserted?.id && stationData.status === "active") {
          await restartStationMonitor(inserted.id);
        }
      }

      // Reset form
      setStationName("");
      setSelectedZone("");
      setCameraUrl("");
      setCameraType(null);
      setCameraDeviceId("");
      setCameraDeviceLabel("");
      setStreamKey("");
      setIsAddingStation(false);
      setEditingStation(null);
      setShowCameraSelector(false);

      await loadData();
    } catch (error) {
      console.error("Failed to save station:", error);
      alert("Failed to save monitoring station. Please try again.");
    }
  }

  async function deleteStation(stationId: string) {
    if (!confirm("Are you sure you want to delete this monitoring station?")) return;

    const supabase = createClient();

    try {
      const { error } = await supabase
        .from("monitoring_stations")
        .delete()
        .eq("id", stationId);

      if (error) throw error;
      await loadData();
    } catch (error) {
      console.error("Failed to delete station:", error);
      alert("Failed to delete monitoring station. Please try again.");
    }
  }

  async function toggleStationStatus(stationId: string, currentStatus: string) {
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    const supabase = createClient();

    try {
      const { error } = await supabase
        .from("monitoring_stations")
        .update({ status: newStatus })
        .eq("id", stationId);

      if (error) throw error;

      // Deactivating must actually stop the backend's monitor loop (it
      // won't stop on its own), and re-activating must (re)start it fresh.
      await restartStationMonitor(stationId);

      await loadData();
    } catch (error) {
      console.error("Failed to update station status:", error);
    }
  }

  function startEdit(station: MonitoringStation) {
    setStationName(station.station_name);
    setSelectedZone(station.zone_id);
    setCameraUrl(station.camera_url || "");
    setCameraType(station.camera_type || null);
    setCameraDeviceId(station.camera_device_id || "");
    setCameraDeviceLabel(station.camera_device_label || "");
    setStreamKey(station.stream_key || "");
    setEditingStation(station.id);
    setIsAddingStation(true);
    setShowCameraSelector(false);
  }

  function cancelEdit() {
    setStationName("");
    setSelectedZone("");
    setCameraUrl("");
    setCameraType(null);
    setCameraDeviceId("");
    setCameraDeviceLabel("");
    setStreamKey("");
    setIsAddingStation(false);
    setEditingStation(null);
    setShowCameraSelector(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="animate-spin" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-display text-lg font-bold">Monitoring stations</h2>
          <p className="text-steel text-sm">Set up external cameras for automated PPE monitoring</p>
        </div>
        {!isAddingStation && (
          <Button onClick={() => setIsAddingStation(true)}>
            <Plus size={16} />
            Add station
          </Button>
        )}
      </div>

      {/* Add/Edit Station Form */}
      <AnimatePresence>
        {isAddingStation && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            <Card className="border-hazard/30">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-base">
                  <span>{editingStation ? "Edit monitoring station" : "Add monitoring station"}</span>
                  {(cameraUrl && cameraType) && (
                    <Badge variant="safe">
                      <CheckCircle size={12} className="mr-1" />
                      Camera configured
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Step 1: Basic Info */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-steel uppercase tracking-wide">
                    <ListChecks size={14} />
                    <span>Step 1 — basic information</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Station name</label>
                      <Input
                        value={stationName}
                        onChange={(e) => setStationName(e.target.value)}
                        placeholder="e.g., Chemical Storage Camera 1"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Monitoring zone</label>
                      <select
                        value={selectedZone}
                        onChange={(e) => setSelectedZone(e.target.value)}
                        className="w-full p-2 rounded-md border border-white/20 bg-white/5 text-sm"
                      >
                        <option value="">Select a zone</option>
                        {zones.map(zone => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Step 2: Camera Setup */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-steel uppercase tracking-wide">
                      <Camera size={14} />
                      <span>Step 2 — camera configuration</span>
                    </div>
                    {!showCameraSelector && (cameraUrl || cameraType) && (
                      <Button
                        onClick={() => setShowCameraSelector(true)}
                        variant="outline"
                        size="sm"
                      >
                        Change camera
                      </Button>
                    )}
                  </div>

                  {showCameraSelector || (!cameraUrl && !cameraType) ? (
                    <CameraSourceSelector
                      onSourceSelected={(source) => {
                        if (source.type === "device") {
                          // For device cameras, store deviceId and label separately
                          setCameraUrl(""); // Clear URL for device cameras
                          setCameraType("device");
                          setCameraDeviceId(source.deviceId || "");
                          setCameraDeviceLabel(source.label || "");
                        } else {
                          // For network cameras, store URL
                          setCameraUrl(source.url || "");
                          setCameraType(source.type);
                          setCameraDeviceId(""); // Clear device fields
                          setCameraDeviceLabel("");
                        }
                        setShowCameraSelector(false);
                      }}
                      currentSource={
                        cameraType === "device" && cameraDeviceId
                          ? { type: "device", deviceId: cameraDeviceId, label: cameraDeviceLabel }
                          : cameraUrl && cameraType
                          ? { type: cameraType, url: cameraUrl }
                          : undefined
                      }
                    />
                  ) : (
                    <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle size={18} className="text-safe" />
                          <span className="font-medium text-sm">Camera configured</span>
                        </div>
                        <Badge variant="muted" className="capitalize">{cameraType?.replace("_", " ")}</Badge>
                      </div>
                      <p className="text-sm text-steel font-mono">
                        {cameraType === "device"
                          ? (cameraDeviceLabel || "Device Camera")
                          : cameraUrl}
                      </p>
                    </div>
                  )}
                </div>

                {/* Optional: Authentication */}
                {cameraType && cameraType !== "device" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-steel uppercase tracking-wide">
                      <Settings size={14} />
                      <span>Optional — authentication</span>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Stream key / token</label>
                      <Input
                        value={streamKey}
                        onChange={(e) => setStreamKey(e.target.value)}
                        placeholder="Authentication key if required"
                        type="password"
                      />
                      <p className="text-xs text-steel mt-1">
                        Leave empty if the camera doesn't require authentication
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2 pt-4 border-t border-white/10">
                  <Button
                    onClick={saveStation}
                    disabled={!stationName.trim() || !selectedZone || (!cameraUrl && !cameraType)}
                    className="flex-1"
                  >
                    <CheckCircle size={16} />
                    {editingStation ? "Update station" : "Create station"}
                  </Button>
                  <Button onClick={cancelEdit} variant="outline">
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stations List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stations.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="pt-8 text-center">
              <Camera size={28} className="mx-auto mb-3 text-steel opacity-50" />
              <p className="text-steel text-sm">No monitoring stations configured yet.</p>
              <p className="text-xs text-steel mt-1">
                Add an external camera to automatically monitor worker safety.
              </p>
            </CardContent>
          </Card>
        ) : (
          stations.map((station) => (
            <Card key={station.id}>
              <CardContent className="pt-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-display font-semibold text-sm">{station.station_name}</h3>
                      {station.camera_type && (
                        <Badge variant="muted" className="text-xs capitalize">
                          {station.camera_type.replace("_", " ")}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-steel flex items-center gap-1">
                      <MapPin size={11} /> {station.zone_name}
                    </p>
                  </div>
                  <Badge
                    variant={
                      station.status === "active" ? "safe" :
                      station.status === "maintenance" ? "muted" : "danger"
                    }
                  >
                    {station.status}
                  </Badge>
                </div>

                {station.camera_url && (
                  <div className="mb-3">
                    <div className="aspect-video bg-black rounded overflow-hidden relative">
                      {station.status === "active" ? (
                        <>
                          <img
                            // Never point this at station.camera_url directly. That
                            // can be a plain http:// local/ngrok address, and Vercel
                            // serves this page over https:// — the browser silently
                            // blocks it as mixed content (that's the "Cannot load /
                            // insecure content" console errors). The backend proxies
                            // the stream instead: it pulls the frames server-side via
                            // cv2.VideoCapture and re-serves them over its own https
                            // Railway domain, so the browser never touches the camera
                            // URL's scheme at all.
                            src={`${API_BASE}/camera/station/${station.id}/mjpeg`}
                            alt={`${station.station_name} preview`}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                              const parent = target.parentElement;
                              if (parent && !parent.querySelector('.error-message')) {
                                const errorDiv = document.createElement('div');
                                errorDiv.className = 'error-message absolute inset-0 flex flex-col items-center justify-center text-steel text-sm';
                                errorDiv.innerHTML = `
                                  <EyeOff size={24} className="mb-2 opacity-50" />
                                  <p>Camera feed unavailable</p>
                                  <p class="text-xs mt-1">Check camera URL and network</p>
                                `;
                                parent.appendChild(errorDiv);
                              }
                            }}
                          />
                          <div className="absolute top-2 left-2 bg-corrosive text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                            <Eye size={12} />
                            Active
                          </div>
                        </>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-steel">
                          <div className="flex flex-col items-center gap-2">
                            <EyeOff size={24} className="opacity-50" />
                            <span className="text-sm">Camera offline</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    onClick={() => toggleStationStatus(station.id, station.status)}
                    variant="outline"
                    size="sm"
                    className="flex-1"
                  >
                    {station.status === "active" ? "Deactivate" : "Activate"}
                  </Button>

                  <Button
                    onClick={() => startEdit(station)}
                    variant="outline"
                    size="sm"
                  >
                    <Settings size={14} />
                  </Button>

                  <Button
                    onClick={() => deleteStation(station.id)}
                    variant="outline"
                    size="sm"
                    className="text-corrosive hover:text-corrosive"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Camera Access Guide — technical reference, cleaned up as documentation, not decorated */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide">
            Camera access guide
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 text-sm">
          <div>
            <h4 className="font-semibold mb-2 flex items-center gap-2">
              <Camera size={14} /> How to access camera stations
            </h4>
            <div className="bg-white/5 p-3 rounded-lg space-y-2 text-steel">
              <p className="text-paper font-medium">Option 1 — local network camera</p>
              <p className="ml-4">Connect laptop to the same network as the camera</p>
              <p className="ml-4">Access camera web interface: http://[camera-ip]</p>
              <p className="ml-4">Use RTSP URL: rtsp://[camera-ip]:554/stream</p>

              <p className="text-paper font-medium mt-3">Option 2 — USB camera setup</p>
              <p className="ml-4">Connect USB camera to laptop/computer</p>
              <p className="ml-4">Use OBS Studio or similar to create an RTMP stream</p>
              <p className="ml-4">Stream to: http://localhost:8080/stream</p>

              <p className="text-paper font-medium mt-3">Option 3 — phone as IP camera</p>
              <p className="ml-4">Install an IP-camera app on the phone</p>
              <p className="ml-4">Start the server, note the IP address</p>
              <p className="ml-4">Use URL: http://[phone-ip]:8080/video</p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-2 flex items-center gap-2">
              <Terminal size={14} /> Quick setup commands
            </h4>
            <div className="bg-black/30 p-3 rounded font-mono text-xs space-y-1">
              <p className="text-steel"># Find cameras on network</p>
              <p className="text-safe">nmap -sn 192.168.1.0/24</p>
              <p className="text-steel mt-2"># Test RTSP stream</p>
              <p className="text-safe">ffplay rtsp://192.168.1.100:554/stream</p>
              <p className="text-steel mt-2"># Create USB camera stream</p>
              <p className="text-safe">ffmpeg -f v4l2 -i /dev/video0 -f rtsp rtsp://localhost:8554/stream</p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-1.5">Recommended camera placement</h4>
            <ul className="text-steel space-y-1 ml-4 list-disc marker:text-steel/40">
              <li>Position cameras to capture a full-body view of workers</li>
              <li>Ensure good lighting and minimal obstructions</li>
              <li>Cover all entry/exit points and work areas</li>
              <li>Mount at an appropriate height (8–12 ft recommended)</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-1.5">Supported camera types</h4>
            <ul className="text-steel space-y-1 ml-4 list-disc marker:text-steel/40">
              <li>IP cameras with RTSP streaming</li>
              <li>MJPEG cameras with HTTP access</li>
              <li>USB cameras connected to local servers</li>
              <li>Mobile phones with an IP camera app</li>
            </ul>
          </div>

          <div className="flex items-start gap-2 p-3 bg-safe/5 border border-safe/20 rounded-lg">
            <ShieldCheck size={16} className="text-safe flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold mb-1 text-safe">Privacy & compliance</h4>
              <ul className="text-steel space-y-1">
                <li>Video is processed for safety monitoring only</li>
                <li>No recording or storage of video streams</li>
                <li>Only compliance status is logged and shared</li>
                <li>Follow your organization's privacy policies</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
