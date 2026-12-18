# Backend Implementation Plan — SPPG Ciomas Pagelaran 2

- **Arsitektur:** Layered Modular Monolith (Express.js + MySQL 8+ via `mysql2/promise`, tanpa ORM)
- **Strategi Eksekusi:** **Phase-Gated Delivery** (wajib berhenti, verifikasi, dan meminta persetujuan user di akhir setiap fase sebelum melanjutkan ke fase berikutnya)
- **Referensi Utama:** `sot_backend/docs/prd.md`, `sot_backend/docs/API_SPECH.md`, `sot_backend/database/demoData.sql`, `sot_backend/agent.md`

---

## 1. Struktur Arsitektur Folder Backend (`backend/`)

Kode aplikasi backend akan dibangun secara terpisah dan bersih di dalam folder `backend/` (bersebelahan dengan frontend React + Vite):

```text
backend/
├── .env.example
├── package.json
├── src/
│   ├── app.js                          # Inisialisasi Express app, global middleware, mounting /api/v1 routes
│   ├── server.js                       # Entry point HTTP server + graceful shutdown pool MySQL
│   ├── config/
│   │   ├── env.js                      # Validasi & pembacaan environment variables (.env)
│   │   └── db.js                       # Konfigurasi mysql2/promise connection pool (+07:00 WIB)
│   ├── middleware/
│   │   ├── authMiddleware.js           # Verifikasi JWT Bearer Token untuk route /admin
│   │   ├── validateMiddleware.js       # Validasi payload/query request terpusat
│   │   ├── notFoundMiddleware.js       # Handler 404 dengan standard response envelope
│   │   └── errorMiddleware.js          # Global error handler (mapping MySQL & AppError)
│   ├── utils/
│   │   ├── AppError.js                 # Custom error class dengan statusCode & errorCode
│   │   ├── response.js                 # Helper standard response envelope ({ success, message, data, meta })
│   │   ├── haversine.js                # Perhitungan jarak GPS (meter) terhadap titik pusat SPPG
│   │   ├── dateTime.js                 # Helper tanggal & waktu operasional WIB (Asia/Jakarta)
│   │   └── csvExporter.js              # Generator CSV UTF-8 BOM tepat 5 kolom inti A4
│   ├── repositories/                   # LAYER DATA (Pure SQL parameterized query via mysql2/promise)
│   │   ├── healthRepository.js
│   │   ├── authRepository.js
│   │   ├── staffRepository.js
│   │   ├── unitRepository.js
│   │   ├── geofenceRepository.js
│   │   ├── attendanceRepository.js
│   │   └── reportRepository.js
│   ├── services/                       # LAYER BISNIS (Aturan domain, transaksi SQL, Haversine, JWT)
│   │   ├── healthService.js
│   │   ├── authService.js
│   │   ├── staffService.js
│   │   ├── unitService.js
│   │   ├── geofenceService.js
│   │   ├── attendanceService.js
│   │   └── reportService.js
│   ├── controllers/                    # LAYER HTTP (Parsing req, panggil service, kirim envelope res)
│   │   ├── healthController.js
│   │   ├── authController.js
│   │   ├── staffController.js
│   │   ├── unitController.js
│   │   ├── geofenceController.js
│   │   ├── attendanceController.js
│   │   └── reportController.js
│   └── routes/                         # LAYER ROUTING (/api/v1/*)
│       ├── index.js                    # Aggregator semua sub-router
│       ├── healthRoutes.js
│       ├── authRoutes.js
│       ├── publicRoutes.js
│       ├── dashboardRoutes.js
│       ├── staffRoutes.js
│       ├── unitRoutes.js
│       ├── geofenceRoutes.js
│       ├── attendanceRoutes.js
│       └── reportRoutes.js
└── scripts/
    └── seedAdminPasswords.js           # Utilitas opsional sinkronisasi bcryptjs hash akun admin demo
```

---

## 2. Roadmap Implementasi Phase-Gated

### Phase 0 — SOT Approval & Architecture Freeze *(Fase Saat Ini)*
- **Tujuan:** Menetapkan seluruh dokumen Source of Truth (`demoData.sql`, `prd.md`, `implementation_plan.md`, `API_SPECH.md`, `agent.md`, dan `EXECUTION_PROMPT_BACKEND_PHASE_1.md`).
- **Deliverables:** 6 file SOT lengkap di `sot_backend/` dan root workspace.
- **Gate:** Tidak ada kode `backend/src/*.js` atau `backend/package.json` yang ditulis sebelum seluruh dokumen SOT disetujui oleh user.

---

### Phase 1 — Project Foundation, Modular Scaffolding & Database Pool
- **Tujuan:** Membangun fondasi proyek Express.js, koneksi pool MySQL (`mysql2/promise`), middleware dasar, utilitas respons/error, dan endpoint health check.
- **Lingkup Pekerjaan:**
  1. Inisialisasi `backend/package.json` (`express`, `mysql2`, `dotenv`, `cors`, `helmet`, `bcryptjs`, `jsonwebtoken`, `morgan`, `express-rate-limit`).
  2. Buat `backend/.env.example` dan `src/config/env.js`.
  3. Buat `src/config/db.js` dengan `mysql2/promise` (`createPool`, `timezone: '+07:00'`, `decimalNumbers: true`).
  4. Buat kerangka seluruh folder modular (`config/`, `middleware/`, `repositories/`, `services/`, `controllers/`, `routes/`, `utils/`).
  5. Implementasikan `utils/AppError.js`, `utils/response.js`, `middleware/notFoundMiddleware.js`, `middleware/errorMiddleware.js`.
  6. Implementasikan `GET /api/v1/health` (full layered: `healthRoutes` → `healthController` → `healthService` → `healthRepository` yang menjalankan `SELECT 1 AS db_ok`).
  7. Pastikan `sot_backend/database/demoData.sql` siap dijalankan tanpa error di MySQL 8+.
- **Verifikasi Phase 1:**
  - Server berjalan pada `PORT` konfigurasi tanpa crash.
  - `GET /api/v1/health` mengembalikan HTTP `200` dengan `data.database: "connected"` (atau pesan terstruktur jika DB belum aktif).
  - Route tak dikenal mengembalikan HTTP `404` dalam format standard response envelope.
- **Gate:** Berhenti dan minta approval user sebelum lanjut ke Phase 2.

---

### Phase 2 — Authentication (JWT) & Monitoring Dashboard
- **Tujuan:** Mengaktifkan login admin berbasis database + bcrypt + JWT, middleware proteksi route, dan endpoint monitoring dashboard harian.
- **Lingkup Pekerjaan:**
  1. Buat skrip `scripts/seedAdminPasswords.js` agar hash password akun demo (`admin`, `admin.sppg`, `koordinator`) valid 100% dengan `bcryptjs`.
  2. Implementasikan `authRepository`, `authService`, `authController`, `authRoutes`:
     - `POST /api/v1/auth/login` (dengan rate limiter + dukungan `remember_me`)
     - `GET /api/v1/auth/me`
     - `POST /api/v1/auth/logout`
  3. Implementasikan `middleware/authMiddleware.js` (Bearer JWT verification).
  4. Implementasikan `GET /api/v1/dashboard/monitoring` untuk 4 KPI Card (`total_permanent_staff`, `on_time_count`, `late_count`, `backup_exception_total`) dan daftar `Log Riwayat Presensi Hari Ini` dengan filter `date`, `search`, dan `unit`.
- **Verifikasi Phase 2:**
  - Login dengan `admin` / `admin123` mengembalikan JWT valid; kredensial salah mengembalikan `401`.
  - Akses `/api/v1/dashboard/monitoring` tanpa token mengembalikan `401`; dengan token valid mengembalikan angka KPI & 7 log demo tanggal `2026-11-25`.
- **Gate:** Berhenti dan minta approval user sebelum lanjut ke Phase 3.

---

### Phase 3 — Master Data Pegawai & Unit & Jam Kerja
- **Tujuan:** Menyediakan CRUD lengkap Master Pegawai (tanpa NIP) dan Master Unit & Jam Kerja dengan sinkronisasi jumlah staf dinamis.
- **Lingkup Pekerjaan:**
  1. Implementasikan modul **Staff** (`staffRepository`, `staffService`, `staffController`, `staffRoutes`):
     - `GET /api/v1/staff` (filter, paginasi, summary 3 kartu atas)
     - `POST /api/v1/staff` (validasi `unit_id` & `full_name`)
     - `PUT /api/v1/staff/:id` (transaksi update nama/unit)
     - `DELETE /api/v1/staff/:id`
  2. Implementasikan modul **Work Units** (`unitRepository`, `unitService`, `unitController`, `unitRoutes`):
     - `GET /api/v1/units` (filter `search`, tab `Semua` / `Operasional Tim` / `Mandiri`, hitung staf dinamis via `LEFT JOIN staff_members`)
     - `POST /api/v1/units`, `PUT /api/v1/units/:id`, `DELETE /api/v1/units/:id` (transaksi sinkronisasi `unit_label` jika nama unit berubah).
- **Verifikasi Phase 3:**
  - Uji seluruh operasi CRUD `staff` dan `units`, validasi duplikasi `unit_name` (`409`), dan pastikan tidak ada field NIP pada payload respons.
- **Gate:** Berhenti dan minta approval user sebelum lanjut ke Phase 4.

---

### Phase 4 — Core Attendance Logic, Geofence & Backup/Exception
- **Tujuan:** Mengimplementasikan logika inti presensi mandiri HP staf (validasi Haversine geofence + penentuan tepat waktu/terlambat), pencatatan staf Backup & Sakit/Izin, serta pengaturan Titik Lokasi.
- **Lingkup Pekerjaan:**
  1. Implementasikan `utils/haversine.js` dan `utils/dateTime.js` (WIB).
  2. Implementasikan modul **Geofence** (`GET /api/v1/geofence`, `PUT /api/v1/geofence`, `POST /api/v1/geofence/reset`).
  3. Implementasikan endpoint publik `GET /api/v1/public/attendance-bootstrap` dan `POST /api/v1/attendance/check`:
     - Validasi radius GPS (tolak `422 OUT_OF_GEOFENCE` jika di luar radius saat aktif).
     - Transaksi SQL untuk presensi **Masuk** (cek duplikasi harian + bandingkan dengan `work_units.check_in_schedule`) dan **Pulang** (update `check_out_at`).
  4. Implementasikan pencatatan admin:
     - `POST /api/v1/attendance/backup` (transaksional, verifikasi `replaced_staff_id`).
     - `POST /api/v1/attendance/exception` (`Sakit` / `Izin`).
     - `DELETE /api/v1/attendance/:id`.
- **Verifikasi Phase 4:**
  - Uji presensi di dalam radius (`<= 50m`) berhasil (`201`) dan di luar radius (`> 50m`) ditolak (`422`).
  - Uji presensi Pulang memperbarui log hari yang sama.
  - Uji input Backup & Sakit/Izin langsung tercermin di `/api/v1/dashboard/monitoring`.
- **Gate:** Berhenti dan minta approval user sebelum lanjut ke Phase 5.

---

### Phase 5 — Pelaporan, Rekapitulasi A4 & Ekspor CSV
- **Tujuan:** Menyediakan analitik rekapitulasi multi-periode dan unduhan CSV 5 kolom inti siap cetak A4.
- **Lingkup Pekerjaan:**
  1. Implementasikan `reportRepository`, `reportService`, `reportController`, `reportRoutes`, dan `utils/csvExporter.js`.
  2. `GET /api/v1/reports/attendance` dengan filter periode (`bulan_ini`, `minggu_ini`, `bulan_lalu`, `custom`), `unit`, `status`, `search`, paginasi, dan mode `all=true` untuk cetak A4.
  3. `GET /api/v1/reports/attendance/export.csv` (UTF-8 BOM, tepat 5 kolom: `NO,NAMA PEGAWAI,TANGGAL,UNIT,MASUK - PULANG`).
- **Verifikasi Phase 5:**
  - Filter periode/unit/status menghasilkan metrik dan baris yang akurat terhadap 27 baris seed data.
  - File CSV terbuka rapi di Microsoft Excel dengan 5 kolom inti dan tanpa NIP/Rupiah.
- **Gate:** Berhenti dan minta approval user sebelum lanjut ke Phase 6.

---

### Phase 6 — Final Verification & Integration Readiness
- **Tujuan:** Audit menyeluruh terhadap keamanan SQL, konsistensi API envelope, performa query, serta dokumentasi integrasi ke frontend React (`VITE_API_BASE_URL`).
- **Checklist Akhir:**
  - Audit seluruh `repositories/*.js`: 0 string interpolation pada query SQL, 100% `execute(sql, params)`.
  - Audit seluruh respons JSON cocok 100% dengan `sot_backend/docs/API_SPECH.md`.
  - Uji end-to-end seluruh skenario utama dari `prd.md` (FR-01 s.d. FR-09).
  - Siapkan panduan penghubungan frontend React + Vite ke endpoint backend `/api/v1/*`.
