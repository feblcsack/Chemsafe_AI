"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { sileo } from "sileo";
import AuthShell from "@/components/AuthShell";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"admin" | "worker">("worker");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, role },
      },
    });

    if (authError || !data.user) {
      setError(authError?.message || "Sign up failed.");
      setLoading(false);
      return;
    }

    // NOTE: for the admin role, this creates a brand-new organization —
    // simplified for the MVP; a "join an existing org" flow can be added later.
    let orgId: string | null = null;
    if (role === "admin") {
      const { data: org } = await supabase
        .from("organizations")
        .insert({ name: `${name}'s Organization`, admin_id: data.user.id })
        .select()
        .single();
      orgId = org?.id ?? null;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ 
        id: data.user.id, 
        role, 
        name, 
        email, 
        org_id: orgId 
      }, { 
        onConflict: "id",
        ignoreDuplicates: false 
      });

    if (profileError) {
      setError(profileError.message || "Failed to create profile.");
      setLoading(false);
      return;
    }

    // Verify the profile was created correctly before redirecting
    const { data: verifyProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    const finalRole = verifyProfile?.role || role;
    sileo.success({
      title: "Account created",
      description: finalRole === "admin" ? "Your organization is ready. Create your first zone next." : "Scan your zone's QR code to check in.",
    });
    router.push(finalRole === "admin" ? "/admin/dashboard" : "/worker/dashboard");
  }

  const roles = [
    { value: "worker" as const, label: "Field worker", hint: "Check into zones and scan labels" },
    { value: "admin" as const, label: "Supervisor", hint: "Creates a new organization" },
  ];

  return (
    <AuthShell
      title="Create an account"
      description="Join as a field worker, or set up an organization as a supervisor."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-hazard underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSignup} className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">I am a</legend>
          <div className="grid grid-cols-2 gap-2">
            {roles.map((r) => (
              <label
                key={r.value}
                className={cn(
                  "flex cursor-pointer flex-col gap-0.5 rounded-[var(--radius-control)] border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-hazard",
                  role === r.value ? "border-hazard bg-hazard/10" : "border-line-strong hover:bg-raised"
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={r.value}
                  checked={role === r.value}
                  onChange={() => setRole(r.value)}
                  className="sr-only"
                />
                <span className="text-sm font-semibold">{r.label}</span>
                <span className="text-xs text-muted">{r.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Full name" htmlFor="name">
          <Input id="name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            spellCheck={false}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 6 characters.">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="password-hint"
            required
            minLength={6}
          />
        </Field>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {loading && <Loader2 className="animate-spin" size={16} aria-hidden />}
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
