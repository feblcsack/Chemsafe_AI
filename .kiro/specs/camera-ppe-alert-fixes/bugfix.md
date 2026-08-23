# Bugfix Requirements Document

## Introduction

Empat bug terpisah ditemukan pada sistem monitoring kamera PPE ChemSafe. Bug-bug ini mencegah kamera IP terhubung, menyembunyikan station kamera yang sudah dikonfigurasi dari live monitoring, menyebabkan lag/jitter pada overlay deteksi, dan memblokir pengiriman safety alert ke pekerja. Keempat bug ini berdampak langsung pada keselamatan kerja karena menghalangi admin memantau kepatuhan PPE secara real-time dan memberi peringatan kepada pekerja yang tidak patuh.

## Bug Analysis

### Current Behavior (Defect)

**Bug 1 — Camera Connection Error (OpenCV IP Camera)**

1.1 WHEN `camera_url` berupa HTTP stream dari Android IP Webcam app (misal `http://172.20.10.3:8080/video`) maka sistem MENGALAMI error "Connection refused" atau "Operation timed out" karena `cv2.VideoCapture()` dipanggil dari thread sinkron di dalam `asyncio.to_thread` tanpa timeout, sehingga loop event tersumbat selama koneksi gagal

1.2 WHEN `camera_url` tidak dapat dijangkau (kamera mati atau di jaringan berbeda) maka sistem MENCOBA reconnect tanpa backoff, menyebabkan banjir log error dan konsumsi CPU tinggi pada loop `monitor_camera_station`

1.3 WHEN `start-monitoring` dipanggil, `camera_url` diambil dari database, dan kolom `camera_type = 'device'` mengindikasikan kamera perangkat (bukan IP), maka sistem TETAP mencoba membuka URL yang kosong/null dengan OpenCV, menghasilkan error `NoneType` yang membuat task crash tanpa notifikasi

**Bug 2 — Station Kamera Tidak Tampil di Live Monitoring**

2.1 WHEN admin membuka `AdminLiveMonitoring` dan tidak ada pekerja yang check-in di zona manapun, maka sistem TIDAK memuat station monitoring sama sekali karena query ke `monitoring_stations` difilter dengan `zoneIds` yang diambil dari `formattedWorkers.map(w => w.zone_id)` — jika daftar pekerja kosong, filter `.in("zone_id", [])` menghasilkan set kosong

2.2 WHEN station baru ditambahkan via `MonitoringStationSetup` dan admin beralih ke tab live monitoring, maka sistem TIDAK menampilkan station tersebut karena data station hanya di-refresh saat `loadMonitoringData()` dipanggil, dan tidak ada mekanisme invalidasi cache atau polling otomatis antar tab

2.3 WHEN kolom `camera_type`, `camera_device_id`, dan `camera_device_label` belum ditambahkan ke tabel `monitoring_stations` di Supabase (migrasi `ADD_CAMERA_COLUMNS.sql` belum dijalankan), maka sistem MENGEMBALIKAN `null` untuk kolom-kolom tersebut sehingga kondisi `station.camera_type === "device"` selalu `false` dan `DeviceCameraStream` tidak pernah dirender

**Bug 3 — PPE Live Monitoring Lag & Jitter**

3.1 WHEN `DeviceCameraStream` mengirim frame ke backend setiap 1 detik, maka sistem MENAMPILKAN jitter visual karena posisi bounding box langsung melompat ke koordinat baru setiap detik, meskipun ada logika interpolasi lerp, karena `smoothingFactor = 0.2` terlalu kecil untuk siklus animasi 1 detik

3.2 WHEN `drawSmoothedOverlay()` dipanggil dalam animation loop `requestAnimationFrame`, maka sistem MENGUBAH `canvas.width` dan `canvas.height` setiap frame (karena `canvas.getBoundingClientRect()` dipanggil ulang), yang menyebabkan canvas di-reset dan re-render lengkap di setiap frame (~60x/detik), menguras CPU secara tidak perlu

3.3 WHEN `startFrameCapture()` mengirim frame gambar ke endpoint `/camera/detect-frame` via HTTP POST, maka sistem MENGALAMI latency tambahan akibat overhead handshake HTTP per-frame dibandingkan koneksi WebSocket persisten yang sudah tersedia di `/ppe/stream`

3.4 WHEN `CameraPPEOverlay` melakukan polling ke `/camera/station/{id}/latest` setiap 3 detik, maka sistem MENAMPILKAN deteksi yang sudah usang karena monitoring backend tidak berjalan (station tidak di-`start-monitoring`) sehingga endpoint mengembalikan 404 setiap saat

**Bug 4 — Send Safety Alert Tidak Terkirim**

4.1 WHEN admin menekan tombol "Send alert" di `AdminLiveMonitoring`, maka sistem GAGAL menyisipkan baris ke tabel `worker_alerts` karena RLS policy `worker_alerts_admin_all` mensyaratkan `p.role = 'admin'` tapi admin memanggil Supabase client-side dengan JWT pengguna, dan policy tidak memeriksa `org_id` sehingga bisa menolak insert jika sesi JWT tidak memiliki klaim yang diharapkan

4.2 WHEN `sendAlert()` dipanggil dengan `sent_by: context.user?.id`, maka sistem TIDAK MEMUNCULKAN feedback error yang berarti ketika insert gagal karena hanya melakukan `alert("Failed to send alert")` tanpa log detail error ke konsol pengguna, membuat debugging sulit

4.3 WHEN pekerja berada di zona yang dimonitor dan alert berhasil disisipkan ke `worker_alerts`, maka sistem TIDAK MENAMPILKAN notifikasi real-time di dashboard pekerja karena tidak ada Supabase realtime subscription ke tabel `worker_alerts` pada sisi pekerja

---

### Expected Behavior (Correct)

**Bug 1 — Camera Connection Error**

2.1 WHEN `camera_url` adalah HTTP/RTSP stream dari kamera IP, maka sistem SHALL mencoba koneksi dengan timeout eksplisit (≤5 detik) menggunakan parameter `cv2.CAP_PROP_OPEN_TIMEOUT_MSEC` sebelum mengembalikan `False`

2.2 WHEN koneksi kamera gagal, maka sistem SHALL menggunakan exponential backoff (mulai 2 detik, maksimal 30 detik) sebelum mencoba reconnect, dan SHALL mencatat satu log error per kegagalan tanpa flooding

2.3 WHEN `start-monitoring` dipanggil dan sebuah station memiliki `camera_type = 'device'` (tanpa `camera_url`), maka sistem SHALL melewati station tersebut dan SHALL mengembalikan pesan informatif bahwa station tersebut dikecualikan karena merupakan kamera perangkat yang dikelola di browser

**Bug 2 — Station Kamera Tidak Tampil di Live Monitoring**

2.4 WHEN `loadMonitoringData()` dipanggil di `AdminLiveMonitoring`, maka sistem SHALL memuat semua monitoring station berdasarkan `org_id` admin secara langsung dari tabel `monitoring_stations` melalui join `zones.org_id`, tidak bergantung pada apakah ada pekerja yang aktif check-in

2.5 WHEN admin membuka tab live monitoring setelah menambahkan station baru, maka sistem SHALL menampilkan station terbaru karena query station tidak bergantung pada state pekerja aktif

2.6 WHEN kolom `camera_type`, `camera_device_id`, dan `camera_device_label` ada di tabel `monitoring_stations`, maka sistem SHALL merender `DeviceCameraStream` untuk station dengan `camera_type = 'device'` dan `camera_device_id` tidak null

**Bug 3 — PPE Lag & Jitter**

2.7 WHEN bounding box baru diterima dari backend, maka sistem SHALL menginterpolasi posisi secara smooth dengan `smoothingFactor` adaptif (≥0.3) dan SHALL menghindari reset canvas setiap frame dengan hanya mengubah dimensi canvas jika ukuran container berubah

2.8 WHEN `DeviceCameraStream` aktif, maka sistem SHALL menggunakan koneksi WebSocket persisten ke `/ppe/stream/{workerId}/{zoneId}` untuk mengirim frame, menggantikan polling HTTP POST per-frame ke `/camera/detect-frame`, sehingga latency round-trip berkurang

2.9 WHEN tab browser tidak aktif (hidden), maka sistem SHALL menghentikan pengiriman frame dan menghentikan animation loop untuk menghemat CPU dan bandwidth

**Bug 4 — Send Safety Alert**

2.10 WHEN admin menekan "Send alert" dengan worker dipilih dan pesan diisi, maka sistem SHALL berhasil menyisipkan baris ke `worker_alerts` menggunakan service-role key di backend (bukan Supabase client-side dengan JWT), menghindari batasan RLS

2.11 WHEN insert alert gagal, maka sistem SHALL menampilkan pesan error spesifik termasuk kode error Supabase dan detail yang dapat membantu debugging

2.12 WHEN alert berhasil disimpan ke `worker_alerts`, maka sistem SHALL menampilkan notifikasi real-time di dashboard pekerja yang relevan melalui Supabase realtime subscription

---

### Unchanged Behavior (Regression Prevention)

3.1 WHEN station monitoring memiliki `camera_type = 'ip_camera'` dan `camera_url` yang valid serta dapat dijangkau, maka sistem SHALL CONTINUE TO menjalankan `CameraStreamReader` dengan OpenCV dan mengalirkan frame ke endpoint `/camera/station/{id}/mjpeg`

3.2 WHEN `DeviceCameraStream` meminta akses kamera dengan `deviceId` tertentu, maka sistem SHALL CONTINUE TO memanggil `getUserMedia` dengan constraints yang sama dan menampilkan stream video lokal di elemen `<video>`

3.3 WHEN PPELiveMonitor (worker-side) mengirim frame via WebSocket ke `/ppe/stream/{workerId}/{zoneId}`, maka sistem SHALL CONTINUE TO memproses frame, mengembalikan hasil deteksi JSON, dan mencatat status compliance ke `ppe_events` hanya pada perubahan status

3.4 WHEN admin mengelola station melalui `MonitoringStationSetup` (tambah, edit, hapus, toggle status), maka sistem SHALL CONTINUE TO menyimpan perubahan ke tabel `monitoring_stations` di Supabase tanpa perubahan pada alur CRUD

3.5 WHEN backend `/ppe/stream` WebSocket menerima frame lebih cepat dari `MIN_FRAME_INTERVAL_S` (0.5 detik), maka sistem SHALL CONTINUE TO membuang frame berlebih untuk mencegah overload CPU

3.6 WHEN `CameraPPEOverlay` digunakan untuk kamera IP yang sedang dimonitor oleh backend (monitoring aktif), maka sistem SHALL CONTINUE TO menampilkan overlay bounding box berdasarkan polling ke `/camera/station/{id}/latest` setiap 3 detik

3.7 WHEN zona memiliki `required_ppe` yang dikonfigurasi, maka sistem SHALL CONTINUE TO meneruskan daftar tersebut ke `ppe_engine.detect()` dan menghitung violations berdasarkan PPE yang dibutuhkan namun tidak terdeteksi

---

## Bug Condition Pseudocode

### Bug 1 — Camera Connection

```pascal
FUNCTION isBugCondition_B1(X)
  INPUT: X of type CameraMonitorStartRequest
  OUTPUT: boolean
  RETURN X.camera_url IS NOT NULL
    AND (X.camera_url IS unreachable OR X.camera_type = 'device')
END FUNCTION

// Fix Checking
FOR ALL X WHERE isBugCondition_B1(X) DO
  result ← startMonitoring'(X)
  ASSERT result does NOT hang event loop
  ASSERT result does NOT crash asyncio task
  ASSERT result.skipped_device_stations >= 0
END FOR

// Preservation Checking
FOR ALL X WHERE NOT isBugCondition_B1(X) DO
  ASSERT startMonitoring'(X) = startMonitoring(X)
END FOR
```

### Bug 2 — Station Loading

```pascal
FUNCTION isBugCondition_B2(X)
  INPUT: X of type AdminMonitoringPageLoad
  OUTPUT: boolean
  RETURN X.active_workers_in_zones = 0
    OR X.camera_columns_migrated = false
END FUNCTION

// Fix Checking
FOR ALL X WHERE isBugCondition_B2(X) DO
  result ← loadMonitoringData'(X)
  ASSERT result.stations.length = X.total_org_stations
END FOR
```

### Bug 3 — Lag & Jitter

```pascal
FUNCTION isBugCondition_B3(X)
  INPUT: X of type PPEStreamFrame
  OUTPUT: boolean
  RETURN X.transport = 'http_post_per_frame'
    OR X.canvas_resized_every_frame = true
END FUNCTION

// Fix Checking
FOR ALL X WHERE isBugCondition_B3(X) DO
  result ← renderDetectionOverlay'(X)
  ASSERT result.canvas_resize_count <= 1 per_container_size_change
  ASSERT result.transport IN ('websocket')
END FOR
```

### Bug 4 — Alert Not Sent

```pascal
FUNCTION isBugCondition_B4(X)
  INPUT: X of type SendAlertRequest
  OUTPUT: boolean
  RETURN X.insert_path = 'client_side_with_rls'
    AND X.worker_alert_rls_blocks_insert = true
END FUNCTION

// Fix Checking
FOR ALL X WHERE isBugCondition_B4(X) DO
  result ← sendAlert'(X)
  ASSERT result.inserted = true
  ASSERT result.worker_receives_realtime_notification = true
END FOR
```
