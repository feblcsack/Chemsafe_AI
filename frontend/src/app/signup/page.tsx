"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import Link from "next/link";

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

    // NOTE: for the admin role, this creates a brand-new organization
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

    const { data: verifyProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    const finalRole = verifyProfile?.role || role;
    router.push(finalRole === "admin" ? "/admin/dashboard" : "/worker/dashboard");
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <Card className="w-full max-w-sm border-dashed border-ink/30 bg-paper/50 backdrop-blur-sm shadow-none rounded-md">
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl font-display font-bold text-ink">Create an account</CardTitle>
          <CardDescription className="text-ink/60 font-mono text-xs uppercase tracking-wider mt-1">
            new personnel registration
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSignup} className="space-y-4">
            
            {/* Role Switcher */}
            <div className="flex gap-1 p-1 rounded-md bg-ink/5 border border-dashed border-ink/20">
              <button
                type="button"
                onClick={() => setRole("worker")}
                className={cn(
                  "flex-1 py-2 rounded-md font-mono text-xs uppercase tracking-wider font-bold transition-all",
                  role === "worker" 
                    ? "bg-hazard text-ink border border-ink/10 shadow-sm" 
                    : "text-ink/60 hover:text-ink hover:bg-ink/10 border border-transparent"
                )}
              >
                Worker
              </button>
              <button
                type="button"
                onClick={() => setRole("admin")}
                className={cn(
                  "flex-1 py-2 rounded-md font-mono text-xs uppercase tracking-wider font-bold transition-all",
                  role === "admin" 
                    ? "bg-hazard text-ink border border-ink/10 shadow-sm" 
                    : "text-ink/60 hover:text-ink hover:bg-ink/10 border border-transparent"
                )}
              >
                Admin
              </button>
            </div>

            <div className="space-y-3 pt-2">
              <Input
                type="text"
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="bg-transparent border-dashed border-ink/30 text-ink placeholder:text-ink/40 focus-visible:ring-0 focus-visible:border-hazard rounded-md shadow-none"
              />
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-transparent border-dashed border-ink/30 text-ink placeholder:text-ink/40 focus-visible:ring-0 focus-visible:border-hazard rounded-md shadow-none"
              />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="bg-transparent border-dashed border-ink/30 text-ink placeholder:text-ink/40 focus-visible:ring-0 focus-visible:border-hazard rounded-md shadow-none"
              />
            </div>

            {error && <p className="text-red-600 font-mono text-xs bg-red-50 p-2 rounded-sm border border-dashed border-red-200">{error}</p>}

            <Button type="submit" disabled={loading} className="w-full bg-hazard text-ink hover:bg-hazard/80 font-bold shadow-none rounded-md border border-ink/10 transition-colors mt-2">
              {loading ? <Loader2 className="animate-spin" size={16} /> : "Create account"}
            </Button>
            
            <p className="text-center text-sm text-ink/60 pt-2 font-mono">
              Already a member?{" "}
              <Link href="/login" className="text-ink font-bold hover:bg-hazard/20 px-1 rounded-sm transition-colors border-b border-dashed border-ink/30 hover:border-hazard">
                Log in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}