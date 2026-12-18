const { pool } = require('../config/db');
const attendanceRepository = require('../repositories/attendanceRepository');
const staffRepository = require('../repositories/staffRepository');
const unitRepository = require('../repositories/unitRepository');
const geofenceService = require('../services/geofenceService');
const AppError = require('../utils/AppError');
const { calculateHaversineMeters } = require('../utils/haversine');
const {
  formatJakartaIsoTime,
  getTodayJakartaDate,
  getCurrentJakartaTime,
  isValidIsoDate,
  normalizeTimeString,
  formatTimeWib,
} = require('../utils/dateTime');

function formatGpsDeviationLabel(value) {
  if (value === null || value === undefined) {
    return '-';
  }
  const num = Number(value);
  if (Number.isNaN(num)) {
    return '-';
  }
  return `${num} m`;
}

function formatDisplayStaffName(staffName, isBackup) {
  const cleanName = String(staffName || '').trim();
  if (Boolean(isBackup) && !/\(Backup\)$/i.test(cleanName)) {
    return `${cleanName} (Backup)`;
  }
  return cleanName;
}

function formatMonitoringLogRow(row) {
  const isBackup = Boolean(row.is_backup);
  return {
    id: Number(row.id),
    record_code: row.record_code,
    attendance_date: row.attendance_date,
    staff_id: row.staff_id !== null ? Number(row.staff_id) : null,
    staff_name: formatDisplayStaffName(row.staff_name, isBackup),
    unit_id: row.unit_id !== null ? Number(row.unit_id) : null,
    unit_name: row.unit_name,
    check_in_at: row.check_in_at ? formatTimeWib(row.check_in_at) : '-',
    check_out_at: row.check_out_at ? formatTimeWib(row.check_out_at) : 'Belum Pulang',
    gps_deviation_meters:
      row.gps_deviation_meters !== null && row.gps_deviation_meters !== undefined
        ? Number(row.gps_deviation_meters)
        : null,
    gps_deviation_label: formatGpsDeviationLabel(row.gps_deviation_meters),
    record_category: row.record_category,
    attendance_status: row.attendance_status,
    is_backup: isBackup,
    replaced_staff_id:
      row.replaced_staff_id !== null ? Number(row.replaced_staff_id) : null,
    notes: row.notes || null,
  };
}

async function generateRecordCode(attendanceDate, conn) {
  const compactDate = attendanceDate.replace(/-/g, '');
  const prefix = `LOG-${compactDate}-`;
  const existingCount = await attendanceRepository.countLogsByDatePrefix(
    `${prefix}%`,
    conn
  );
  const seq = String(existingCount + 1).padStart(3, '0');
  const randomSuffix =
    existingCount >= 990 ? `-${Math.floor(Math.random() * 90 + 10)}` : '';
  return `${prefix}${seq}${randomSuffix}`;
}

async function getPublicAttendanceBootstrap() {
  const [geofenceConfig, activeStaff] = await Promise.all([
    geofenceService.getGeofenceConfig(),
    staffRepository.findActiveStaffForBootstrap(),
  ]);

  return {
    data: {
      geofence: {
        location_name: geofenceConfig.location_name,
        latitude: geofenceConfig.latitude,
        longitude: geofenceConfig.longitude,
        radius_meters: geofenceConfig.radius_meters,
        is_geofence_active: geofenceConfig.is_geofence_active,
      },
      staff_list: activeStaff.map((s) => ({
        id: Number(s.id),
        full_name: s.full_name,
        unit_id: s.unit_id !== null ? Number(s.unit_id) : null,
        unit_label: s.unit_label,
      })),
    },
    meta: {
      server_time: formatJakartaIsoTime(),
    },
  };
}

async function recordStaffCheck({ staff_id, attendance_type, latitude, longitude }) {
  const staffId = Number.parseInt(staff_id, 10);
  const type = String(attendance_type || '').trim();
  const lat = Number(latitude);
  const lon = Number(longitude);

  const errors = [];
  if (!staffId || staffId < 1) {
    errors.push({ field: 'staff_id', reason: 'ID pegawai wajib diisi dengan angka valid' });
  }
  if (!['Masuk', 'Pulang'].includes(type)) {
    errors.push({
      field: 'attendance_type',
      reason: 'Tipe presensi harus "Masuk" atau "Pulang"',
    });
  }
  if (Number.isNaN(lat) || lat < -90 || lat > 90) {
    errors.push({ field: 'latitude', reason: 'Nilai latitude harus di antara -90 dan 90' });
  }
  if (Number.isNaN(lon) || lon < -180 || lon > 180) {
    errors.push({ field: 'longitude', reason: 'Nilai longitude harus di antara -180 dan 180' });
  }
  if (errors.length > 0) {
    throw new AppError(
      'Data presensi tidak valid.',
      400,
      'VALIDATION_ERROR',
      errors
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const staff = await staffRepository.findStaffById(staffId, conn);
    if (!staff || Number(staff.is_active) !== 1 || staff.employment_status !== 'Aktif') {
      throw new AppError(
        'Pegawai tidak ditemukan atau berstatus nonaktif.',
        404,
        'STAFF_NOT_FOUND'
      );
    }

    const geofence = await geofenceService.getGeofenceConfig();
    const distanceMeters = calculateHaversineMeters(
      lat,
      lon,
      geofence.latitude,
      geofence.longitude
    );

    if (geofence.is_geofence_active && distanceMeters > geofence.radius_meters) {
      throw new AppError(
        `Posisi Anda berada di luar radius presensi SPPG (jarak ${distanceMeters} m, batas maksimal ${geofence.radius_meters} m).`,
        422,
        'OUT_OF_GEOFENCE',
        null,
        {
          distance_meters: distanceMeters,
          max_radius_meters: geofence.radius_meters,
        }
      );
    }

    const attendanceDate = getTodayJakartaDate();
    const currentTime = getCurrentJakartaTime();

    if (type === 'Masuk') {
      const existingToday = await attendanceRepository.findTodayPermanentLogByStaff(
        staff.id,
        attendanceDate,
        conn
      );

      if (existingToday && existingToday.check_in_at) {
        throw new AppError(
          `Presensi Masuk untuk ${staff.full_name} hari ini sudah tercatat.`,
          409,
          'ALREADY_CHECKED_IN'
        );
      }

      const scheduleTime = staff.unit_check_in_schedule || '07:00:00';
      const attendanceStatus =
        currentTime <= scheduleTime ? 'Tepat Waktu' : 'Terlambat';

      const recordCode = await generateRecordCode(attendanceDate, conn);
      const insertedId = await attendanceRepository.insertAttendanceLog(
        {
          record_code: recordCode,
          attendance_date: attendanceDate,
          staff_id: staff.id,
          staff_name: staff.full_name,
          unit_id: staff.unit_id,
          unit_name: staff.unit_label || staff.work_unit_name || 'Unit Umum',
          check_in_at: currentTime,
          check_out_at: null,
          check_in_latitude: lat,
          check_in_longitude: lon,
          gps_deviation_meters: distanceMeters,
          record_category: 'Tetap',
          attendance_status: attendanceStatus,
          is_backup: false,
          replaced_staff_id: null,
          exception_reason: null,
          notes: null,
          created_by_admin_id: null,
        },
        conn
      );

      const created = await attendanceRepository.findAttendanceById(insertedId, conn);
      await conn.commit();

      return {
        statusCode: 201,
        message: `Presensi Masuk untuk ${staff.full_name} berhasil dicatat`,
        data: {
          id: Number(created.id),
          record_code: created.record_code,
          attendance_date: created.attendance_date,
          staff_id: Number(created.staff_id),
          staff_name: created.staff_name,
          unit_id: created.unit_id !== null ? Number(created.unit_id) : null,
          unit_name: created.unit_name,
          check_in_at: created.check_in_at,
          check_out_at: created.check_out_at,
          gps_deviation_meters: Number(created.gps_deviation_meters),
          record_category: created.record_category,
          attendance_status: created.attendance_status,
        },
        meta: {
          geofence_valid: true,
          max_radius_meters: geofence.radius_meters,
        },
      };
    }

    // type === 'Pulang'
    const existingToday = await attendanceRepository.findTodayPermanentLogByStaff(
      staff.id,
      attendanceDate,
      conn
    );

    if (!existingToday || !existingToday.check_in_at) {
      throw new AppError(
        `${staff.full_name} belum mencatat presensi Masuk hari ini.`,
        400,
        'CHECK_IN_REQUIRED'
      );
    }

    if (existingToday.check_out_at) {
      throw new AppError(
        `Presensi Pulang untuk ${staff.full_name} hari ini sudah tercatat.`,
        409,
        'ALREADY_CHECKED_OUT'
      );
    }

    await attendanceRepository.updateCheckOutById(existingToday.id, currentTime, conn);
    const updated = await attendanceRepository.findAttendanceById(existingToday.id, conn);
    await conn.commit();

    return {
      statusCode: 200,
      message: `Presensi Pulang untuk ${staff.full_name} berhasil dicatat`,
      data: {
        id: Number(updated.id),
        record_code: updated.record_code,
        attendance_date: updated.attendance_date,
        staff_id: Number(updated.staff_id),
        staff_name: updated.staff_name,
        unit_id: updated.unit_id !== null ? Number(updated.unit_id) : null,
        unit_name: updated.unit_name,
        check_in_at: updated.check_in_at,
        check_out_at: updated.check_out_at,
        gps_deviation_meters:
          updated.gps_deviation_meters !== null
            ? Number(updated.gps_deviation_meters)
            : null,
        record_category: updated.record_category,
        attendance_status: updated.attendance_status,
      },
      meta: {
        geofence_valid: true,
        max_radius_meters: geofence.radius_meters,
      },
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function getMonitoringDashboard({ date, search, unit }) {
  const attendanceDate = date ? String(date).trim() : getTodayJakartaDate();

  if (!isValidIsoDate(attendanceDate)) {
    throw new AppError(
      'Format parameter tanggal harus YYYY-MM-DD.',
      400,
      'VALIDATION_ERROR',
      [{ field: 'date', reason: 'Format tanggal harus YYYY-MM-DD yang valid' }]
    );
  }

  const cleanSearch = search ? String(search).trim() : '';
  const cleanUnit = unit ? String(unit).trim() : 'Semua';

  const [totalPermanentStaff, dailyCounts, rawLogs] = await Promise.all([
    attendanceRepository.countActivePermanentStaff(),
    attendanceRepository.getDailyMonitoringSummary(attendanceDate),
    attendanceRepository.findDailyMonitoringLogs({
      attendanceDate,
      search: cleanSearch,
      unit: cleanUnit,
    }),
  ]);

  const backupExceptionTotal =
    dailyCounts.backup_count + dailyCounts.exception_count;

  const logs = rawLogs.map(formatMonitoringLogRow);

  return {
    data: {
      summary: {
        total_permanent_staff: totalPermanentStaff,
        on_time_count: dailyCounts.on_time_count,
        late_count: dailyCounts.late_count,
        backup_exception_total: backupExceptionTotal,
        backup_count: dailyCounts.backup_count,
        exception_count: dailyCounts.exception_count,
      },
      logs,
    },
    meta: {
      attendance_date: attendanceDate,
      total_logs: logs.length,
    },
  };
}

async function recordBackupAttendance(payload, adminId) {
  const backupName = String(payload.backup_name || '')
    .trim()
    .replace(/\s*\(Backup\)$/i, '');
  const replacedStaffId = Number.parseInt(payload.replaced_staff_id, 10);
  const attendanceDate = payload.attendance_date
    ? String(payload.attendance_date).trim()
    : getTodayJakartaDate();

  const errors = [];
  if (!backupName) {
    errors.push({ field: 'backup_name', reason: 'Nama staf backup wajib diisi' });
  }
  if (!replacedStaffId || replacedStaffId < 1) {
    errors.push({
      field: 'replaced_staff_id',
      reason: 'ID staf tetap yang digantikan wajib diisi',
    });
  }
  if (!isValidIsoDate(attendanceDate)) {
    errors.push({
      field: 'attendance_date',
      reason: 'Format tanggal presensi harus YYYY-MM-DD',
    });
  }

  let checkInAt = getCurrentJakartaTime();
  if (payload.check_in_at !== undefined && payload.check_in_at !== null && payload.check_in_at !== '') {
    const normalizedIn = normalizeTimeString(payload.check_in_at);
    if (!normalizedIn) {
      errors.push({ field: 'check_in_at', reason: 'Format jam masuk harus HH:mm atau HH:mm:ss' });
    } else {
      checkInAt = normalizedIn;
    }
  }

  let checkOutAt = null;
  if (payload.check_out_at !== undefined && payload.check_out_at !== null && payload.check_out_at !== '') {
    const normalizedOut = normalizeTimeString(payload.check_out_at);
    if (!normalizedOut) {
      errors.push({ field: 'check_out_at', reason: 'Format jam pulang harus HH:mm atau HH:mm:ss' });
    } else {
      checkOutAt = normalizedOut;
    }
  }

  if (errors.length > 0) {
    throw new AppError(
      'Validasi data staf backup gagal.',
      400,
      'VALIDATION_ERROR',
      errors
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const replacedStaff = await staffRepository.findStaffById(replacedStaffId, conn);
    if (!replacedStaff) {
      throw new AppError(
        'Pegawai tetap yang digantikan tidak ditemukan.',
        404,
        'STAFF_NOT_FOUND'
      );
    }

    let unitId = replacedStaff.unit_id;
    let unitName = replacedStaff.unit_label || replacedStaff.work_unit_name || 'Unit Umum';

    if (payload.unit_id !== undefined && payload.unit_id !== null) {
      const unit = await unitRepository.findUnitById(Number.parseInt(payload.unit_id, 10), conn);
      if (!unit) {
        throw new AppError('Unit kerja tidak ditemukan.', 404, 'UNIT_NOT_FOUND');
      }
      unitId = unit.id;
      unitName = unit.unit_name;
    } else if (payload.unit_name && String(payload.unit_name).trim()) {
      const unitByName = await unitRepository.findUnitByName(
        String(payload.unit_name).trim(),
        conn
      );
      if (unitByName) {
        unitId = unitByName.id;
        unitName = unitByName.unit_name;
      } else {
        unitName = String(payload.unit_name).trim();
      }
    }

    const recordCode = await generateRecordCode(attendanceDate, conn);
    const notes = `Pengganti ${replacedStaff.full_name}`;

    const insertedId = await attendanceRepository.insertAttendanceLog(
      {
        record_code: recordCode,
        attendance_date: attendanceDate,
        staff_id: null,
        staff_name: backupName,
        unit_id: unitId,
        unit_name: unitName,
        check_in_at: checkInAt,
        check_out_at: checkOutAt,
        check_in_latitude: null,
        check_in_longitude: null,
        gps_deviation_meters: null,
        record_category: 'Backup',
        attendance_status: 'Backup',
        is_backup: true,
        replaced_staff_id: replacedStaff.id,
        exception_reason: null,
        notes,
        created_by_admin_id: adminId || null,
      },
      conn
    );

    const created = await attendanceRepository.findAttendanceById(insertedId, conn);
    await conn.commit();

    return {
      message: `Staf backup ${backupName} berhasil dicatat.`,
      data: {
        id: Number(created.id),
        record_code: created.record_code,
        attendance_date: created.attendance_date,
        staff_name: formatDisplayStaffName(created.staff_name, true),
        unit_id: created.unit_id !== null ? Number(created.unit_id) : null,
        unit_name: created.unit_name,
        check_in_at: created.check_in_at ? formatTimeWib(created.check_in_at) : '-',
        check_out_at: created.check_out_at
          ? formatTimeWib(created.check_out_at)
          : 'Belum Pulang',
        record_category: created.record_category,
        attendance_status: created.attendance_status,
        is_backup: true,
        replaced_staff_id: Number(created.replaced_staff_id),
        notes: created.notes,
      },
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function recordExceptionAttendance(payload, adminId) {
  const staffId = Number.parseInt(payload.staff_id, 10);
  const exceptionType = String(payload.exception_type || '').trim();
  const exceptionReason = String(payload.exception_reason || '').trim();
  const attendanceDate = payload.attendance_date
    ? String(payload.attendance_date).trim()
    : getTodayJakartaDate();

  const errors = [];
  if (!staffId || staffId < 1) {
    errors.push({ field: 'staff_id', reason: 'ID pegawai wajib diisi' });
  }
  if (!['Sakit', 'Izin'].includes(exceptionType)) {
    errors.push({
      field: 'exception_type',
      reason: 'Tipe pengecualian harus "Sakit" atau "Izin"',
    });
  }
  if (!exceptionReason) {
    errors.push({
      field: 'exception_reason',
      reason: 'Alasan Sakit/Izin wajib diisi',
    });
  }
  if (!isValidIsoDate(attendanceDate)) {
    errors.push({
      field: 'attendance_date',
      reason: 'Format tanggal presensi harus YYYY-MM-DD',
    });
  }

  if (errors.length > 0) {
    throw new AppError(
      'Validasi data pengecualian (Sakit/Izin) gagal.',
      400,
      'VALIDATION_ERROR',
      errors
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const staff = await staffRepository.findStaffById(staffId, conn);
    if (!staff) {
      throw new AppError('Data pegawai tidak ditemukan.', 404, 'STAFF_NOT_FOUND');
    }

    const recordCode = await generateRecordCode(attendanceDate, conn);
    const insertedId = await attendanceRepository.insertAttendanceLog(
      {
        record_code: recordCode,
        attendance_date: attendanceDate,
        staff_id: staff.id,
        staff_name: staff.full_name,
        unit_id: staff.unit_id,
        unit_name: staff.unit_label || staff.work_unit_name || 'Unit Umum',
        check_in_at: null,
        check_out_at: null,
        check_in_latitude: null,
        check_in_longitude: null,
        gps_deviation_meters: null,
        record_category: 'Pengecualian',
        attendance_status: exceptionType,
        is_backup: false,
        replaced_staff_id: null,
        exception_reason: exceptionReason,
        notes: exceptionReason,
        created_by_admin_id: adminId || null,
      },
      conn
    );

    const created = await attendanceRepository.findAttendanceById(insertedId, conn);
    await conn.commit();

    return {
      message: `Catatan ${exceptionType} untuk ${staff.full_name} berhasil dicatat.`,
      data: {
        id: Number(created.id),
        record_code: created.record_code,
        attendance_date: created.attendance_date,
        staff_id: Number(created.staff_id),
        staff_name: created.staff_name,
        unit_id: created.unit_id !== null ? Number(created.unit_id) : null,
        unit_name: created.unit_name,
        check_in_at: '-',
        check_out_at: 'Belum Pulang',
        record_category: created.record_category,
        attendance_status: created.attendance_status,
        exception_reason: created.exception_reason,
      },
    };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function deleteAttendanceLog(id) {
  const logId = Number.parseInt(id, 10);
  if (!logId || logId < 1) {
    throw new AppError('ID log presensi tidak valid.', 400, 'VALIDATION_ERROR');
  }

  const existing = await attendanceRepository.findAttendanceById(logId);
  if (!existing) {
    throw new AppError('Data log presensi tidak ditemukan.', 404, 'ATTENDANCE_NOT_FOUND');
  }

  await attendanceRepository.deleteAttendanceById(logId);
  return { deleted_id: logId };
}

module.exports = {
  getPublicAttendanceBootstrap,
  recordStaffCheck,
  getMonitoringDashboard,
  recordBackupAttendance,
  recordExceptionAttendance,
  deleteAttendanceLog,
  formatMonitoringLogRow,
  formatDisplayStaffName,
  formatGpsDeviationLabel,
};
