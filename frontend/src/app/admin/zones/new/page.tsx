"use client";

import { useState } from "react";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { sileo } from "sileo";
import { CheckCircle2, ScanLine, ClipboardCheck, Flag } from "lucide-react";
import GHSScanner from "@/components/GHSScanner";
import PageHeader from "@/components/PageHeader";
import type { Detection } from "@/lib/onnx/inference";
import { apiJson } from "@/lib/api";
import { GHS_CLASSES } from "@/lib/ghs";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SUGGESTED_PPE: Record<string, string[]> = {
  GHS_Symbol_CORROSION: ["gloves", "goggles"],
  GHS_Symbol_FLAME: ["fire-resistant suit"],
  GHS_Symbol_HEALTH_HAZARD: ["mask", "gloves"],
  GHS_Symbol_SKULL_AND_CROSSBONES: ["mask", "gloves", "goggles"],
  GHS_Symbol_GAS_CYLINDER: ["goggles"],
};

/** Labels for PPE keys. The PPE camera model can check the first five. */
const PPE_LABELS: Record<string, string> = {
  helmet: "Helmet",
  safety_goggles: "Safety goggles",
  gloves: "Gloves",
  safety_boots: "Safety boots",
  high_vis_vest: "High-vis vest",
  goggles: "Goggles",
  respirator: "Respirator",
  face_shield: "Face shield",
  mask: "Mask",
  "fire-resistant suit": "Fire-resistant suit",
};
const CAMERA_CHECKED = new Set(["helmet", "safety_goggles", "goggles", "gloves", "safety_boots"]);

const STEPS = [
  { key: "scan", label: "Scan", icon: ScanLine },
  { key: "confirm", label: "Confirm", icon: ClipboardCheck },
  { key: "done", label: "Done", icon: Flag },
] as const;

const hazardTitle = (cls: string) =>
  GHS_CLASSES.find((g) => `GHS_Symbol_${g.classSuffix}` === cls)?.title ?? cls.replace("GHS_Symbol_", "");

export default function NewZonePage() {
  const [step, setStep] = useState<"scan" | "confirm" | "done">("scan");
  const [zoneName, setZoneName] = useState("");
  const [detections, setDetections] = useState<Detection[]>([]);
  const [ppe, setPpe] = useState<string[]>([]);
  const [extraPpe, setExtraPpe] = useState("");
  const [createdZoneId, setCreatedZoneId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  function handleScanResult(dets: Detection[]) {
    setDetections(dets);

    const suggested = new Set<string>();
    dets.forEach((d) => {
      (SUGGESTED_PPE[d.class] || []).forEach((p) => suggested.add(p));

      if (d.class === "GHS_Symbol_EXPLODING_BOMB" || d.class === "GHS_Symbol_FLAME") {
        suggested.add("safety_boots");
        suggested.add("helmet");
      } else if (d.class === "GHS_Symbol_CORROSION" || d.class === "GHS_Symbol_SKULL_AND_CROSSBONES") {
        suggested.add("respirator");
        suggested.add("face_shield");
      } else if (d.class === "GHS_Symbol_HEALTH_HAZARD") {
        suggested.add("gloves");
        suggested.add("respirator");
      }
    });

    // Basic PPE for any chemical environment
    if (dets.length > 0) {
      suggested.add("safety_goggles");
      suggested.add("gloves");
    }

    setPpe(Array.from(suggested));
    setStep("confirm");
  }

  function togglePpe(key: string) {
    setPpe((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  }

  async function handleConfirm() {
    const extras = extraPpe.split(",").map((x) => x.trim()).filter(Boolean);
    const required_ppe = Array.from(new Set([...ppe, ...extras]));

    setIsLoading(true);
    try {
      // org_id and created_by are taken from the verified session on the server.
      const data = await sileo.promise(
        apiJson<{ zone: { id: string } }>(
          "/zones",
          {
            method: "POST",
            body: JSON.stringify({
              name: zoneName.trim(),
              hazard_types: detections.map((d) => d.class),
              required_ppe,
            }),
          },
          "The zone could not be saved."
        ),
        {
          loading: { title: "Saving zone…" },
          success: { title: "Zone created", description: "Print the QR code for workers to check in." },
          error: (e) => ({ title: "Zone not saved", description: (e as Error).message }),
        }
      );
      setCreatedZoneId(data.zone.id);
      setStep("done");
    } catch (error) {
      console.error("Error creating zone:", error);
    } finally {
      setIsLoading(false);
    }
  }

  const currentIndex = STEPS.findIndex((s) => s.key === step);
  const ppeOptions = Array.from(new Set([...Object.keys(PPE_LABELS), ...ppe]));

  return (
    <main className="mx-auto max-w-2xl px-3 pb-10 pt-4 sm:px-4 md:px-2">
      <PageHeader
        title="New zone"
        description="Scan a representative chemical label, confirm the PPE the zone requires, and print its check-in QR code."
        back={{ href: "/admin/dashboard", label: "Dashboard" }}
      />

      <ol className="mb-8 flex items-center" aria-label="Progress">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = i === currentIndex;
          const isDone = i < currentIndex;
          return (
            <li key={s.key} className="flex flex-1 items-center last:flex-none" aria-current={isActive ? "step" : undefined}>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border",
                    isDone ? "border-ok/50 text-ok" : isActive ? "border-hazard text-hazard" : "border-line-strong text-muted"
                  )}
                >
                  {isDone ? <CheckCircle2 size={16} aria-hidden /> : <Icon size={15} aria-hidden />}
                </span>
                <span className={cn("text-sm font-medium", isActive ? "text-fg" : "text-muted")}>
                  {s.label}
                  {isDone && <span className="sr-only"> (done)</span>}
                </span>
              </div>
              {i < STEPS.length - 1 && <span aria-hidden className={cn("mx-3 h-px flex-1", isDone ? "bg-ok/40" : "bg-line")} />}
            </li>
          );
        })}
      </ol>

      {step === "scan" && (
        <section className="space-y-5">
          <Field label="Zone name" htmlFor="zone-name" hint="For example: Chemical storage, Warehouse B">
            <Input id="zone-name" value={zoneName} onChange={(e) => setZoneName(e.target.value)} aria-describedby="zone-name-hint" required />
          </Field>
          <GHSScanner onResult={(dets) => handleScanResult(dets)} />
        </section>
      )}

      {step === "confirm" && (
        <section className="space-y-6">
          <div className="glass rounded-[24px] p-4">
            <h2 className="mb-2 text-sm font-semibold">Detected hazards</h2>
            {detections.length === 0 ? (
              <p className="text-sm text-muted">No pictograms were detected on this scan.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {Array.from(new Set(detections.map((d) => d.class))).map((cls) => (
                  <li key={cls} className="inline-flex items-center gap-1.5 rounded-md border border-danger/40 px-2 py-1 text-sm text-fg">
                    {/* <span aria-hidden className="ghs-diamond text-danger" /> */}
                    {hazardTitle(cls)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Required PPE</legend>
            <p className="mb-3 text-sm text-muted">
              Suggestions are pre-selected from the hazards found. Items marked “camera” are checked by PPE monitoring.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ppeOptions.map((key) => (
                <label
                  key={key}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border px-3 transition-colors",
                    ppe.includes(key) ? "border-hazard/60 bg-hazard/5" : "border-line-strong hover:bg-raised"
                  )}
                >
                  <input type="checkbox" checked={ppe.includes(key)} onChange={() => togglePpe(key)} className="h-4 w-4" />
                  <span className="text-sm">{PPE_LABELS[key] ?? key}</span>
                  {CAMERA_CHECKED.has(key) && <span className="ml-auto text-xs text-muted">camera</span>}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Other PPE" htmlFor="extra-ppe" hint="Optional. Separate items with commas.">
            <Input id="extra-ppe" value={extraPpe} onChange={(e) => setExtraPpe(e.target.value)} aria-describedby="extra-ppe-hint" />
          </Field>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="ghost" onClick={() => setStep("scan")}>Scan again</Button>
            <Button onClick={handleConfirm} disabled={isLoading || !zoneName.trim()}>
              {isLoading ? "Saving…" : "Save zone and create QR code"}
            </Button>
          </div>
          {!zoneName.trim() && (
            <p role="alert" className="text-sm text-warn">
              The zone needs a name. Go back to the scan step to add one.
            </p>
          )}
        </section>
      )}

      {step === "done" && createdZoneId && (
        <section className="flex flex-col items-center gap-5 glass rounded-[24px] p-8 text-center">
          <p className="inline-flex items-center gap-2 font-semibold text-ok">
            <CheckCircle2 size={18} aria-hidden /> {zoneName.trim()} is ready
          </p>
          <div className="rounded-[var(--radius-control)] bg-white p-4">
            <QRCodeSVG value={createdZoneId} size={200} title={`Check-in QR code for ${zoneName.trim()}`} />
          </div>
          <p className="max-w-xs text-sm text-muted">Print or display this code at the zone entrance. Workers scan it to check in.</p>
          <p className="font-mono text-xs text-muted">{createdZoneId}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => window.print()}>Print</Button>
            <Button asChild>
              <Link href="/admin/dashboard">Back to dashboard</Link>
            </Button>
          </div>
        </section>
      )}
    </main>
  );
}
