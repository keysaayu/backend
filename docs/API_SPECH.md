# REST API Specification — SPPG Ciomas Pagelaran 2 Backend

- **Base URL (Development):** `http://localhost:4000/api/v1`
- **Format Pertukaran Data:** `application/json; charset=utf-8` (kecuali ekspor CSV: `text/csv; charset=utf-8`)
- **Zona Waktu Operasional:** `Asia/Jakarta` (WIB / UTC+07:00)
- **Konsistensi Data Contoh:** Seluruh contoh JSON mengacu langsung pada `sot_backend/database/demoData.sql`.

---

## 1. Standard Response Envelope

Setiap endpoint JSON (baik sukses maupun gagal) wajib mengembalikan struktur berikut:

```json
{
  "success": true,
  "message": "Pesan ringkas deskriptif dalam Bahasa Indonesia",
  "data": {},
  "meta": null
}
```

### Struktur Error Response

```json
{
  "success": false,
  "message": "Deskripsi error yang jelas untuk pengguna/frontend",
  "data": null,
  "meta": {
    "error_code": "VALIDATION_ERROR",
    "details": [
      {
        "field": "latitude",
        "reason": "Nilai latitude harus di antara -90 dan 90"
      }
    ]
  }
}
```

### Standar HTTP Status Codes

| Kode | Arti | Penggunaan |
| :--- | :--- | :--- |
| `200` | OK | Permintaan GET, PUT, DELETE, atau aksi yang berhasil. |
| `201` | Created | Pembuatan resource baru berhasil (POST). |
| `400` | Bad Request | Validasi payload/query gagal atau format input tidak valid. |
| `401` | Unauthorized | Token JWT tidak dikirim, tidak valid, atau kedaluwarsa; kredensial login salah. |
| `403` | Forbidden | Token valid tetapi peran admin tidak memiliki izin. |
| `404` | Not Found | Resource (ID pegawai, unit, log) tidak ditemukan. |
| `409` | Conflict | Duplikasi data unik (mis. `unit_name` sudah ada atau presensi Masuk sudah tercatat hari ini). |
| `422` | Unprocessable Entity | Pelanggaran aturan bisnis (mis. posisi GPS berada di luar radius geofence 50 meter). |
| `500` | Internal Server Error | Kegagalan tak terduga pada server atau koneksi database. |

---

## 2. Authentication (Bearer JWT)

- Endpoint publik (tanpa header Authorization):
  - `GET /api/v1/health`
  - `POST /api/v1/auth/login`
  - `GET /api/v1/public/attendance-bootstrap`
  - `POST /api/v1/attendance/check`
- Seluruh endpoint admin lainnya wajib menyertakan header:
  ```http
  Authorization: Bearer <jwt_access_token>
  ```

---

## 3. System & Health Check

### `GET /api/v1/health`
Memeriksa kesehatan aplikasi Express.js dan status koneksi pool MySQL.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Layanan backend SPPG Presensi berjalan normal",
  "data": {
    "service": "sppg-presensi-backend",
    "version": "1.0.0",
    "database": "connected",
    "timezone": "Asia/Jakarta",
    "server_time": "2026-11-25T11:21:51+07:00"
  },
  "meta": null
}
```

---

## 4. Auth Endpoints (`/api/v1/auth`)

### `POST /api/v1/auth/login`
Autentikasi portal admin (`/admin`). Mendukung hybrid session (`remember_me: false` → 8 jam, `remember_me: true` → 7 hari).

**Request Body:**
```json
{
  "username": "admin",
  "password": "admin123",
  "remember_me": false
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login admin berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "Bearer",
    "expires_in": "8h",
    "admin": {
      "id": 1,
      "username": "admin",
      "full_name": "Admin SPPG",
      "admin_role": "super_admin"
    }
  },
  "meta": null
}
```

**Response `401 Unauthorized`:**
```json
{
  "success": false,
  "message": "Username atau kata sandi tidak sesuai. Silakan periksa kembali.",
  "data": null,
  "meta": {
    "error_code": "INVALID_CREDENTIALS"
  }
}
```

### `GET /api/v1/auth/me` *(Protected)*
Memverifikasi token JWT aktif dan mengembalikan profil admin yang sedang login.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Sesi admin valid",
  "data": {
    "id": 1,
    "username": "admin",
    "full_name": "Admin SPPG",
    "admin_role": "super_admin",
    "last_login_at": "2026-11-25T08:05:00+07:00"
  },
  "meta": null
}
```

### `POST /api/v1/auth/logout` *(Protected)*
Mengonfirmasi logout sesi admin (klien wajib menghapus token dari memori/storage).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Sesi admin berhasil diakhiri",
  "data": null,
  "meta": null
}
```

---

## 5. Public Staff Attendance Endpoints (`/` Layar HP Staf)

### `GET /api/v1/public/attendance-bootstrap`
Mengambil daftar pegawai aktif (tanpa NIP) dan konfigurasi geofence aktif untuk halaman presensi mandiri staf.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data awal presensi staf berhasil dimuat",
  "data": {
    "geofence": {
      "location_name": "SPPG Ciomas Pagelaran 2 (Gedung Utama)",
      "latitude": -6.598123,
      "longitude": 106.75689,
      "radius_meters": 50,
      "is_geofence_active": true
    },
    "staff_list": [
      { "id": 1, "full_name": "Rahayu Keysa", "unit_id": 1, "unit_label": "Unit Pemorsian" },
      { "id": 2, "full_name": "Budi Santoso", "unit_id": 3, "unit_label": "Unit Distribusi" },
      { "id": 3, "full_name": "Siti Aminah", "unit_id": 1, "unit_label": "Unit Pemorsian" },
      { "id": 4, "full_name": "Ahmad Maulana", "unit_id": 2, "unit_label": "Unit Dapur" },
      { "id": 5, "full_name": "Fitri Handayani", "unit_id": 4, "unit_label": "Unit Kebersihan" }
    ]
  },
  "meta": {
    "server_time": "2026-11-25T11:21:51+07:00"
  }
}
```

### `POST /api/v1/attendance/check`
Mencatat presensi mandiri staf (**Masuk** atau **Pulang**) dengan verifikasi jarak GPS Haversine di server.

**Request Body:**
```json
{
  "staff_id": 3,
  "attendance_type": "Masuk",
  "latitude": -6.598120,
  "longitude": 106.756885
}
```

**Response `201 Created` (Masuk) / `200 OK` (Pulang):**
```json
{
  "success": true,
  "message": "Presensi Masuk untuk Siti Aminah berhasil dicatat",
  "data": {
    "id": 28,
    "record_code": "LOG-20261125-008",
    "attendance_date": "2026-11-25",
    "staff_id": 3,
    "staff_name": "Siti Aminah",
    "unit_id": 1,
    "unit_name": "Unit Pemorsian",
    "check_in_at": "05:50:15",
    "check_out_at": null,
    "gps_deviation_meters": 9.5,
    "record_category": "Tetap",
    "attendance_status": "Tepat Waktu"
  },
  "meta": {
    "geofence_valid": true,
    "max_radius_meters": 50
  }
}
```

**Response `422 Unprocessable Entity` (Di Luar Radius):**
```json
{
  "success": false,
  "message": "Posisi Anda berada di luar radius presensi SPPG (jarak 112.4 m, batas maksimal 50 m).",
  "data": null,
  "meta": {
    "error_code": "OUT_OF_GEOFENCE",
    "distance_meters": 112.4,
    "max_radius_meters": 50
  }
}
```

---

## 6. Monitoring Dashboard & Attendance Logs (`/api/v1/dashboard` & `/api/v1/attendance`)

### `GET /api/v1/dashboard/monitoring` *(Protected)*
Mengambil 4 KPI Card utama dan daftar tabel **Log Riwayat Presensi Hari Ini**.

**Query Parameters:**
- `date` (opsional, `YYYY-MM-DD`, default hari ini WIB — untuk demo data: `2026-11-25`)
- `search` (opsional, cari nama pegawai)
- `unit` (opsional, filter nama unit atau `Semua`)

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data monitoring presensi berhasil diambil",
  "data": {
    "summary": {
      "total_permanent_staff": 5,
      "on_time_count": 3,
      "late_count": 2,
      "backup_exception_total": 2,
      "backup_count": 1,
      "exception_count": 1
    },
    "logs": [
      {
        "id": 1,
        "record_code": "LOG-20261125-001",
        "attendance_date": "2026-11-25",
        "staff_id": null,
        "staff_name": "Tina (Backup)",
        "unit_id": 1,
        "unit_name": "Unit Pemorsian",
        "check_in_at": "06:00:00 WIB",
        "check_out_at": "14:00:00 WIB",
        "gps_deviation_meters": 12.0,
        "gps_deviation_label": "12 m",
        "record_category": "Backup",
        "attendance_status": "Backup",
        "is_backup": true,
        "replaced_staff_id": 1,
        "notes": "Pengganti Rahayu Keysa"
      },
      {
        "id": 2,
        "record_code": "LOG-20261125-002",
        "attendance_date": "2026-11-25",
        "staff_id": 1,
        "staff_name": "Rahayu Keysa",
        "unit_id": 1,
        "unit_name": "Unit Pemorsian",
        "check_in_at": "-",
        "check_out_at": "Belum Pulang",
        "gps_deviation_meters": null,
        "gps_deviation_label": "-",
        "record_category": "Pengecualian",
        "attendance_status": "Sakit",
        "is_backup": false,
        "replaced_staff_id": null,
        "notes": "Sakit resmi tercatat di portal admin"
      }
    ]
  },
  "meta": {
    "attendance_date": "2026-11-25",
    "total_logs": 7
  }
}
```

### `POST /api/v1/attendance/backup` *(Protected)*
Mencatat staf pengganti (Backup) dari halaman **Monitoring > Backup** (Kartu Kiri: `+ Input Backup (Pengganti)`).

**Request Body:**
```json
{
  "backup_name": "Tina",
  "replaced_staff_id": 1,
  "unit_id": 1,
  "attendance_date": "2026-11-25",
  "check_in_at": "06:00:00",
  "check_out_at": "14:00:00"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Staf backup Tina berhasil dicatat.",
  "data": {
    "id": 29,
    "record_code": "LOG-20261125-009",
    "attendance_date": "2026-11-25",
    "staff_name": "Tina (Backup)",
    "unit_id": 1,
    "unit_name": "Unit Pemorsian",
    "check_in_at": "06:00:00 WIB",
    "check_out_at": "14:00:00 WIB",
    "record_category": "Backup",
    "attendance_status": "Backup",
    "is_backup": true,
    "replaced_staff_id": 1,
    "notes": "Pengganti Rahayu Keysa"
  },
  "meta": null
}
```

### `POST /api/v1/attendance/exception` *(Protected)*
Mencatat ketidakhadiran staf tetap (Kartu Kanan: `Input Sakit / Izin Resmi`).

**Request Body:**
```json
{
  "staff_id": 1,
  "exception_type": "Sakit",
  "exception_reason": "Sakit resmi tercatat di portal admin",
  "attendance_date": "2026-11-25"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Catatan Sakit untuk Rahayu Keysa berhasil dicatat.",
  "data": {
    "id": 30,
    "record_code": "LOG-20261125-010",
    "attendance_date": "2026-11-25",
    "staff_id": 1,
    "staff_name": "Rahayu Keysa",
    "unit_id": 1,
    "unit_name": "Unit Pemorsian",
    "check_in_at": "-",
    "check_out_at": "Belum Pulang",
    "record_category": "Pengecualian",
    "attendance_status": "Sakit",
    "exception_reason": "Sakit resmi tercatat di portal admin"
  },
  "meta": null
}
```

### `DELETE /api/v1/attendance/:id` *(Protected)*
Menghapus satu baris log presensi berdasarkan `id`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data log presensi berhasil dihapus",
  "data": {
    "deleted_id": 7
  },
  "meta": null
}
```

---

## 7. Master Data Pegawai (`/api/v1/staff`) *(Protected)*

> **Catatan:** Seluruh endpoint pegawai **tidak menggunakan/mengembalikan field NIP atau kode ID pegawai**.

### `GET /api/v1/staff`
Mengambil daftar pegawai terdaftar beserta ringkasan metrik 3 kartu atas.

**Query Parameters:** `search`, `unit` (nama unit atau `Semua`), `page` (default `1`), `limit` (default `5`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data master pegawai berhasil diambil",
  "data": {
    "summary": {
      "total_registered_staff": 5,
      "active_shift_today": 5,
      "total_placement_units": 4,
      "placement_unit_labels": ["Pemorsian", "Distribusi", "Dapur", "Kebersihan"]
    },
    "items": [
      {
        "id": 1,
        "full_name": "Rahayu Keysa",
        "unit_id": 1,
        "unit_label": "Unit Pemorsian",
        "employment_status": "Aktif"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 5,
    "total_items": 5,
    "total_pages": 1
  }
}
```

### `POST /api/v1/staff`
Menambahkan pegawai tetap baru.

**Request Body:**
```json
{
  "full_name": "Dina Kartika",
  "unit_id": 1
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Pegawai baru \"Dina Kartika\" berhasil ditambahkan.",
  "data": {
    "id": 6,
    "full_name": "Dina Kartika",
    "unit_id": 1,
    "unit_label": "Unit Pemorsian",
    "employment_status": "Aktif"
  },
  "meta": null
}
```

### `PUT /api/v1/staff/:id`
Memperbarui nama, unit penempatan, atau status aktif pegawai.

**Request Body:**
```json
{
  "full_name": "Rahayu Keysa",
  "unit_id": 1,
  "employment_status": "Aktif"
}
```

**Response `200 OK`:** Mengembalikan objek pegawai terbaru dengan `success: true`.

### `DELETE /api/v1/staff/:id`
Menghapus pegawai berdasarkan `id` (log historis tetap aman karena `ON DELETE SET NULL`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pegawai \"Dina Kartika\" berhasil dihapus.",
  "data": {
    "deleted_id": 6
  },
  "meta": null
}
```

---

## 8. Master Unit & Jam Kerja (`/api/v1/units`) *(Protected)*

### `GET /api/v1/units`
Mengambil daftar unit kerja beserta jumlah staf dinamis per unit dan metrik 3 kartu atas.

**Query Parameters:** `search`, `category` (`Semua`, `Operasional Tim`, `Mandiri`, `Fungsional / Mandiri`), `page` (default `1`), `limit` (default `10`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data master unit & jam kerja berhasil diambil",
  "data": {
    "summary": {
      "total_units": 10,
      "team_units_count": 7,
      "independent_units_count": 3,
      "total_registered_staff": 15,
      "check_out_model": "Fleksibel / Selesai Tugas"
    },
    "items": [
      {
        "id": 1,
        "unit_name": "Unit Pemorsian",
        "unit_short_name": "Pemorsian",
        "category_type": "Operasional Tim",
        "check_in_schedule": "06:30 WIB",
        "check_out_policy": "Fleksibel (Selesai Tugas)",
        "planned_staff_count": 2,
        "registered_staff_count": 2,
        "icon_name": "UtensilsCrossed"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 10,
    "total_pages": 1
  }
}
```

### `POST /api/v1/units`
Menambahkan unit kerja baru.

**Request Body:**
```json
{
  "unit_name": "Unit Pengemasan",
  "category_type": "Operasional Tim",
  "check_in_schedule": "07:00",
  "planned_staff_count": 2,
  "icon_name": "Package"
}
```

**Response `201 Created`:** Mengembalikan objek unit baru yang tersimpan.

### `PUT /api/v1/units/:id`
Memperbarui aturan nama unit, kategori, jam masuk wajib, atau jumlah staf terdaftar.

### `DELETE /api/v1/units/:id`
Menghapus unit kerja berdasarkan `id`.

---

## 9. Titik Lokasi & Geofence (`/api/v1/geofence`) *(Protected)*

### `GET /api/v1/geofence`
Mengambil konfigurasi titik koordinat pusat dan radius geofence aktif.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Konfigurasi titik lokasi kantor berhasil diambil",
  "data": {
    "id": 1,
    "location_name": "SPPG Ciomas Pagelaran 2 (Gedung Utama)",
    "office_address": "Jl. Raya Pagelaran No. 42, RT 02 / RW 07, Kel. Pagelaran, Kec. Ciomas, Kabupaten Bogor, Jawa Barat 16610",
    "latitude": -6.598123,
    "longitude": 106.75689,
    "radius_meters": 50,
    "is_geofence_active": true,
    "updated_at": "2026-11-25T08:00:00+07:00"
  },
  "meta": null
}
```

### `PUT /api/v1/geofence`
Memperbarui titik koordinat kantor dan radius validasi presensi.

**Request Body:**
```json
{
  "location_name": "SPPG Ciomas Pagelaran 2 (Gedung Utama)",
  "office_address": "Jl. Raya Pagelaran No. 42, RT 02 / RW 07, Kel. Pagelaran, Kec. Ciomas, Kabupaten Bogor, Jawa Barat 16610",
  "latitude": -6.598123,
  "longitude": 106.75689,
  "radius_meters": 50,
  "is_geofence_active": true
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pengaturan titik lokasi kantor & batas geofence berhasil disimpan!",
  "data": {
    "id": 1,
    "location_name": "SPPG Ciomas Pagelaran 2 (Gedung Utama)",
    "office_address": "Jl. Raya Pagelaran No. 42, RT 02 / RW 07, Kel. Pagelaran, Kec. Ciomas, Kabupaten Bogor, Jawa Barat 16610",
    "latitude": -6.598123,
    "longitude": 106.75689,
    "radius_meters": 50,
    "is_geofence_active": true
  },
  "meta": null
}
```

### `POST /api/v1/geofence/reset`
Mengembalikan koordinat dan radius ke konfigurasi bawaan SPPG Ciomas Pagelaran 2 (`-6.598123`, `106.75689`, `50` meter, aktif).

**Response `200 OK`:** Mengembalikan objek konfigurasi default.

---

## 10. Pelaporan & Rekapitulasi A4 (`/api/v1/reports`) *(Protected)*

### `GET /api/v1/reports/attendance`
Mengambil ringkasan 4 kartu metrik akumulatif dan daftar rekapitulasi 5 kolom inti (Format Ringkas A4).

**Query Parameters:**
- `period`: `bulan_ini` | `minggu_ini` | `bulan_lalu` | `custom`
- `start_date`, `end_date`: `YYYY-MM-DD` (digunakan saat `period=custom`)
- `unit`: `Semua` atau nama unit
- `status`: `Semua` | `Tepat Waktu` | `Terlambat` | `Backup / Izin`
- `search`: kata kunci nama pegawai
- `page` (default `1`), `limit` (default `10`), `all` (`true` untuk mode cetak PDF/A4 tanpa paginasi)

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data rekapitulasi presensi berhasil diambil",
  "data": {
    "period_label": "1 November 2026 - 25 November 2026",
    "summary": {
      "total_attendance": 27,
      "on_time_count": 15,
      "on_time_percentage": 56,
      "late_count": 7,
      "backup_count": 4,
      "exception_count": 1
    },
    "rows": [
      {
        "no": 1,
        "id": 8,
        "record_code": "REP-001",
        "staff_name": "Rahayu Keysa",
        "is_backup": false,
        "attendance_date": "2026-11-11",
        "attendance_date_label": "11 Nov 2026",
        "unit_short_name": "Pemorsian",
        "check_in_out_label": "06:15 - 14:20 WIB"
      },
      {
        "no": 2,
        "id": 11,
        "record_code": "REP-004",
        "staff_name": "Tina",
        "is_backup": true,
        "attendance_date": "2026-11-11",
        "attendance_date_label": "11 Nov 2026",
        "unit_short_name": "Pemorsian",
        "check_in_out_label": "06:05 - 14:00 WIB"
      }
    ]
  },
  "meta": {
    "page": 1,
    "limit": 10,
    "total_items": 27,
    "total_pages": 3
  }
}
```

### `GET /api/v1/reports/attendance/export.csv`
Mengunduh file CSV UTF-8 BOM berformat tepat **5 Kolom Inti** sesuai spesifikasi cetak SPPG.

**Query Parameters:** Sama dengan `GET /api/v1/reports/attendance` (tanpa paginasi).

**Response Headers:**
```http
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="Rekap_Presensi_5Kolom_SPPG_Ciomas.csv"
```

**Contoh Output CSV:**
```csv
NO,NAMA PEGAWAI,TANGGAL,UNIT,MASUK - PULANG
1,"Rahayu Keysa","11 Nov 2026","Pemorsian","06:15 - 14:20 WIB"
2,"Tina (Backup)","11 Nov 2026","Pemorsian","06:05 - 14:00 WIB"
```
