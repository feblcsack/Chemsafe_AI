-- Run last. Newer Supabase projects do not grant table access to the API
-- roles by default: without this, the backend (service_role) gets
-- "permission denied" and signup/login in the frontend (authenticated) fail.

-- Backend: service-role key, bypasses RLS.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- Logged-in users reach tables through RLS; anonymous visitors get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- RLS back on for the three tables RLS_ROLLBACK_AND_FIX.sql turned it off
-- for, with its permissive "ALTERNATIVE" policies: any logged-in user may
-- read and write them (not scoped per organization).
alter table public.worker_zone_map enable row level security;
alter table public.profiles enable row level security;
alter table public.zones enable row level security;

drop policy if exists "worker_zone_map_authenticated_all" on public.worker_zone_map;
create policy "worker_zone_map_authenticated_all" on public.worker_zone_map
  for all to authenticated using (true) with check (true);
drop policy if exists "profiles_authenticated_all" on public.profiles;
create policy "profiles_authenticated_all" on public.profiles
  for all to authenticated using (true) with check (true);
drop policy if exists "zones_authenticated_all" on public.zones;
create policy "zones_authenticated_all" on public.zones
  for all to authenticated using (true) with check (true);

-- Admin dashboards read PPE events from the browser; the backend writes them.
drop policy if exists "ppe_events_authenticated_read" on public.ppe_events;
create policy "ppe_events_authenticated_read" on public.ppe_events
  for select to authenticated using (true);

-- Live updates the frontend subscribes to.
alter publication supabase_realtime add table public.ppe_events, public.worker_zone_map, public.worker_alerts;
