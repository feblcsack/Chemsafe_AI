#!/usr/bin/env python3
"""
ChemSafe camera bridge.

Run this on any computer in the same network as the IP cameras (a laptop,
a mini PC, a Raspberry Pi). It asks the ChemSafe backend which stations
exist, reads each camera locally (RTSP / MJPEG / HTTP, whatever OpenCV
opens) and pushes JPEG frames to the backend over a WebSocket. The cloud
backend never needs to reach the camera, so no port forwarding, tunnel or
public IP is needed.

    python camera_bridge.py --server https://<backend>.up.railway.app --key <CAMERA_BRIDGE_KEY>

Both can also come from the environment: CHEMSAFE_SERVER, CAMERA_BRIDGE_KEY.
New, edited or removed stations are picked up automatically every 30 s.
"""
import argparse
import ipaddress
import json
import logging
import os
import signal
import ssl
import sys
import threading
import time
import urllib.error
import urllib.request
from typing import Dict, Optional
from urllib.parse import urlparse

import cv2
from websockets.sync.client import connect

log = logging.getLogger("camera-bridge")

try:  # python.org builds on macOS ship without CA certificates
    import certifi
    SSL_CONTEXT = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CONTEXT = ssl.create_default_context()


def is_private_camera_url(url: str) -> bool:
    """Same rule as the backend: cameras only reachable inside a local network."""
    host = urlparse(url).hostname or ""
    if not host:
        return False
    if host == "localhost" or host.endswith((".local", ".lan", ".home", ".internal")) or "." not in host:
        return True
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    return ip.is_private or ip.is_loopback or ip.is_link_local


def fetch_stations(server: str, key: str) -> list:
    req = urllib.request.Request(
        f"{server}/camera/bridge/stations",
        headers={"X-Bridge-Key": key, "User-Agent": "chemsafe-camera-bridge"},
    )
    with urllib.request.urlopen(req, timeout=15, context=SSL_CONTEXT) as resp:
        return json.load(resp)["stations"]


class CameraReader(threading.Thread):
    """Reads the camera continuously and keeps only the newest frame, so the
    sender always gets a current picture however slow the upload is."""

    def __init__(self, url: str):
        super().__init__(daemon=True, name="reader")
        self.url = url
        self.stop_event = threading.Event()
        self._lock = threading.Lock()
        self._frame = None
        self._seq = 0
        self.connected = False

    def run(self):
        cap, backoff = None, 1.0
        while not self.stop_event.is_set():
            if cap is None:
                cap = cv2.VideoCapture(
                    self.url, cv2.CAP_ANY,
                    [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 8000, cv2.CAP_PROP_READ_TIMEOUT_MSEC, 8000],
                )
                if not cap.isOpened():
                    cap.release()
                    cap = None
                    self.connected = False
                    log.warning("Camera %s unreachable, retry in %.0fs", _safe(self.url), backoff)
                    self.stop_event.wait(backoff)
                    backoff = min(backoff * 2, 30.0)
                    continue
                cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
                backoff = 1.0
                self.connected = True
                log.info("Camera %s opened", _safe(self.url))
            ok, frame = cap.read()
            if not ok or frame is None:
                cap.release()
                cap = None
                self.connected = False
                self.stop_event.wait(0.5)
                continue
            with self._lock:
                self._frame, self._seq = frame, self._seq + 1
        if cap is not None:
            cap.release()

    def latest(self):
        with self._lock:
            return self._seq, self._frame


class StationRelay(threading.Thread):
    """One camera -> one WebSocket to the backend."""

    def __init__(self, server: str, key: str, station: dict, args):
        super().__init__(daemon=True, name=f"relay-{station['id'][:8]}")
        self.station = station
        self.key = key
        self.args = args
        ws_base = server.replace("https://", "wss://", 1).replace("http://", "ws://", 1)
        self.ws_url = f"{ws_base}/camera/bridge/{station['id']}/ws"
        self.stop_event = threading.Event()
        self.reader = CameraReader(station["camera_url"])

    def stop(self):
        self.stop_event.set()
        self.reader.stop_event.set()

    def _encode(self, frame) -> Optional[bytes]:
        h, w = frame.shape[:2]
        if w > self.args.width:
            frame = cv2.resize(frame, (self.args.width, round(h * self.args.width / w)),
                               interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, self.args.quality])
        return buf.tobytes() if ok else None

    def run(self):
        self.reader.start()
        name = self.station.get("station_name") or self.station["id"]
        backoff = 1.0
        while not self.stop_event.is_set():
            try:
                with connect(
                    self.ws_url,
                    additional_headers={"X-Bridge-Key": self.key},
                    open_timeout=15,
                    max_size=None,
                    ssl=SSL_CONTEXT if self.ws_url.startswith("wss://") else None,
                ) as ws:
                    log.info("[%s] connected to backend", name)
                    backoff = 1.0
                    self._pump(ws, name)
            except Exception as e:
                if self.stop_event.is_set():
                    break
                if "1008" in str(e):
                    log.error("[%s] backend refused the bridge key or station; check CAMERA_BRIDGE_KEY", name)
                else:
                    log.warning("[%s] backend connection lost (%s), retry in %.0fs", name, e, backoff)
                self.stop_event.wait(backoff)
                backoff = min(backoff * 2, 30.0)
        log.info("[%s] relay stopped", name)

    def _pump(self, ws, name):
        last_seq, active, sent, t_log = 0, False, 0, time.monotonic()
        while not self.stop_event.is_set():
            started = time.monotonic()
            seq, frame = self.reader.latest()
            if frame is None or seq == last_seq:
                self.stop_event.wait(0.02)
                continue
            last_seq = seq
            data = self._encode(frame)
            if data is None:
                continue
            ws.send(data)
            # One frame in flight at a time: wait for the ack, which also
            # says whether the station is being monitored.
            active = bool(json.loads(ws.recv(timeout=20)).get("active"))
            sent += 1
            if time.monotonic() - t_log > 60:
                log.info("[%s] %d frames sent in the last minute (%s)",
                         name, sent, "monitoring" if active else "idle")
                sent, t_log = 0, time.monotonic()
            fps = self.args.fps if active else self.args.idle_fps
            self.stop_event.wait(max(0.0, 1.0 / fps - (time.monotonic() - started)))


def _safe(url: str) -> str:
    """Camera URL without credentials, for logs."""
    p = urlparse(url)
    return p._replace(netloc=p.hostname + (f":{p.port}" if p.port else "")).geturl() if p.hostname else url


def main():
    ap = argparse.ArgumentParser(description="Relay local IP cameras to the ChemSafe backend.")
    ap.add_argument("--server", default=os.getenv("CHEMSAFE_SERVER"), help="Backend URL, e.g. https://x.up.railway.app")
    ap.add_argument("--key", default=os.getenv("CAMERA_BRIDGE_KEY"), help="CAMERA_BRIDGE_KEY set on the backend")
    ap.add_argument("--all", action="store_true", help="Relay every IP camera, not only private-network ones")
    ap.add_argument("--fps", type=float, default=8.0, help="Frames per second while monitored (default 8)")
    ap.add_argument("--idle-fps", type=float, default=1.0, help="Frames per second while not monitored (default 1)")
    ap.add_argument("--width", type=int, default=960, help="Max frame width sent (default 960)")
    ap.add_argument("--quality", type=int, default=75, help="JPEG quality 50-95 (default 75)")
    ap.add_argument("--refresh", type=float, default=30.0, help="Seconds between station list refreshes")
    args = ap.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", datefmt="%H:%M:%S")
    if not args.server or not args.key:
        ap.error("--server and --key are required (or set CHEMSAFE_SERVER and CAMERA_BRIDGE_KEY)")
    server = args.server.rstrip("/")
    args.quality = max(50, min(args.quality, 95))

    relays: Dict[str, StationRelay] = {}
    stop = threading.Event()
    signal.signal(signal.SIGINT, lambda *_: stop.set())
    signal.signal(signal.SIGTERM, lambda *_: stop.set())

    log.info("Camera bridge started for %s", server)
    while not stop.is_set():
        try:
            stations = fetch_stations(server, args.key)
        except urllib.error.HTTPError as e:
            log.error("Backend answered %s: %s", e.code,
                      "wrong CAMERA_BRIDGE_KEY" if e.code == 401 else e.reason)
            stations = None
        except Exception as e:
            log.warning("Could not reach backend (%s)", e)
            stations = None

        if stations is not None:
            wanted = {s["id"]: s for s in stations if args.all or is_private_camera_url(s["camera_url"])}
            for sid in list(relays):
                if sid not in wanted or wanted[sid]["camera_url"] != relays[sid].station["camera_url"]:
                    relays.pop(sid).stop()  # removed, deactivated or URL edited
            for sid, s in wanted.items():
                if sid not in relays:
                    log.info("Relaying station %s (%s)", s.get("station_name") or sid, _safe(s["camera_url"]))
                    relays[sid] = StationRelay(server, args.key, s, args)
                    relays[sid].start()
            if not wanted:
                log.info("No stations to relay yet (add an IP camera station in the admin dashboard)")
        stop.wait(args.refresh)

    log.info("Stopping...")
    for r in relays.values():
        r.stop()
    for r in relays.values():
        r.join(timeout=5)
    return 0


if __name__ == "__main__":
    sys.exit(main())
