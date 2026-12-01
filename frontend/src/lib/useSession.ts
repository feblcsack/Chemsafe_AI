"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";

export type Role = "admin" | "worker";
export type Session = { role: Role; name: string; email: string | null } | null;

/**
 * The signed-in user (or null), kept current across sign-in/out.
 * `undefined` while the first lookup is in flight.
 */
export function useSession(): Session | undefined {
  const [session, setSession] = useState<Session | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function load() {
      const ctx = await resolveCurrentUserContext();
      if (cancelled) return;
      if (ctx.user && ctx.role) {
        setSession({
          role: ctx.role,
          name: ctx.profile?.name || ctx.user.email?.split("@")[0] || "Account",
          email: ctx.user.email ?? null,
        });
      } else {
        setSession(null);
      }
    }

    load();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") load();
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  return session;
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** The URL fragment without "#", re-rendering on hashchange. "" on the server. */
export function useHash() {
  return useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}
