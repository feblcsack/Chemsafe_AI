"""
ChemSafe / GHS-Lens — FastAPI backend

Responsibilities:
  - Proxy PubChem lookups (API key + rate limiting stay server-side)
  - Zone / worker business logic
  - Scan logging + analytics aggregation
  - Real-time PPE compliance detection over WebSocket (server-side inference)
  - Optional OpenVINO-accelerated single-image inference path

NOTE: GHS pictogram detection and OCR run client-side in the browser
(onnxruntime-web + Tesseract.js) — this backend never receives raw
product images for that flow. PPE detection is the one exception:
it runs here, server-side, over a WebSocket video stream.
"""
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


def _load_env_file() -> None:
    env_path = Path(__file__).resolve().parent / ".env"
    if not env_path.exists():
        return

    for raw_line in env_path.read_text().splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file()


def _suspend_proxy_env() -> dict[str, str]:
    saved: dict[str, str] = {}
    for key in ("HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"):
        value = os.environ.pop(key, None)
        if value is not None:
            saved[key] = value
    return saved


def _restore_proxy_env(saved: dict[str, str]) -> None:
    for key, value in saved.items():
        os.environ[key] = value


_proxy_env = _suspend_proxy_env()

from routers import pubchem, zones, scans, analytics, openvino_infer, ppe_stream, camera_monitor, alerts
import ppe_engine

_restore_proxy_env(_proxy_env)

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"), format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("chemsafe")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info(
        "ChemSafe backend starting (env=%s, frontend=%s)",
        os.getenv("RAILWAY_ENVIRONMENT", "local"),
        os.getenv("FRONTEND_URL", "http://localhost:3000"),
    )
    # Load the PPE model and run one dummy frame in the background, so the
    # first real frame doesn't pay for it and /health answers immediately.
    warmup = asyncio.create_task(ppe_engine.warmup_async())
    yield
    warmup.cancel()
    # Release IP-camera handles and cancel monitor tasks on shutdown/redeploy.
    await camera_monitor.stop_all_monitors()


app = FastAPI(
    title="ChemSafe API",
    description="Backend for GHS-Lens: PubChem proxy, zone/worker logic, analytics, PPE stream",
    version="0.3.0",
    lifespan=lifespan,
)

origins = [
    os.getenv("FRONTEND_URL", "http://localhost:3000"),
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
]

# Vercel preview deployments. Literal "*" entries in allow_origins are not
# wildcards in Starlette, so previews are matched by this regex instead.
allow_origin_regex = os.getenv("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=allow_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(pubchem.router, prefix="/pubchem", tags=["pubchem"])
app.include_router(zones.router, prefix="/zones", tags=["zones"])
app.include_router(scans.router, prefix="/scans", tags=["scans"])
app.include_router(analytics.router, prefix="/admin/analytics", tags=["analytics"])
app.include_router(openvino_infer.router, prefix="/inference/openvino", tags=["openvino (optional)"])
app.include_router(ppe_stream.router, prefix="/ppe", tags=["ppe-stream"])
app.include_router(camera_monitor.router, prefix="/camera", tags=["camera-monitor"])
app.include_router(alerts.router, prefix="/alerts", tags=["alerts"])


@app.get("/")
def root():
    """Root endpoint"""
    return {
        "service": "ChemSafe API",
        "version": "0.3.0",
        "status": "running",
        "docs": "/docs"
    }


@app.get("/health")
def health():
    """Health check endpoint for Railway/monitoring"""
    return {
        "status": "ok",
        "service": "chemsafe-backend",
        "version": "0.3.0",
        "ppe_engine": ppe_engine.ppe_engine.name,  # null until the model has loaded
    }
