# Database (Supabase)

Run these in the Supabase SQL editor, in this order, for a new project:

1. `schema.sql`: core tables (organizations, profiles, zones, worker_zone_map, scans, ppe_events, worker_alerts, monitoring_stations, pubchem_cache) and base RLS.
2. `setup-database.sql`: later columns and tables (additional_requirements, worker_acknowledgments, alert/station tables if missing).
3. `HAZMON_SETUP_FIXED.sql`: Hazmon collection tables and policies.
4. `ADD_CUSTOM_HAZMON_IMAGES.sql`: custom card artwork column and storage policies.
5. `ADD_CAMERA_COLUMNS.sql`: camera type / device columns on monitoring_stations.
6. `RLS_ROLLBACK_AND_FIX.sql`: the current admin-reads-workers RLS policies. It replaces `archive/RLS_FIX.sql`, whose policies caused 500 errors.
7. `GRANTS_AND_REALTIME.sql`: table grants for the API roles (new Supabase projects have none by default, so nothing works without it), RLS back on with permissive policies for logged-in users, and the realtime tables.

Every script uses `IF NOT EXISTS` / `DROP POLICY IF EXISTS` where it can, but read each one before running it against a database that already has data.

## archive/

Kept for reference only. **Do not run these on an existing project.**

- `RLS_FIX.sql`: superseded by `RLS_ROLLBACK_AND_FIX.sql`.
- `HAZMON_DATABASE_SCHEMA.sql`: an earlier Hazmon schema, superseded by `HAZMON_SETUP_FIXED.sql`.
- `FINAL_DATABASE_FIX.sql`: a one-off repair that starts with `DELETE FROM worker_zone_map` (it checks out every worker).

These files have not been compared with the policies currently live in production. Before relying on them, check the live state with `select * from pg_policies;`.

## Known inconsistency

`ADD_CUSTOM_HAZMON_IMAGES.sql` and `frontend/src/components/HazmonImageUploader.tsx` use a table named `hazmon_collection`. No script here creates it: the collection lives in `hazdex_entries` (`HAZMON_SETUP_FIXED.sql`). Nothing in the app reads `custom_image_url` back either. Custom card artwork therefore won't persist on a database built from these scripts. Choose one table (most likely add `custom_image_url` to `hazdex_entries`) before relying on the feature.
