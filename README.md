# ChemSafe

GHS hazard label recognition on the device, and live PPE compliance monitoring for workplace zones.

- **Field workers** scan a chemical label to learn what its pictogram means, check into a zone with its QR code, see the PPE that zone requires, and receive alerts from their supervisor.
- **Supervisors** assess an area by scanning its chemicals, create zones with required PPE, register cameras, watch compliance live, and alert individual workers.
- **Anyone** can scan a label at `/scan` without an account. Results are kept in a field log in that browser.

Label recognition (ONNX Runtime Web + Tesseract.js) runs in the browser, so label images never leave the device. PPE detection runs on the backend (ONNX Runtime, with an optional OpenVINO path).

## Repository layout

```
frontend/        Next.js 16 app (App Router, React 19, Tailwind 4)
  src/app/         routes: /, /scan, /hazdex, /login, /signup, /admin/*, /worker/*
  src/components/  feature components; src/components/ui = design-system primitives
  src/lib/         api client, Supabase clients, ONNX inference, Hazmon services
  src/proxy.ts     route protection for /admin/* and /worker/*
  public/models/   GHS detector (ONNX; the INT8 model is the one loaded)
backend/         FastAPI service
  routers/         pubchem, zones, scans, analytics, alerts, camera_monitor, ppe_stream, openvino_infer
  auth.py, db.py   JWT verification + shared Supabase client
  ppe_engine*.py   PPE inference (ONNX Runtime / OpenVINO), ppe_postprocess.py
  models/, openvino_assets/   PPE model files
  tests/           pytest suite
database/        SQL for Supabase (see database/README.md for order)
docs/            deployment, guides, development, testing, troubleshooting, security
PRODUCT.md       product context (users, purpose, principles)
```

## Running locally

### Frontend

```bash
cd frontend
npm ci
cat > .env.local <<'EOF'
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
EOF
npm run dev        # http://localhost:3000
```

Scripts: `npm run dev`, `npm run build` (needs the three variables above), `npm run start`, `npm run lint`. TypeScript: `npx tsc --noEmit`.

### Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cat > .env <<'EOF'
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_service_role_key
FRONTEND_URL=http://localhost:3000
EOF
uvicorn main:app --reload --port 8000     # API docs at /docs
```

Tests: `python -m pip install pytest && python -m pytest -q` (from `backend/`). They run without Supabase credentials and exercise the real PPE model.

### Database

Create a Supabase project and run the SQL in [database/](database/README.md) in the listed order.

## How the pieces talk

| Caller | Endpoint | Auth |
|---|---|---|
| `/scan` (anonymous) | `POST /pubchem/lookup`, `POST /scans/household` | public |
| Signed-in users | `GET /zones/{id}`, `POST /camera/detect-frame`, `GET /camera/station/{id}/latest` | Supabase JWT |
| Supervisors | `POST /zones`, `GET /zones/org/{id}`, `/admin/analytics/org/{id}`, `/camera/start-monitoring`, `/stop-monitoring`, `/restart-station/{id}`, `/monitoring-status`, `POST /alerts`, `POST /scans/workplace` | Supabase JWT, admin role, own organization only |
| `<img>` MJPEG stream, PPE WebSocket | `/camera/station/{id}/mjpeg`, `/ppe/stream/{worker}/{zone}` | JWT as `?token=` |

The frontend calls the backend through `src/lib/api.ts`, which attaches the session token. See [docs/security.md](docs/security.md).

## Deployment

Frontend on Vercel (project root `frontend/`), backend on Railway (root `backend/`, built from `backend/Dockerfile`, configured by `backend/railway.json`). Set the environment variables above in each service. Details: [docs/deployment/vercel-railway.md](docs/deployment/vercel-railway.md).

IP cameras on a local network are relayed to the cloud backend by the [camera bridge](camera-bridge/README.md), which runs on any computer in the camera's network.

## Documentation

- Deployment: [Vercel + Railway](docs/deployment/vercel-railway.md) · [architecture](docs/deployment/architecture.md) · [quick deploy (ID)](docs/deployment/quick-deploy-id.md) · [Railway troubleshooting (ID)](docs/deployment/railway-troubleshooting-id.md)
- Guides: [IP camera setup](docs/guides/ip-camera-setup.md) · [PPE detection setup](docs/guides/ppe-detection-setup.md) · [HTTPS camera streams (ID)](docs/guides/https-camera-streams-id.md) · [Hazmon](docs/guides/hazmon.md) · [Hazmon artwork](docs/guides/hazmon-artwork.md)
- Testing: [testing guide](docs/testing/testing.md) · [verification checklist](docs/testing/verification-checklist.md)
- Troubleshooting: [general](docs/troubleshooting/troubleshooting.md) · [monitoring & alerts (ID)](docs/troubleshooting/monitoring-and-alerts-id.md) · [device camera](docs/troubleshooting/device-camera.md)
- Security model: [docs/security.md](docs/security.md)

Documents marked (ID) are in Indonesian.
