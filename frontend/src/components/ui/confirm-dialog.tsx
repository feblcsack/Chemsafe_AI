"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Promise-based confirmation for destructive actions, replacing
 * window.confirm(). Uses the native <dialog> element, so focus trapping,
 * Escape-to-cancel and the inert background come from the browser.
 *
 *   if (!(await confirmAction({ title: "Delete station?", confirmLabel: "Delete" }))) return;
 *
 * <ConfirmHost /> is mounted once in the root layout.
 */
type Request = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  resolve: (ok: boolean) => void;
};

let current: Request | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function confirmAction(opts: Omit<Request, "resolve">): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { destructive: true, ...opts, resolve };
    emit();
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function ConfirmHost() {
  const req = useSyncExternalStore(subscribe, () => current, () => null);
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (req && !d.open) d.showModal();
    if (!req && d.open) d.close();
  }, [req]);

  function settle(ok: boolean) {
    if (!current) return;
    setBusy(ok);
    current.resolve(ok);
    current = null;
    emit();
    setBusy(false);
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        settle(false);
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(92vw,26rem)] rounded-[var(--radius-panel)] border border-line bg-surface p-0 text-fg shadow-[var(--shadow-float)] backdrop:bg-fg/30 backdrop:backdrop-blur-[2px]"
    >
      {req && (
        <div className="p-5">
          <div className="flex gap-3">
            {req.destructive && <AlertTriangle size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />}
            <div>
              <h2 id="confirm-title" className="text-base font-semibold">
                {req.title}
              </h2>
              {req.description && <p className="mt-1.5 text-sm text-muted">{req.description}</p>}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={() => settle(false)} autoFocus>
              {req.cancelLabel ?? "Cancel"}
            </Button>
            <Button variant={req.destructive ? "destructive" : "default"} onClick={() => settle(true)} disabled={busy}>
              {req.confirmLabel ?? "Confirm"}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
