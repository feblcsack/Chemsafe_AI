"use client";

import { useMemo, useSyncExternalStore } from "react";
import { householdHazmonService } from "@/lib/hazmonService.household";

/** Fired by hazmonService.household after it writes localStorage. */
export const HAZDEX_CHANGED_EVENT = "chemsafe:hazdex-changed";
const STORAGE_KEY = "chemsafe_hazdex";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange); // other tabs
  window.addEventListener(HAZDEX_CHANGED_EVENT, onChange); // this tab
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(HAZDEX_CHANGED_EVENT, onChange);
  };
}

/**
 * The anonymous (localStorage) field log, read without a hydration mismatch:
 * the server snapshot is null, and the client re-renders once the browser
 * value is known. Updates live when a scan adds an entry.
 */
export function useHouseholdHazdex() {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE_KEY) ?? "",
    () => null
  );
  return useMemo(() => {
    if (raw === null) return null; // server / before hydration
    return {
      collected: householdHazmonService.getUserHazdex(),
      stats: householdHazmonService.getHazdexStats(),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);
}
