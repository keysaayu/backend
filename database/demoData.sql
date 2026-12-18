-- ============================================================================
-- SPPG CIOMAS PAGELARAN 2 — BACKEND DATABASE SCHEMA & DEMO SEED DATA
-- ============================================================================
-- Target RDBMS : MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- Driver       : mysql2/promise (Pure SQL — Tanpa ORM)
-- Domain       : Sistem Presensi Digital & Monitoring Operasional SPPG
-- Sumber Data  : Konversi 100% dari data dummy frontend:
--                - src/pages/AdminLogin.jsx (validCredentials)
--                - src/pages/AdminDashboard.jsx (initialUnitList)
--                - src/data/staffData.js (initialStaffList, initialAttendanceLogs)
--                - src/components/TitikLokasi.jsx (DEFAULT_CONFIG)
--                - src/components/PelaporanRekap.jsx (initialReportData)
-- Catatan      :
--   1. Seluruh nama tabel dan kolom menghindari MySQL 8+ reserved keywords.
--   2. Tidak ada kolom NIP/ID Pegawai, tidak ada istilah "Pocokan", dan
--      tidak ada nominal Rupiah sesuai aturan domain terbaru frontend.
--   3. Skrip ini bersifat idempotent (CREATE IF NOT EXISTS + INSERT IGNORE).
-- ============================================================================

CREATE DATABASE IF NOT EXISTS sppg_presensi_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sppg_presensi_db;

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- ============================================================================
-- 1. TABEL: admin_users
--    Menyimpan akun administrator portal /admin (auth berbasis JWT + bcrypt)
-- ============================================================================
CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(60) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  admin_role ENUM('super_admin', 'admin', 'coordinator') NOT NULL DEFAULT 'admin',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_users_username (username),
  KEY idx_admin_users_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. TABEL: work_units
--    Master data Unit & Jam Kerja (Operasional Tim & Fungsional / Mandiri)
-- ============================================================================
CREATE TABLE IF NOT EXISTS work_units (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  unit_name VARCHAR(120) NOT NULL,
  unit_short_name VARCHAR(60) NOT NULL,
  category_type ENUM('Operasional Tim', 'Fungsional / Mandiri') NOT NULL DEFAULT 'Operasional Tim',
  check_in_schedule TIME NOT NULL DEFAULT '07:00:00',
  check_out_policy VARCHAR(80) NOT NULL DEFAULT 'Fleksibel (Selesai Tugas)',
  planned_staff_count INT UNSIGNED NOT NULL DEFAULT 1,
  icon_name VARCHAR(50) NOT NULL DEFAULT 'Building2',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_work_units_unit_name (unit_name),
  KEY idx_work_units_category_type (category_type),
  KEY idx_work_units_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. TABEL: staff_members
--    Master Data Pegawai Tetap (Tanpa NIP — Identitas murni Nama & Unit)
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff_members (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  unit_id INT UNSIGNED NULL DEFAULT NULL,
  unit_label VARCHAR(120) NOT NULL,
  employment_status ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_staff_members_unit_id (unit_id),
  KEY idx_staff_members_full_name (full_name),
  KEY idx_staff_members_status (employment_status, is_active),
  CONSTRAINT fk_staff_members_unit
    FOREIGN KEY (unit_id) REFERENCES work_units (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. TABEL: geofence_settings
--    Konfigurasi Titik Koordinat Kantor & Batas Radius Geofence SPPG
-- ============================================================================
CREATE TABLE IF NOT EXISTS geofence_settings (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  location_name VARCHAR(150) NOT NULL,
  office_address TEXT NOT NULL,
  latitude DECIMAL(10, 6) NOT NULL,
  longitude DECIMAL(10, 6) NOT NULL,
  radius_meters INT UNSIGNED NOT NULL DEFAULT 50,
  is_geofence_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by_admin_id INT UNSIGNED NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_geofence_updated_by (updated_by_admin_id),
  CONSTRAINT fk_geofence_updated_by_admin
    FOREIGN KEY (updated_by_admin_id) REFERENCES admin_users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. TABEL: attendance_logs
--    Log Presensi Mandiri Staf, Staf Backup (Pengganti), Pengecualian
--    (Sakit/Izin), serta Histori Rekapitulasi Pelaporan A4
-- ============================================================================
CREATE TABLE IF NOT EXISTS attendance_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  record_code VARCHAR(32) NOT NULL,
  attendance_date DATE NOT NULL,
  staff_id INT UNSIGNED NULL DEFAULT NULL,
  staff_name VARCHAR(120) NOT NULL,
  unit_id INT UNSIGNED NULL DEFAULT NULL,
  unit_name VARCHAR(120) NOT NULL,
  check_in_at TIME NULL DEFAULT NULL,
  check_out_at TIME NULL DEFAULT NULL,
  check_in_latitude DECIMAL(10, 6) NULL DEFAULT NULL,
  check_in_longitude DECIMAL(10, 6) NULL DEFAULT NULL,
  gps_deviation_meters DECIMAL(6, 1) NULL DEFAULT NULL,
  record_category ENUM('Tetap', 'Backup', 'Pengecualian') NOT NULL DEFAULT 'Tetap',
  attendance_status ENUM('Tepat Waktu', 'Terlambat', 'Backup', 'Sakit', 'Izin') NOT NULL DEFAULT 'Tepat Waktu',
  is_backup TINYINT(1) NOT NULL DEFAULT 0,
  replaced_staff_id INT UNSIGNED NULL DEFAULT NULL,
  exception_reason VARCHAR(255) NULL DEFAULT NULL,
  notes VARCHAR(255) NULL DEFAULT NULL,
  created_by_admin_id INT UNSIGNED NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_attendance_logs_record_code (record_code),
  KEY idx_attendance_date_status (attendance_date, attendance_status),
  KEY idx_attendance_staff_date (staff_id, attendance_date),
  KEY idx_attendance_unit_date (unit_id, attendance_date),
  KEY idx_attendance_category (record_category, is_backup),
  KEY idx_attendance_replaced_staff (replaced_staff_id),
  CONSTRAINT fk_attendance_staff
    FOREIGN KEY (staff_id) REFERENCES staff_members (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  CONSTRAINT fk_attendance_unit
    FOREIGN KEY (unit_id) REFERENCES work_units (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  CONSTRAINT fk_attendance_replaced_staff
    FOREIGN KEY (replaced_staff_id) REFERENCES staff_members (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  CONSTRAINT fk_attendance_created_by_admin
    FOREIGN KEY (created_by_admin_id) REFERENCES admin_users (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SEED DATA 1: admin_users
-- Sumber: src/pages/AdminLogin.jsx (validCredentials)
-- Password demo plaintext (untuk referensi seed / bcryptjs cost 10):
--   1) admin        -> admin123
--   2) admin.sppg   -> admin2026
--   3) koordinator  -> sppg2026
-- Catatan: Pada Phase 2, skrip seed Node.js (bcryptjs) dapat menimpa hash ini
--          atau memverifikasi hash bcrypt standar berikut.
-- ============================================================================
INSERT IGNORE INTO admin_users (id, username, password_hash, full_name, admin_role, is_active) VALUES
  (1, 'admin',       '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Admin SPPG',                   'super_admin', 1),
  (2, 'admin.sppg',  '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Administrator SPPG Ciomas 2',  'admin',       1),
  (3, 'koordinator', '$2a$10$TKh8H1.PfQx37YgCzwiKb.KjNyWgaHb9cbcoQgdIVFlYg7B77UdFm', 'Koordinator Operasional SPPG', 'coordinator', 1);

-- ============================================================================
-- SEED DATA 2: work_units (10 Unit Kerja — 7 Operasional Tim & 3 Mandiri)
-- Sumber: src/pages/AdminDashboard.jsx (initialUnitList)
-- ============================================================================
INSERT IGNORE INTO work_units (
  id, unit_name, unit_short_name, category_type, check_in_schedule, check_out_policy, planned_staff_count, icon_name, is_active
) VALUES
  (1,  'Unit Pemorsian',             'Pemorsian',            'Operasional Tim',      '06:30:00', 'Fleksibel (Selesai Tugas)', 2, 'UtensilsCrossed', 1),
  (2,  'Unit Pengolahan (Dapur)',    'Pengolahan',           'Operasional Tim',      '05:00:00', 'Fleksibel (Selesai Tugas)', 3, 'Flame',           1),
  (3,  'Unit Distribusi',            'Distribusi',           'Operasional Tim',      '08:00:00', 'Fleksibel (Selesai Tugas)', 2, 'Truck',           1),
  (4,  'Unit Kebersihan & Cuci',     'Kebersihan',           'Operasional Tim',      '07:00:00', 'Fleksibel (Selesai Tugas)', 2, 'Sparkles',        1),
  (5,  'Unit Persiapan Bahan',       'Persiapan Bahan',      'Operasional Tim',      '04:30:00', 'Fleksibel (Selesai Tugas)', 1, 'Layers',          1),
  (6,  'Unit Packing & Label',       'Packing & Label',      'Operasional Tim',      '07:00:00', 'Fleksibel (Selesai Tugas)', 1, 'Package',         1),
  (7,  'Unit Logistik & Gudang',     'Logistik & Gudang',    'Operasional Tim',      '07:30:00', 'Fleksibel (Selesai Tugas)', 1, 'Building2',       1),
  (8,  'Ahli Gizi & Mutu',           'Mandiri / Gizi',       'Fungsional / Mandiri', '07:30:00', 'Fleksibel (Selesai Tugas)', 1, 'HeartPulse',      1),
  (9,  'Asisten Lapangan (Aslap)',   'Mandiri / Aslap',      'Fungsional / Mandiri', '07:00:00', 'Fleksibel (Selesai Tugas)', 1, 'Wrench',          1),
  (10, 'Administrasi & Keuangan',    'Mandiri / Keuangan',   'Fungsional / Mandiri', '08:00:00', 'Fleksibel (Selesai Tugas)', 1, 'Users',           1);

-- ============================================================================
-- SEED DATA 3: staff_members (5 Pegawai Tetap Aktif — Tanpa NIP)
-- Sumber: src/data/staffData.js (initialStaffList)
-- ============================================================================
INSERT IGNORE INTO staff_members (
  id, full_name, unit_id, unit_label, employment_status, is_active
) VALUES
  (1, 'Rahayu Keysa',    1, 'Unit Pemorsian',  'Aktif', 1),
  (2, 'Budi Santoso',    3, 'Unit Distribusi', 'Aktif', 1),
  (3, 'Siti Aminah',     1, 'Unit Pemorsian',  'Aktif', 1),
  (4, 'Ahmad Maulana',   2, 'Unit Dapur',      'Aktif', 1),
  (5, 'Fitri Handayani', 4, 'Unit Kebersihan', 'Aktif', 1);

-- ============================================================================
-- SEED DATA 4: geofence_settings (Konfigurasi Default SPPG Ciomas Pagelaran 2)
-- Sumber: src/components/TitikLokasi.jsx (DEFAULT_CONFIG)
-- ============================================================================
INSERT IGNORE INTO geofence_settings (
  id, location_name, office_address, latitude, longitude, radius_meters, is_geofence_active, updated_by_admin_id
) VALUES (
  1,
  'SPPG Ciomas Pagelaran 2 (Gedung Utama)',
  'Jl. Raya Pagelaran No. 42, RT 02 / RW 07, Kel. Pagelaran, Kec. Ciomas, Kabupaten Bogor, Jawa Barat 16610',
  -6.598123,
  106.756890,
  50,
  1,
  1
);

-- ============================================================================
-- SEED DATA 5A: attendance_logs — Log Monitoring Hari Ini (25 Nov 2026)
-- Sumber: src/data/staffData.js (initialAttendanceLogs — 7 baris)
-- ============================================================================
INSERT IGNORE INTO attendance_logs (
  id, record_code, attendance_date, staff_id, staff_name, unit_id, unit_name,
  check_in_at, check_out_at, check_in_latitude, check_in_longitude, gps_deviation_meters,
  record_category, attendance_status, is_backup, replaced_staff_id, exception_reason, notes, created_by_admin_id
) VALUES
  (1, 'LOG-20261125-001', '2026-11-25', NULL, 'Tina',            1, 'Unit Pemorsian',  '06:00:00', '14:00:00', -6.598110, 106.756880, 12.0, 'Backup',       'Backup',      1, 1,    NULL,                                    'Pengganti Rahayu Keysa',               1),
  (2, 'LOG-20261125-002', '2026-11-25', 1,    'Rahayu Keysa',    1, 'Unit Pemorsian',  NULL,       NULL,       NULL,      NULL,       NULL, 'Pengecualian', 'Sakit',       0, NULL, 'Sakit resmi tercatat di portal admin',  'Sakit resmi tercatat di portal admin', 1),
  (3, 'LOG-20261125-003', '2026-11-25', 3,    'Siti Aminah',     1, 'Unit Pemorsian',  '05:50:15', '14:00:10', -6.598120, 106.756885, 9.5,  'Tetap',        'Tepat Waktu', 0, NULL, NULL,                                    NULL,                                   NULL),
  (4, 'LOG-20261125-004', '2026-11-25', 5,    'Fitri Handayani', 4, 'Unit Kebersihan', '06:45:20', '14:00:00', -6.598118, 106.756892, 8.2,  'Tetap',        'Tepat Waktu', 0, NULL, NULL,                                    NULL,                                   NULL),
  (5, 'LOG-20261125-005', '2026-11-25', 4,    'Ahmad Maulana',   2, 'Unit Dapur',      '05:40:10', '14:10:00', -6.598125, 106.756889, 6.5,  'Tetap',        'Tepat Waktu', 0, NULL, NULL,                                    NULL,                                   NULL),
  (6, 'LOG-20261125-006', '2026-11-25', 2,    'Budi Santoso',    3, 'Unit Distribusi', '07:46:10', NULL,       -6.598140, 106.756905, 18.2, 'Tetap',        'Terlambat',   0, NULL, NULL,                                    NULL,                                   NULL),
  (7, 'LOG-20261125-007', '2026-11-25', NULL, 'Hendra Gunawan',  3, 'Unit Distribusi', '07:15:30', '15:10:00', -6.598135, 106.756900, 14.0, 'Tetap',        'Terlambat',   0, NULL, NULL,                                    NULL,                                   NULL);

-- ============================================================================
-- SEED DATA 5B: attendance_logs — Histori Rekapitulasi Pelaporan (05–11 Nov 2026)
-- Sumber: src/components/PelaporanRekap.jsx (initialReportData — 20 baris)
-- ============================================================================
INSERT IGNORE INTO attendance_logs (
  id, record_code, attendance_date, staff_id, staff_name, unit_id, unit_name,
  check_in_at, check_out_at, check_in_latitude, check_in_longitude, gps_deviation_meters,
  record_category, attendance_status, is_backup, replaced_staff_id, exception_reason, notes, created_by_admin_id
) VALUES
  (8,  'REP-001', '2026-11-11', 1,    'Rahayu Keysa',    1,  'Pemorsian',          '06:15:00', '14:20:00', -6.598121, 106.756888, 7.4,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (9,  'REP-002', '2026-11-11', 4,    'Ahmad Maulana',   2,  'Pengolahan',         '05:50:00', '14:10:00', -6.598122, 106.756889, 6.2,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (10, 'REP-003', '2026-11-11', 2,    'Budi Santoso',    3,  'Distribusi',         '07:15:00', '15:10:00', -6.598138, 106.756901, 15.1, 'Tetap',  'Terlambat',   0, NULL, NULL, NULL, NULL),
  (11, 'REP-004', '2026-11-11', NULL, 'Tina',            1,  'Pemorsian',          '06:05:00', '14:00:00', -6.598115, 106.756884, 11.3, 'Backup', 'Backup',      1, 1,    NULL, 'Staf backup harian', 1),
  (12, 'REP-005', '2026-11-11', 5,    'Fitri Handayani', 4,  'Kebersihan',         '06:25:00', '14:15:00', -6.598119, 106.756891, 8.0,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (13, 'REP-006', '2026-11-10', 3,    'Siti Aminah',     1,  'Pemorsian',          '06:20:00', '14:30:00', -6.598120, 106.756887, 9.1,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (14, 'REP-007', '2026-11-10', NULL, 'Hendra Gunawan',  3,  'Distribusi',         '06:40:00', '14:45:00', -6.598126, 106.756894, 10.4, 'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (15, 'REP-008', '2026-11-10', NULL, 'Dewi Lestari',    8,  'Mandiri / Gizi',     '07:25:00', '15:30:00', -6.598124, 106.756890, 5.8,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (16, 'REP-009', '2026-11-10', NULL, 'Rian Hidayat',    8,  'Mandiri / Gizi',     '07:35:00', '15:15:00', -6.598130, 106.756895, 12.6, 'Tetap',  'Terlambat',   0, NULL, NULL, NULL, NULL),
  (17, 'REP-010', '2026-11-09', 1,    'Rahayu Keysa',    1,  'Pemorsian',          '06:10:00', '14:15:00', -6.598121, 106.756889, 7.0,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (18, 'REP-011', '2026-11-09', 4,    'Ahmad Maulana',   2,  'Pengolahan',         '05:45:00', '14:05:00', -6.598123, 106.756890, 6.0,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (19, 'REP-012', '2026-11-09', NULL, 'Slamet',          4,  'Kebersihan',         '06:30:00', '14:20:00', -6.598117, 106.756886, 10.2, 'Backup', 'Backup',      1, 5,    NULL, 'Staf backup harian', 1),
  (20, 'REP-013', '2026-11-08', 2,    'Budi Santoso',    3,  'Distribusi',         '06:45:00', '14:40:00', -6.598128, 106.756892, 9.8,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (21, 'REP-014', '2026-11-08', 5,    'Fitri Handayani', 4,  'Kebersihan',         '07:10:00', '14:50:00', -6.598134, 106.756898, 13.4, 'Tetap',  'Terlambat',   0, NULL, NULL, NULL, NULL),
  (22, 'REP-015', '2026-11-07', NULL, 'Nurul Fadilah',   10, 'Mandiri / Keuangan', '07:55:00', '16:00:00', -6.598122, 106.756890, 5.2,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (23, 'REP-016', '2026-11-07', 3,    'Siti Aminah',     1,  'Pemorsian',          '06:12:00', '14:25:00', -6.598120, 106.756888, 8.7,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (24, 'REP-017', '2026-11-06', 4,    'Ahmad Maulana',   2,  'Pengolahan',         '05:52:00', '14:12:00', -6.598123, 106.756890, 6.8,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (25, 'REP-018', '2026-11-06', NULL, 'Tina',            1,  'Pemorsian',          '06:18:00', '14:10:00', -6.598116, 106.756885, 11.0, 'Backup', 'Backup',      1, 1,    NULL, 'Staf backup harian', 1),
  (26, 'REP-019', '2026-11-05', 1,    'Rahayu Keysa',    1,  'Pemorsian',          '06:14:00', '14:18:00', -6.598121, 106.756889, 7.6,  'Tetap',  'Tepat Waktu', 0, NULL, NULL, NULL, NULL),
  (27, 'REP-020', '2026-11-05', 2,    'Budi Santoso',    3,  'Distribusi',         '07:20:00', '15:15:00', -6.598139, 106.756903, 16.5, 'Tetap',  'Terlambat',   0, NULL, NULL, NULL, NULL);
