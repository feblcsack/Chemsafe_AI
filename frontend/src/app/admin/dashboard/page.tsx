"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import AdminGHSScanner from "@/components/AdminGHSScanner";
import AdminLiveMonitoring from "@/components/AdminLiveMonitoring";
import MonitoringStationSetup from "@/components/MonitoringStationSetup";
import ZoneQRDisplay from "@/components/ZoneQRDisplay";
import ErrorBoundary from "@/components/ErrorBoundary";
import SystemStatus from "@/components/SystemStatus";
import {
  Plus,
  MapPin,
  ScanLine,
  Activity,
  Users,
  QrCode,
  Settings,
  ShieldCheck,
} from "lucide-react";

interface Zone {
  id: string;
  name: string;
  hazard_types: string[];
  required_ppe: string[];
}

interface WorkerInZone {
  worker_id: string;
  zone_id: string;
  worker_name?: string;
}

interface Analytics {
  total_zones: number;
  total_scans: number;
  most_common_hazard: string | null;
  hazard_breakdown: Record<string, number>;
  ppe_compliance_rate: number | null;
  total_violations: number;
}

export default function AdminDashboard() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [activeWorkers, setActiveWorkers] = useState<WorkerInZone[]>([]);
  const [activeTab, setActiveTab] = useState<"overview" | "scanner" | "monitoring" | "qrcodes" | "setup">("overview");

  useEffect(() => {
    loadDashboardData();

    // Set up real-time updates for worker assignments
    const supabase = createClient();
    const channel = supabase
      .channel('admin-dashboard')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'worker_zone_map' },
        () => loadDashboardData()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'ppe_events' },
        // Per-worker live status is handled by AdminPPEStatusCard; this just
        // keeps the aggregate stat cards (e.g. total violations) in sync.
        () => loadDashboardData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadDashboardData() {
    const supabase = createClient();
    const context = await resolveCurrentUserContext();
    if (!context.orgId) return;

    // Load zones
    const { data: zoneData } = await supabase
      .from("zones")
      .select("*")
      .eq("org_id", context.orgId);
    setZones(zoneData || []);

    // Load active workers with their names
    const { data: workerMapData } = await supabase
      .from("worker_zone_map")
      .select(`
        worker_id, 
        zone_id,
        profiles!worker_zone_map_worker_id_fkey (name)
      `)
      .in("zone_id", (zoneData || []).map((z) => z.id));

    const workersWithNames = (workerMapData || []).map((w: any) => ({
      worker_id: w.worker_id,
      zone_id: w.zone_id,
      worker_name: w.profiles?.name || `Worker ${w.worker_id.slice(0, 8)}`
    }));
    setActiveWorkers(workersWithNames);

    // Load analytics
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/analytics/org/${context.orgId}`);
      if (res.ok) {
        setAnalytics(await res.json());
      }
    } catch {
      setAnalytics(null);
    }
  }

  const tabs = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "scanner", label: "Assess hazards", icon: ScanLine },
    { id: "qrcodes", label: "QR codes", icon: QrCode },
    { id: "setup", label: "Camera setup", icon: Settings },
    { id: "monitoring", label: "Live monitoring", icon: Users },
  ] as const;

  return (
    <main className="min-h-screen bg-ink text-paper">
      {/* top bar — dense, functional, no decoration */}
      <div className="border-b border-white/10 bg-ink/95 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded border border-white/15 flex items-center justify-center">
              <ShieldCheck size={16} className="text-hazard" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold leading-none">Admin Control Center</h1>
              <p className="text-steel text-xs mt-1">Workplace safety management and monitoring</p>
            </div>
          </div>
          <Link href="/admin/zones/new">
            <Button size="sm">
              <Plus size={14} /> New zone
            </Button>
          </Link>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-6 flex gap-1 -mb-px overflow-x-auto">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium transition-colors border-b-2 whitespace-nowrap ${
                  activeTab === tab.id
                    ? "border-hazard text-paper"
                    : "border-transparent text-steel hover:text-paper"
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Tab Content */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Analytics Cards — dense data-grid, monospace numerals */}
            {analytics && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard label="Work zones" value={analytics.total_zones} />
                <StatCard label="Active workers" value={activeWorkers.length} />
                <StatCard
                  label="Total assessments"
                  value={analytics.total_scans}
                  sublabel="GHS scans by admins"
                />
                <StatCard
                  label="PPE violations"
                  value={analytics.total_violations}
                  sublabel="Incidents (compliant → violation)"
                />
                <StatCard
                  label="Most common hazard"
                  value={analytics.most_common_hazard?.replace("GHS_Symbol_", "") || "—"}
                  isText
                />
              </div>
            )}

            {/* Work Zones */}
            <div>
              <SectionHeader icon={MapPin} title="Work zones" count={zones.length} />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {zones.map((z) => {
                  const workerCount = activeWorkers.filter(w => w.zone_id === z.id).length;
                  return (
                    <Card key={z.id} className="bg-white/[0.02] border-white/10">
                      <CardContent className="pt-4 pb-4">
                        <div className="flex items-start justify-between mb-2">
                          <p className="font-display font-semibold text-sm">{z.name}</p>
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded ${
                            workerCount > 0 ? "bg-safe/15 text-safe" : "bg-white/5 text-steel"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${workerCount > 0 ? "bg-safe" : "bg-steel"}`} />
                            {workerCount} active
                          </span>
                        </div>
                        <dl className="text-xs space-y-1 text-steel">
                          <div className="flex gap-1">
                            <dt className="font-medium text-steel/80 flex-shrink-0">PPE:</dt>
                            <dd className="truncate">{z.required_ppe.length > 0 ? z.required_ppe.join(", ") : "None specified"}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="font-medium text-steel/80 flex-shrink-0">Hazards:</dt>
                            <dd className="truncate">
                              {z.hazard_types.length > 0
                                ? z.hazard_types.map(h => h.replace("GHS_Symbol_", "")).join(", ")
                                : "None detected"}
                            </dd>
                          </div>
                        </dl>
                      </CardContent>
                    </Card>
                  );
                })}
                {zones.length === 0 && (
                  <Card className="col-span-full bg-white/[0.02] border-white/10 border-dashed">
                    <CardContent className="pt-6 pb-6 text-center text-steel text-sm">
                      <p>No zones created yet.</p>
                      <p className="text-xs mt-1">Use the "Assess Hazards" tab to scan products and create your first zone.</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>

            {/* System Status */}
            <div>
              <SectionHeader icon={Activity} title="System health" />
              <ErrorBoundary>
                <SystemStatus />
              </ErrorBoundary>
            </div>
          </div>
        )}

        {activeTab === "scanner" && (
          <div>
            <SectionHeader icon={ScanLine} title="Workplace hazard assessment" />
            <ErrorBoundary>
              <AdminGHSScanner />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === "qrcodes" && (
          <div>
            <SectionHeader icon={QrCode} title="Zone QR codes" />
            <p className="text-steel text-sm mb-6 -mt-3">
              Download, print, or display QR codes for workers to scan and check into zones.
            </p>

            <ErrorBoundary>
              {zones.length === 0 ? (
                <Card className="bg-white/[0.02] border-white/10 border-dashed">
                  <CardContent className="pt-6 pb-6 text-center">
                    <QrCode size={28} className="mx-auto mb-3 text-steel" strokeWidth={1.5} />
                    <p className="text-steel text-sm">No zones created yet.</p>
                    <p className="text-xs text-steel mt-1">
                      Create zones using the "Assess Hazards" tab first.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
          </div>
        )}

        {activeTab === "setup" && (
          <div>
            <SectionHeader icon={Settings} title="Camera setup and configuration" />
            <p className="text-steel text-sm mb-6 -mt-3">
              Configure external cameras for automated PPE monitoring in your work zones.
            </p>
            <ErrorBoundary>
              <MonitoringStationSetup />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === "monitoring" && (
          <div>
            <SectionHeader icon={Users} title="Live worker monitoring and alerts" />
            <p className="text-xs text-steel mb-6 -mt-3">
              Monitor worker safety via external cameras and send real-time alerts. Workers receive notifications on their devices.
            </p>
            <ErrorBoundary>
              <AdminLiveMonitoring />
            </ErrorBoundary>
          </div>
        )}
      </div>
    </main>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  count,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <Icon size={14} className="text-hazard" />
      <h2 className="font-display font-semibold text-sm">{title}</h2>
      {typeof count === "number" && (
        <span className="text-steel text-xs tabular-nums">({count})</span>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  sublabel,
  isText = false,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  isText?: boolean;
}) {
  return (
    <Card className="bg-white/[0.02] border-white/10">
      <CardContent className="pt-4 pb-4">
        <p className={`font-display font-bold tabular-nums ${isText ? "text-sm truncate" : "text-2xl"}`}>
          {value}
        </p>
        <p className="text-[11px] text-steel mt-1">{label}</p>
        {sublabel && <p className="text-[10px] text-steel/60 mt-0.5">{sublabel}</p>}
      </CardContent>
    </Card>
  );
}
