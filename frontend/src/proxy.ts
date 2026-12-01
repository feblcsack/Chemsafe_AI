import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Route protection for signed-in areas (Next 16 "proxy", formerly middleware).
 *
 * Before this existed, /admin/* and /worker/* rendered for anyone; data was
 * only protected by RLS and backend checks. Now:
 *   - no session            -> redirect to /login
 *   - /admin/* as non-admin -> redirect to /worker/dashboard
 * It also refreshes the Supabase session cookie (the standard @supabase/ssr
 * pattern), so server and browser agree on who is signed in.
 *
 * Runs only on the matched paths: public pages and static assets are untouched.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response; // misconfigured deploy: let pages show their own state

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser() validates the token with Supabase (getSession() would trust the cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  if (!user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
  }

  if (path.startsWith("/admin")) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const role = profile?.role ?? user.user_metadata?.role;
    if (role !== "admin") {
      const home = request.nextUrl.clone();
      home.pathname = "/worker/dashboard";
      home.search = "";
      return NextResponse.redirect(home);
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/worker/:path*"],
};
