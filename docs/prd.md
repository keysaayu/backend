# Product Requirements Document (PRD) — Backend Sistem Presensi SPPG Ciomas Pagelaran 2

- **Dokumen:** Source of Truth (SOT) Backend — PRD
- **Versi:** 1.0.0
- **Tanggal:** 4 Desember 2026
- **Tech Stack:** Node.js + Express.js + MySQL 8+ (`mysql2/promise`, pure SQL tanpa ORM)
- **Basis Data Referensi:** `sot_backend/database/demoData.sql`

---

## 1. Product Vision

Membangun layanan backend REST API yang andal, cepat, aman, dan terstruktur untuk **Sistem Presensi Digital & Monitoring Operasional Satuan Pelayanan Pemenuhan Gizi (SPPG) Ciomas Pagelaran 2** (Badan Gizi Nasional RI). Backend ini menggantikan penyimpanan sementara berbasis `localStorage` pada frontend React + Vite menjadi penyimpanan terpusat berbasis MySQL 8+, dengan validasi *geofence* GPS di sisi server, autentikasi admin berbasis JWT, serta rekapitulasi pelaporan resmi siap cetak A4 dan ekspor CSV.

---

## 2. Problem Statement

Saat ini prototipe frontend SPPG Presensi menyimpan seluruh data master pegawai, jadwal unit kerja, log presensi harian, dan konfigurasi *geofence* di `localStorage` browser perangkat masing-masing. Hal ini menimbulkan beberapa kendala operasional kritis:

1. **Data Tidak Tersinkronisasi Antar Perangkat:** Presensi yang dicatat melalui layar HP staf (`/`) tidak masuk secara real-time ke dashboard admin (`/admin`) yang dibuka di perangkat berbeda.
2. **Validasi Geofence Rentan Dimanipulasi:** Validasi radius lokasi (50 meter dari titik pusat SPPG) masih dijalankan di sisi klien tanpa verifikasi koordinat Haversine di sisi server.
3. **Autentikasi Admin Masih Hardcoded:** Kredensial admin masih berada di kode frontend dan belum divalidasi dengan hash kata sandi (`bcrypt`) maupun token JWT dari server.
4. **Rekapitulasi & Audit Historis Terbatas:** Data riwayat pelaporan rentan hilang saat cache browser dibersihkan dan belum mendukung kueri rentang tanggal yang persisten.

---

## 3. Goals & Non-Goals

### Goals
- Menyediakan REST API berversi (`/api/v1/*`) dengan format respons standar dan konsisten untuk seluruh halaman frontend (`/` dan `/admin`).
- Memvalidasi jarak lokasi GPS staf terhadap titik koordinat kantor SPPG menggunakan rumus **Haversine** di server berdasarkan konfigurasi aktif pada `geofence_settings`.
- Menentukan status ketepatan waktu (`Tepat Waktu` / `Terlambat`) secara otomatis berdasarkan jadwal masuk unit kerja pada tabel `work_units`.
- Menyediakan fitur pengelolaan **Staff Backup (Pengganti)** dan **Pengecualian (Sakit / Izin Resmi)** secara transaksional.
- Menyediakan fitur CRUD **Master Data Pegawai** (tanpa NIP/ID pegawai) dan **Master Unit & Jam Kerja** (Operasional Tim & Fungsional/Mandiri).
- Menyediakan endpoint **Pelaporan & Rekap** dengan filter periode, unit, status, pencarian nama, ringkasan KPI, serta ekspor CSV 5 kolom inti (NO, NAMA PEGAWAI, TANGGAL, UNIT, MASUK - PULANG).

### Non-Goals
- **Tidak menggunakan ORM** (Prisma, Sequelize, TypeORM, Drizzle, dll.) — seluruh query ditulis eksplisit dengan `mysql2/promise` dan parameterized query (`?`).
- **Tidak mengelola penggajian/upah/nominal Rupiah** ataupun fitur "Pocokan" (seluruh istilah pengganti disatukan sebagai **Backup** tanpa nominal biaya).
- **Tidak menampilkan atau mewajibkan NIP / Kode ID Pegawai** pada antarmuka maupun payload API utama.
- **Tidak mencakup pengenalan wajah (face recognition) atau integrasi mesin fingerprint fisik** pada fase v1 ini.

---

## 4. Target Consumer & Actor

| Actor | Antarmuka Frontend | Hak Akses & Kebutuhan Utama |
| :--- | :--- | :--- |
| **Staf Tetap SPPG** | Layar HP Staf (`/`) | Melihat daftar staf aktif & konfigurasi geofence publik, memilih nama/unit kerja, melakukan presensi **Masuk** dan **Pulang** dengan koordinat GPS perangkat. |
| **Administrator SPPG** (`super_admin`, `admin`, `coordinator`) | Portal Admin (`/admin`) | Login dengan JWT, memantau KPI & Log Riwayat Presensi harian, mencatat Staf Backup dan Sakit/Izin, mengelola Master Pegawai, mengelola Unit & Jam Kerja, mengatur Titik Lokasi & Radius Geofence, serta memfilter/mengekspor Pelaporan & Rekap A4. |

---

## 5. Database Schema Overview

Skema basis data lengkap didefinisikan pada [`sot_backend/database/demoData.sql`](../database/demoData.sql) dan terdiri atas 5 tabel utama InnoDB (`utf8mb4_unicode_ci`):

| No | Nama Tabel | Peran Utama | Relasi Kunci |
| :--- | :--- | :--- | :--- |
| 1 | `admin_users` | Menyimpan akun admin (`admin`, `admin.sppg`, `koordinator`), hash password bcrypt, peran (`admin_role`), dan waktu login terakhir. | Direferensikan oleh `geofence_settings.updated_by_admin_id` & `attendance_logs.created_by_admin_id`. |
| 2 | `work_units` | Menyimpan 10 unit kerja (7 `Operasional Tim`, 3 `Fungsional / Mandiri`), jam masuk wajib (`check_in_schedule`), kebijakan jam pulang fleksibel (`Fleksibel (Selesai Tugas)`), dan kuota staf. | Direferensikan oleh `staff_members.unit_id` & `attendance_logs.unit_id`. |
| 3 | `staff_members` | Menyimpan Master Data Pegawai Tetap (5 staf awal tanpa kolom NIP), penempatan unit, dan status kepegawaian (`Aktif` / `Nonaktif`). | FK `unit_id -> work_units(id)`. Direferensikan oleh `attendance_logs.staff_id` & `replaced_staff_id`. |
| 4 | `geofence_settings` | Menyimpan konfigurasi tunggal titik koordinat pusat SPPG Ciomas Pagelaran 2 (`-6.598123`, `106.756890`), radius default `50` meter, dan sakelar `is_geofence_active`. | FK `updated_by_admin_id -> admin_users(id)`. |
| 5 | `attendance_logs` | Menyimpan seluruh transaksi presensi mandiri (`Tetap`), kehadiran pengganti (`Backup`), pengecualian (`Sakit`/`Izin`), deviasi GPS (meter), serta histori pelaporan A4. | FK `staff_id`, `replaced_staff_id -> staff_members(id)`, `unit_id -> work_units(id)`, `created_by_admin_id -> admin_users(id)`. |

> **Konvensi Status & Terminologi Resmi:**
> - `attendance_status`: `'Tepat Waktu'`, `'Terlambat'`, `'Backup'`, `'Sakit'`, `'Izin'` (selalu **Title Case**).
> - `record_category`: `'Tetap'`, `'Backup'`, `'Pengecualian'`.
> - `employment_status`: `'Aktif'`, `'Nonaktif'`.
> - `category_type` (unit): `'Operasional Tim'`, `'Fungsional / Mandiri'`.

---

## 6. Functional Requirements (FR)

### FR-01: Health Check & System Readiness
- Sistem menyediakan endpoint `GET /api/v1/health` untuk memverifikasi status server Express.js dan konektivitas aktif ke MySQL pool (`SELECT 1`).

### FR-02: Autentikasi Admin & Manajemen Sesi JWT
- Admin login melalui `POST /api/v1/auth/login` dengan `username`, `password`, dan opsi opsional `remember_me` (`boolean`).
- Password diverifikasi menggunakan `bcryptjs.compare` terhadap `admin_users.password_hash`.
- Jika valid, server menerbitkan **JWT Bearer Token** (`expiresIn`: 8 jam untuk mode standar atau 7 hari untuk mode `remember_me`), memperbarui `last_login_at`, dan mengembalikan profil admin (tanpa `password_hash`).
- Endpoint `GET /api/v1/auth/me` memvalidasi token aktif; `POST /api/v1/auth/logout` mengonfirmasi penghentian sesi di sisi klien.

### FR-03: Presensi Mandiri Staf (Halaman `/`)
- Endpoint publik `GET /api/v1/public/attendance-bootstrap` menyediakan daftar staf aktif (`id`, `full_name`, `unit_id`, `unit_label`) dan parameter geofence aktif (`location_name`, `latitude`, `longitude`, `radius_meters`, `is_geofence_active`) untuk halaman HP staf tanpa memerlukan login admin.
- Endpoint publik `POST /api/v1/attendance/check` mencatat presensi **Masuk** (`attendance_type = 'Masuk'`) atau **Pulang** (`attendance_type = 'Pulang'`):
  - Menghitung jarak koordinat perangkat ke koordinat kantor (`geofence_settings`) dengan rumus **Haversine** (satuan meter, 1 desimal).
  - Jika `is_geofence_active = 1` dan jarak melebihi `radius_meters`, server menolak transaksi dengan HTTP `422 Unprocessable Entity` (`OUT_OF_GEOFENCE`).
  - Pada presensi **Masuk**: mencegah duplikasi presensi masuk di tanggal yang sama untuk staf yang sama; membandingkan jam masuk server (WIB / `Asia/Jakarta`) terhadap `work_units.check_in_schedule` untuk menetapkan status `'Tepat Waktu'` atau `'Terlambat'`.
  - Pada presensi **Pulang**: memperbarui kolom `check_out_at` pada log hari ini milik staf tersebut (kebijakan `Fleksibel (Selesai Tugas)` tanpa penalti pulang), atau menolak jika staf belum mencatat presensi Masuk hari ini.

### FR-04: Monitoring Dashboard & Log Riwayat Presensi Harian
- Endpoint `GET /api/v1/dashboard/monitoring` mengembalikan:
  - **4 KPI Card Harian:** `total_permanent_staff`, `on_time_count`, `late_count`, `backup_exception_total` (rincian `backup_count` & `exception_count`).
  - **Daftar Log Presensi Harian** dengan dukungan query filter `date` (default hari ini WIB), `search` (nama pegawai), dan `unit` (nama/ID unit).
- Endpoint `DELETE /api/v1/attendance/:id` menghapus baris log presensi tertentu dengan respons 404 jika ID tidak ditemukan.

### FR-05: Pengelolaan Staf Backup & Pengecualian (Sakit / Izin Resmi)
- Endpoint `POST /api/v1/attendance/backup` mencatat kehadiran staf pengganti:
  - Input: `backup_name`, `replaced_staff_id`, `unit_id` (atau `unit_name`), opsional `attendance_date`, `check_in_at`, `check_out_at`.
  - Memvalidasi bahwa `replaced_staff_id` ada di `staff_members`.
  - Menyimpan log dengan `is_backup = 1`, `record_category = 'Backup'`, `attendance_status = 'Backup'`, dan `notes = 'Pengganti <Nama Staf Tetap>'`.
- Endpoint `POST /api/v1/attendance/exception` mencatat ketidakhadiran staf tetap:
  - Input: `staff_id`, `exception_type` (`'Sakit'` atau `'Izin'`), `exception_reason`, opsional `attendance_date`.
  - Menyimpan log dengan `record_category = 'Pengecualian'`, `attendance_status` (`'Sakit'` atau `'Izin'`), `check_in_at = NULL`, `check_out_at = NULL`.

### FR-06: Master Data Pegawai (CRUD Tanpa NIP)
- Endpoint `GET /api/v1/staff` mendukung filter `search`, `unit_id` / `unit_label`, `status`, dan paginasi (`page`, `limit`), sekaligus mengembalikan statistik ringkas (`total_registered`, `active_shift_today`, `total_units_assigned`).
- Endpoint `POST /api/v1/staff`, `PUT /api/v1/staff/:id`, dan `DELETE /api/v1/staff/:id` untuk menambah, memperbarui, dan menghapus/menonaktifkan pegawai secara aman dengan validasi keberadaan `unit_id`.

### FR-07: Master Data Unit & Jam Kerja (CRUD)
- Endpoint `GET /api/v1/units` mendukung filter `search` dan `category` (`Semua`, `Operasional Tim`, `Mandiri` / `Fungsional / Mandiri`), disertai ringkasan metrik (`total_units`, `team_units_count`, `independent_units_count`, `total_registered_staff`) serta perhitungan dinamis jumlah staf aktif per unit (`registered_staff_count`).
- Endpoint `POST /api/v1/units`, `PUT /api/v1/units/:id`, dan `DELETE /api/v1/units/:id` untuk mengelola aturan unit kerja (termasuk validasi unik `unit_name` dan format `HH:mm` / `HH:mm:ss` pada `check_in_schedule`).

### FR-08: Pengaturan Titik Lokasi Kantor & Batas Geofence
- Endpoint `GET /api/v1/geofence` mengambil konfigurasi lokasi aktif (`location_name`, `office_address`, `latitude`, `longitude`, `radius_meters`, `is_geofence_active`).
- Endpoint `PUT /api/v1/geofence` memperbarui koordinat (`latitude` antara `-90..90`, `longitude` antara `-180..180`), radius (`10..300` meter), alamat, nama lokasi, dan sakelar aktif geofence.
- Endpoint `POST /api/v1/geofence/reset` mengembalikan konfigurasi ke titik bawaan resmi **SPPG Ciomas Pagelaran 2** (`-6.598123`, `106.756890`, radius `50` meter, aktif).

### FR-09: Pelaporan, Rekapitulasi A4 & Ekspor CSV
- Endpoint `GET /api/v1/reports/attendance` mendukung filter `period` (`bulan_ini`, `minggu_ini`, `bulan_lalu`, `custom`), `start_date`, `end_date`, `unit`, `status` (`Semua`, `Tepat Waktu`, `Terlambat`, `Backup`, `Sakit`, `Izin`, `Backup / Izin`), `search`, serta paginasi (`page`, `limit`, atau `all=true` untuk cetak A4).
- Mengembalikan ringkasan metrik akumulatif (`total_attendance`, `on_time_count`, `on_time_percentage`, `late_count`, `backup_count`) serta daftar baris 5 kolom inti (`no`, `staff_name`, `is_backup`, `attendance_date`, `unit_short_name`, `check_in_pulang_display`).
- Endpoint `GET /api/v1/reports/attendance/export.csv` menghasilkan file CSV UTF-8 BOM (`Content-Type: text/csv; charset=utf-8`) dengan tepat 5 kolom inti (`NO,NAMA PEGAWAI,TANGGAL,UNIT,MASUK - PULANG`).

---

## 7. Non-Functional Requirements (NFR)

1. **Keamanan SQL (Zero SQL Injection):**
   - 100% query wajib menggunakan **parameterized prepared statements** (`pool.execute(sql, params)` atau `connection.execute(sql, params)`). Dilarang keras melakukan string interpolation (`${...}`) atau string concatenation untuk nilai input user di dalam query SQL.
2. **Integritas Transaksi SQL:**
   - Operasi penulisan multi-langkah (seperti pencatatan backup yang menautkan pegawai terganti, pembaruan unit yang menyinkronkan `unit_label`, atau presensi masuk/pulang) wajib dibungkus transaksi eksplisit (`BEGIN` / `COMMIT` / `ROLLBACK` melalui `pool.getConnection()`).
3. **Keamanan Autentikasi & HTTP:**
   - Password disimpan menggunakan `bcryptjs` (minimal salt rounds `10`).
   - JWT ditandatangani dengan `JWT_SECRET` dari environment variable (`.env`), tidak pernah di-hardcode di source code.
   - Proteksi header HTTP menggunakan `helmet`, pembatasan origin lewat `cors` (`FRONTEND_URL`), dan *rate limiting* dasar pada `/api/v1/auth/login`.
4. **Standarisasi Respons & Penanganan Error:**
   - Seluruh endpoint mengembalikan *response envelope* seragam: `{ success, message, data, meta }`.
   - Seluruh error tidak tertangkap diteruskan ke global error handler terpusat yang memetakan kode error MySQL (seperti `ER_DUP_ENTRY` → `409`, `ER_NO_REFERENCED_ROW_2` → `400`) tanpa membocorkan stack trace di mode `production`.
5. **Zona Waktu Konsisten:**
   - Seluruh perhitungan tanggal dan jam operasional presensi menggunakan zona waktu **WIB (`Asia/Jakarta`, UTC+07:00)** agar sinkron dengan jam operasional SPPG Ciomas Pagelaran 2.
6. **Performa & Koneksi Pool:**
   - Menggunakan `mysql2/promise` connection pool (`connectionLimit: 10`, `waitForConnections: true`, `timezone: '+07:00'`) dengan indeks pada kolom filter utama (`attendance_date`, `staff_id`, `unit_id`, `attendance_status`).
