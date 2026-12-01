# Security model

## Identity

- Users sign in with Supabase Auth. The browser holds the session (in cookies, via `@supabase/ssr`).
- `frontend/src/proxy.ts` runs before `/admin/*` and `/worker/*`. It redirects signed-out visitors to `/login`, and non-admins away from `/admin/*`. This is a usability guard; it is not what protects the data.
- Data is protected by Supabase RLS (browser queries) and by the backend's own checks (service-role queries).

## Backend

The backend queries Supabase with the **service-role key, which bypasses RLS**. So it never trusts identity fields in a request body:

- `auth.py` verifies the `Authorization: Bearer <access token>` with Supabase and loads `role` and `org_id` from `profiles`. Results are cached for 60 s by token hash, because device cameras post about one frame per second.
- `org_id`, `created_by`, `scanned_by` and `sent_by` always come from the verified session. The old body fields are still accepted so existing clients validate, but they are ignored.
- Supervisor routes require `role = admin` and act only on their own organization: zones, analytics, camera start/stop/restart/status, alerts, and workplace scans.
- An alert can only target a worker currently checked into one of the admin's zones.
- `<img>` MJPEG streams and the PPE WebSocket can't send headers, so they take the token as `?token=`. Query strings can appear in proxy logs; the tokens are short-lived Supabase access tokens.
- Public routes: `GET /health`, `POST /pubchem/lookup`, `POST /scans/household` (anonymous usage counts), `GET /admin/analytics/household/summary` (aggregate counts).
- Uploads are size-capped (5 MB frames, 8 MB OpenVINO images). Server errors return generic messages; details go to the server log.

## Frontend

- `src/lib/api.ts` attaches the token to every backend call and turns server errors into safe, readable messages.
- The browser fallback for alerts (a direct Supabase insert, subject to RLS) runs only when the backend is unreachable, never after the backend refused the request.
- Text written into the QR print window is HTML-escaped.

## Known gaps

- Production RLS policies have not been audited against `database/`. See `database/README.md`, which also lists a table-name inconsistency in custom Hazmon artwork.
- CORS allows any `*.vercel.app` origin (`CORS_ORIGIN_REGEX`) so preview deployments work. Narrow it to your project's preview domain in production.
- `/worker/hazmon-test` is a developer harness. It returns 404 in production builds.
