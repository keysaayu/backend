# SPPG Ciomas Pagelaran 2 — Backend REST API (`sppg-presensi-backend`)

Layanan backend REST API berbasis **Node.js + Express.js + MySQL 8+ (`mysql2/promise`, Pure SQL tanpa ORM)** untuk Sistem Presensi Digital & Monitoring Operasional **Satuan Pelayanan Pemenuhan Gizi (SPPG) Ciomas Pagelaran 2** (Badan Gizi Nasional RI).

---

## 1. Menjalankan Server Lokal

1. **Instal dependensi:**
   ```bash
   cd backend
   npm install
   ```
2. **Salin dan sesuaikan environment variables:**
   ```bash
   cp .env.example .env
   ```
   Sesuaikan `DB_HOST`, `DB_PORT` (`3306` default MySQL atau `3307` jika menggunakan XAMPP custom port), `DB_USER`, `DB_PASSWORD`, `DB_NAME=sppg_presensi_db`, `JWT_SECRET` (minimal 32 karakter), dan `FRONTEND_URL`.
3. **Impor skema & data demo:**
   Impor file `../database/demoData.sql` ke MySQL/MariaDB Anda.
4. **Sinkronkan hash password admin demo (`bcryptjs`):**
   ```bash
   node scripts/seedAdminPasswords.js
   ```
   Akun demo:
   - `admin` / `admin123` (`super_admin`)
   - `admin.sppg` / `admin2026` (`admin`)
   - `koordinator` / `sppg2026` (`coordinator`)
5. **Jalankan server:**
   ```bash
   npm run dev   # mode development (nodemon)
   npm start     # mode production
   ```

---

## 2. Daftar Endpoint (`/api/v1`)

| Modul | Method & Path | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| Health | `GET /api/v1/health` | Publik | Status server & koneksi pool MySQL |
| Auth | `POST /api/v1/auth/login` | Publik | Login admin JWT (`remember_me`: `8h` / `7d`) |
| Auth | `GET /api/v1/auth/me` | Bearer JWT | Validasi sesi & profil admin aktif |
| Auth | `POST /api/v1/auth/logout` | Bearer JWT | Konfirmasi logout admin |
| Staf HP | `GET /api/v1/public/attendance-bootstrap` | Publik | Daftar staf aktif (tanpa NIP) & geofence aktif |
| Staf HP | `POST /api/v1/attendance/check` | Publik | Presensi `Masuk` / `Pulang` + validasi Haversine |
| Dashboard | `GET /api/v1/dashboard/monitoring` | Bearer JWT | 4 KPI Card & Log Riwayat Presensi Harian |
| Attendance | `POST /api/v1/attendance/backup` | Bearer JWT | Input staf pengganti (Backup) transaksional |
| Attendance | `POST /api/v1/attendance/exception` | Bearer JWT | Input pengecualian (`Sakit` / `Izin`) |
| Attendance | `DELETE /api/v1/attendance/:id` | Bearer JWT | Hapus baris log presensi |
| Master Staff | `GET/POST/PUT/DELETE /api/v1/staff` | Bearer JWT | CRUD Master Pegawai (tanpa NIP) |
| Master Unit | `GET/POST/PUT/DELETE /api/v1/units` | Bearer JWT | CRUD Unit & Jam Kerja + sinkron `unit_label` |
| Geofence | `GET/PUT /api/v1/geofence`, `POST /api/v1/geofence/reset` | Bearer JWT | Pengaturan & reset titik koordinat SPPG |
| Reports | `GET /api/v1/reports/attendance` | Bearer JWT | Rekapitulasi A4 & filter periode/unit/status |
| Reports CSV | `GET /api/v1/reports/attendance/export.csv` | Bearer JWT | Ekspor CSV UTF-8 BOM tepat 5 kolom inti |

---

## 3. Panduan Integrasi Frontend React + Vite

1. Tambahkan variabel environment di proyek frontend (`.env`):
   ```env
   VITE_API_BASE_URL=http://localhost:4000/api/v1
   ```
2. Pastikan `FRONTEND_URL` pada `backend/.env` cocok dengan origin Vite frontend (mis. `http://localhost:5173`).
3. Simpan JWT hasil `POST /api/v1/auth/login` di `localStorage` (jika `remember_me: true`) atau `sessionStorage` (jika `remember_me: false`), lalu sertakan header berikut pada setiap request portal `/admin`:
   ```http
   Authorization: Bearer <token>
   ```
4. Semua respons JSON mengikuti envelope seragam `{ success, message, data, meta }`. Untuk ekspor CSV, arahkan unduhan blob melalui `fetch` dengan header `Authorization: Bearer <token>` ke `/api/v1/reports/attendance/export.csv`.
