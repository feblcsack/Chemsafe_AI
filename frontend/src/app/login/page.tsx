"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { resolveCurrentUserContext } from "@/lib/supabase/userContext";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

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

    // Ensure proper role-based redirection
    const targetRoute = context.role === "admin" ? "/admin/dashboard" : "/worker/dashboard";
    router.push(targetRoute);
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <Card className="w-full max-w-sm border-dashed border-ink/30 bg-paper/50 backdrop-blur-sm shadow-none rounded-md">
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl font-display font-bold text-ink">Welcome back</CardTitle>
          <CardDescription className="text-ink/60 font-mono text-xs uppercase tracking-wider mt-1">
            entry log :: workplace sign in
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-3">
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
                className="bg-transparent border-dashed border-ink/30 text-ink placeholder:text-ink/40 focus-visible:ring-0 focus-visible:border-hazard rounded-md shadow-none"
              />
            </div>

            {error && <p className="text-red-600 font-mono text-xs bg-red-50 p-2 rounded-sm border border-dashed border-red-200">{error}</p>}

            <Button type="submit" disabled={loading} className="w-full bg-hazard text-ink hover:bg-hazard/80 font-bold shadow-none rounded-md border border-ink/10 transition-colors">
              {loading ? <Loader2 className="animate-spin" size={16} /> : "Sign in"}
            </Button>

            <p className="text-center text-sm text-ink/60 pt-2 font-mono">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="text-ink font-bold hover:bg-hazard/20 px-1 rounded-sm transition-colors border-b border-dashed border-ink/30 hover:border-hazard">
                Sign up
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}