"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { sileo } from "sileo";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (authError || !data.user) {
      setError("Incorrect email or password.");
      setLoading(false);
      return;
    }

    const context = await resolveCurrentUserContext();

    if (!context.user || !context.role) {
      setError("Failed to load user profile. Please try again.");
      setLoading(false);
      return;
    }

    const first = context.profile?.name?.split(" ")[0];
    sileo.success({
      title: first ? `Welcome back, ${first}` : "Welcome back",
      description: context.role === "admin" ? "Opening your safety overview." : "Opening your shift dashboard.",
    });

    // Ensure proper role-based redirection
    const targetRoute = context.role === "admin" ? "/admin/dashboard" : "/worker/dashboard";
    router.push(targetRoute);
  }

  return (
    <AuthShell
      title="Sign in"
      description="Workplace accounts for supervisors and field workers."
      footer={
        <>
          No account yet?{" "}
          <Link href="/signup" className="font-medium text-hazard underline-offset-4 hover:underline">
            Create one
          </Link>
          . Scanning a label at home needs no account:{" "}
          <Link href="/scan" className="font-medium text-fg underline-offset-4 hover:underline">
            open the scanner
          </Link>
          .
        </>
      }
    >
      <form onSubmit={handleLogin} className="space-y-4">
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
            required
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!error}
            required
          />
        </Field>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading && <Loader2 className="animate-spin" size={16} aria-hidden />}
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}
