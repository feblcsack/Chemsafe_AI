# Camera bridge

Backend ChemSafe di Railway tidak bisa membuka kamera IP di jaringan lokal (alamat seperti `192.168.x.x`, `10.x.x.x` atau `*.local`). Bridge ini jalan di komputer yang satu jaringan dengan kamera. Bridge membaca kamera di sana, lalu mengirim frame ke backend lewat WebSocket keluar. Tidak perlu port forwarding, ngrok, atau IP publik.

```
Kamera IP ──LAN──▶ camera_bridge.py ──wss──▶ backend Railway ──▶ deteksi PPE, MJPEG, dashboard
```

## Menjalankan

Python 3.9 ke atas, di laptop, mini PC, atau Raspberry Pi yang satu jaringan dengan kamera:

```bash
cd camera-bridge
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python camera_bridge.py --server https://<backend>.up.railway.app --key <CAMERA_BRIDGE_KEY>
```

`CAMERA_BRIDGE_KEY` adalah variabel yang sama dengan yang diset di service backend Railway. Server dan key juga bisa diberikan lewat environment variable `CHEMSAFE_SERVER` dan `CAMERA_BRIDGE_KEY`.

Setelah itu, pakai dashboard seperti biasa:

1. Tambahkan monitoring station dengan URL kamera lokalnya, misalnya `rtsp://admin:pass@192.168.1.64:554/Streaming/Channels/101`.
2. Bridge mengambil daftar station setiap 30 detik, lalu mulai me-relay station baru dengan sendirinya.
3. Klik Start Monitoring. Video dan deteksi muncul seperti kamera biasa.

## Perilaku

- Hanya kamera beralamat privat yang di-relay. Pakai `--all` untuk me-relay semua kamera IP.
- Saat station sedang dimonitor, bridge mengirim 8 fps (`--fps`). Saat tidak dimonitor, hanya 1 fps (`--idle-fps`), supaya hemat upload.
- Frame diperkecil ke lebar 960 px dengan kualitas JPEG 75 (`--width`, `--quality`). Satu kamera butuh upload sekitar 2–4 Mbps saat dimonitor.
- Kalau kamera atau internet putus, bridge mencoba menyambung lagi dengan sendirinya. Station yang dihapus, dinonaktifkan, atau diganti URL-nya ikut menyesuaikan.
- Bridge harus tetap jalan selama demo. Kalau laptop tidur, video berhenti, dan dashboard menampilkan kamera sebagai tidak terhubung.

## Backend

| Variabel | Arti |
|---|---|
| `CAMERA_BRIDGE_KEY` | Secret bersama. Kalau kosong, bridge dinonaktifkan. |
| `CAMERA_BRIDGE_ORG_ID` | Opsional. Membatasi key ke station milik satu organisasi. |
| `CAMERA_RELAY_MODE` | `auto` (bawaan): di Railway, kamera privat menunggu bridge, sedangkan di lokal dibaca langsung. `always`: semua kamera lewat bridge. `never`: backend selalu membaca kamera sendiri. |

`GET /camera/monitoring-status` menunjukkan sumber frame tiap station di field `source`: `direct`, `bridge`, atau `waiting_for_bridge`.
