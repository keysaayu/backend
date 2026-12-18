# Backend Agent Contract — SPPG Ciomas Pagelaran 2

Dokumen ini adalah kontrak kerja wajib bagi setiap AI coding agent atau developer yang mengimplementasikan layanan backend **Sistem Presensi Digital SPPG Ciomas Pagelaran 2**.

---

## 1. Project Identity

- **Nama Proyek:** `sppg-presensi-backend`
- **Instansi / Domain:** Satuan Pelayanan Pemenuhan Gizi (SPPG) Ciomas Pagelaran 2 — Badan Gizi Nasional RI
- **Runtime & Framework:** Node.js (LTS 18+/20+) + Express.js
- **Database & Driver:** MySQL 8.0+ dengan `mysql2/promise` (**Pure SQL — Tanpa ORM**)
- **Lokasi Kode Backend:** Folder `backend/` di root workspace (terpisah dari frontend React + Vite)
- **Zona Waktu Standar:** `Asia/Jakarta` (WIB / UTC+07:00)

---

## 2. Urutan Prioritas Source of Truth (SOT Hierarchy)

Jika terjadi ambiguitas atau konflik informasi selama implementasi, ikuti hierarki prioritas berikut dari tertinggi ke terendah:

1. **`sot_backend/agent.md`** *(Dokumen ini — aturan arsitektur, keamanan, dan phase gate)*
2. **`sot_backend/docs/prd.md`** *(Kebutuhan fungsional FR-01..FR-09 & non-fungsional NFR)*
3. **`sot_backend/docs/API_SPECH.md`** *(Kontrak endpoint `/api/v1/*`, payload, status code, response envelope)*
4. **`sot_backend/database/demoData.sql`** *(Skema tabel, nama kolom, relasi FK, dan data demo resmi)*
5. **`sot_backend/docs/implementation_plan.md`** *(Struktur folder modular & urutan eksekusi per fase)*
6. **Kode Frontend (`src/`)** *(Sebagai referensi konsumen API — tidak boleh dimodifikasi saat fase backend kecuali diminta eksplisit)*

---

## 3. Aturan Wajib (Mandatory Rules)

1. **Pure SQL dengan Parameterized Query (`mysql2/promise`):**
   - Seluruh akses basis data wajib menggunakan `pool.execute(sql, params)` atau `connection.execute(sql, params)` dengan placeholder `?`.
2. **Pemisahan Layer Tegas (Strict Layer Separation):**
   - **`routes/`**: Hanya mendaftarkan path HTTP, middleware auth/validasi, dan memanggil controller.
   - **`controllers/`**: Hanya membaca `req.params`, `req.query`, `req.body`, `req.admin`, memanggil `service`, dan mengirim respons lewat helper `utils/response.js`. **Dilarang menulis query SQL atau logika bisnis di controller.**
   - **`services/`**: Menangani seluruh aturan bisnis (perhitungan jarak Haversine, penentuan `Tepat Waktu`/`Terlambat`, pembuatan JWT, hashing password, orkestrasi transaksi `BEGIN`/`COMMIT`/`ROLLBACK`). **Dilarang menulis query SQL langsung di service — panggil `repositories/`.**
   - **`repositories/`**: Satu-satunya layer yang boleh mengeksekusi SQL terhadap `mysql2/promise` pool/connection. **Dilarang menaruh logika HTTP (`req`/`res`) atau aturan bisnis berat di repository.**
3. **Standard Response Envelope Seragam:**
   - Setiap respons JSON wajib berbentuk `{ success, message, data, meta }` melalui helper terpusat `src/utils/response.js`.
4. **Transaksi SQL untuk Operasi Multi-Langkah:**
   - Setiap proses penulisan yang menyentuh lebih dari satu tabel atau membutuhkan konsistensi baca-tulis (presensi masuk/pulang, input backup/exception, update unit + sinkronisasi label pegawai) wajib menggunakan `const conn = await pool.getConnection();` dengan `beginTransaction()`, `commit()`, `rollback()`, dan `finally { conn.release(); }`.
5. **Konsistensi Domain SPPG:**
   - Status kehadiran selalu menggunakan **Title Case**: `'Tepat Waktu'`, `'Terlambat'`, `'Backup'`, `'Sakit'`, `'Izin'`.
   - Status pegawai selalu `'Aktif'` atau `'Nonaktif'`.
   - Tidak ada field NIP/kode ID pegawai, tidak ada kata `"Pocokan"`, dan tidak ada nominal Rupiah (`Rp`) pada API maupun database.
6. **Phase Gate Mandatory Stop:**
   - Selesaikan pekerjaan **hanya untuk 1 phase** sesuai instruksi prompt aktif.
   - Setelah menyelesaikan 1 phase, wajib jalankan checklist verifikasi phase tersebut, laporkan hasil uji nyata (command + output), lalu **BERHENTI** dan minta persetujuan eksplisit dari user sebelum melangkah ke phase berikutnya.

---

## 4. Larangan Keras (Strict Prohibitions)

- **DILARANG menggunakan ORM atau Query Builder** apa pun (Prisma, Sequelize, TypeORM, Drizzle, Knex, Objection, Mongoose, dll.).
- **DILARANG melakukan string concatenation atau template literal interpolation untuk input user di dalam string SQL** (mis. `` `SELECT * FROM staff_members WHERE id = ${id}` `` adalah pelanggaran fatal — wajib gunakan `?` dan array parameter).
- **DILARANG melompati phase atau menulis kode untuk phase berikutnya** sebelum user menyetujui hasil phase berjalan.
- **DILARANG meng-hardcode secret sensitif** (`JWT_SECRET`, `DB_PASSWORD`) di dalam source code; seluruh kredensial wajib dibaca dari environment variables (`.env`) dan disediakan contoh aman di `.env.example`.
- **DILARANG mengembalikan `password_hash` atau stack trace error internal** pada respons HTTP produksi.
- **DILARANG menggunakan reserved keywords MySQL 8+** sebagai nama tabel/kolom baru di luar kontrak `demoData.sql`.
- **DILARANG mengubah file frontend (`src/*.jsx`, `index.html`, dll.)** selama mengerjakan fase pembangunan backend kecuali diminta secara eksplisit oleh user.

---

## 5. Format Laporan Penyelesaian Setiap Phase

Setiap akhir phase, agent wajib menyajikan laporan ringkas yang mencakup:
1. Daftar file yang dibuat/diubah (beserta link clickable).
2. Bukti hasil verifikasi (output server start, hasil uji endpoint `curl`/script, dan pengecekan SQL).
3. Catatan asumsi atau deviasi (jika ada — idealnya nihil).
4. Permintaan persetujuan eksplisit kepada user untuk melanjutkan ke phase berikutnya.
