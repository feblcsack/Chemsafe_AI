"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, AlertCircle, RefreshCw, Circle } from "lucide-react";

interface SystemCheck {
  name: string;
  status: "checking" | "success" | "error" | "warning";
  message: string;
  details?: string;
}

export default function SystemStatus() {
  const [checks, setChecks] = useState<SystemCheck[]>([]);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    runSystemChecks();
  }, []);

  // The four checks are independent: run them (and the per-table probes)
  // in parallel instead of nine round-trips one after another.
  async function runSystemChecks() {
    setChecking(true);
    const supabase = createClient();
    const fail = (name: string, message: string, error: unknown): SystemCheck => ({
      name,
      status: "error",
      message,
      details: error instanceof Error ? error.message : (error as { message?: string })?.message ?? "Unknown error",
    });

    const database = async (): Promise<SystemCheck> => {
      try {
        const { error } = await supabase.from("profiles").select("id", { count: "exact", head: true });
        if (error) throw error;
        return { name: "Supabase Database", status: "success", message: "Connected successfully" };
      } catch (error) {
        return fail("Supabase Database", "Connection failed", error);
      }
    };

    const auth = async (): Promise<SystemCheck> => {
      try {
        const context = await resolveCurrentUserContext();
        return context.user
          ? { name: "User Authentication", status: "success", message: `Authenticated as ${context.user.email} (${context.role})` }
          : { name: "User Authentication", status: "warning", message: "Not authenticated" };
      } catch (error) {
        return fail("User Authentication", "Auth check failed", error);
      }
    };

    const backend = async (): Promise<SystemCheck> => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
        if (!apiUrl) throw new Error("NEXT_PUBLIC_API_URL not configured");
        const response = await fetch(`${apiUrl}/health`, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        return { name: "Backend API", status: "success", message: `Connected to ${apiUrl}` };
      } catch (error) {
        return fail("Backend API", "API connection failed", error);
      }
    };

    const schema = async (): Promise<SystemCheck> => {
      const tables = ["zones", "worker_zone_map", "ppe_events", "workplace_scans", "worker_alerts", "monitoring_stations"];
      // head: true returns no rows. Supabase reports a missing table as an
      // `error` in the result rather than throwing, so check that field.
      const results = await Promise.all(
        tables.map((table) => supabase.from(table).select("*", { count: "exact", head: true }).then((r) => ({ table, error: r.error })))
      );
      const missing = results.filter((r) => r.error).map((r) => r.table);
      return missing.length
        ? { name: "Database Schema", status: "error", message: "Schema check failed", details: `Missing or inaccessible: ${missing.join(", ")}` }
        : { name: "Database Schema", status: "success", message: "All required tables exist" };
    };

    setChecks(await Promise.all([database(), auth(), backend(), schema()]));
    setChecking(false);
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case "success":
        return <CheckCircle2 size={16} className="text-ok" />;
      case "error":
        return <XCircle size={16} className="text-danger" />;
      case "warning":
        return <AlertCircle size={16} className="text-hazard" />;
      default:
        return <Circle size={16} className="text-muted animate-pulse" />;
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "success":
        return <Badge variant="safe">Operational</Badge>;
      case "error":
        return <Badge variant="danger">Error</Badge>;
      case "warning":
        return <Badge variant="muted">Warning</Badge>;
      default:
        return <Badge variant="muted">Checking</Badge>;
    }
  }

  const passCount = checks.filter(c => c.status === "success").length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide">
            System status
          </CardTitle>
          <Button
            onClick={runSystemChecks}
            disabled={checking}
            variant="outline"
            size="sm"
          >
            <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
            {checking ? "Checking" : "Refresh"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="divide-y divide-line border-t border-b border-line">
          {checks.length === 0 ? (
            <div className="text-center py-6 text-muted text-sm">
              Running system checks…
            </div>
          ) : (
            checks.map((check, index) => (
              <div key={index} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  {getStatusIcon(check.status)}
                  <div>
                    <p className="font-medium text-sm">{check.name}</p>
                    <p className="text-xs text-muted">{check.message}</p>
                    {check.details && (
                      <p className="text-xs text-danger mt-1">{check.details}</p>
                    )}
                  </div>
                </div>
                {getStatusBadge(check.status)}
              </div>
            ))
          )}
        </div>

        {checks.length > 0 && (
          <p className="text-xs text-muted mt-4">
            {passCount}/{checks.length} checks passed
          </p>
        )}
      </CardContent>
    </Card>
  );
}
