const { pool } = require('../config/db');

async function countActivePermanentStaff(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM staff_members
     WHERE is_active = 1 AND employment_status = 'Aktif'`,
    []
  );
  return Number(rows[0]?.total || 0);
}

async function getDailyMonitoringSummary(attendanceDate, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       SUM(CASE WHEN attendance_status = 'Tepat Waktu' THEN 1 ELSE 0 END) AS on_time_count,
       SUM(CASE WHEN attendance_status = 'Terlambat' THEN 1 ELSE 0 END) AS late_count,
       SUM(CASE WHEN attendance_status = 'Backup' THEN 1 ELSE 0 END) AS backup_count,
       SUM(CASE WHEN attendance_status IN ('Sakit', 'Izin') THEN 1 ELSE 0 END) AS exception_count
     FROM attendance_logs
     WHERE attendance_date = ?`,
    [attendanceDate]
  );

  const row = rows[0] || {};
  return {
    on_time_count: Number(row.on_time_count || 0),
    late_count: Number(row.late_count || 0),
    backup_count: Number(row.backup_count || 0),
    exception_count: Number(row.exception_count || 0),
  };
}

async function findDailyMonitoringLogs({ attendanceDate, search, unit }, executor = pool) {
  const conditions = ['al.attendance_date = ?'];
  const params = [attendanceDate];

  if (search) {
    conditions.push('al.staff_name LIKE ?');
    params.push(`%${search}%`);
  }

  if (unit && unit !== 'Semua') {
    if (/^\d+$/.test(String(unit).trim())) {
      conditions.push('al.unit_id = ?');
      params.push(Number(unit));
    } else {
      conditions.push('(al.unit_name = ? OR wu.unit_name = ? OR wu.unit_short_name = ?)');
      params.push(unit, unit, unit);
    }
  }

  const sql = `
    SELECT
      al.id,
      al.record_code,
      DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS attendance_date,
      al.staff_id,
      al.staff_name,
      al.unit_id,
      al.unit_name,
      TIME_FORMAT(al.check_in_at, '%H:%i:%s') AS check_in_at,
      TIME_FORMAT(al.check_out_at, '%H:%i:%s') AS check_out_at,
      al.gps_deviation_meters,
      al.record_category,
      al.attendance_status,
      al.is_backup,
      al.replaced_staff_id,
      al.exception_reason,
      al.notes
    FROM attendance_logs al
    LEFT JOIN work_units wu ON wu.id = al.unit_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY al.id ASC
  `;

  const [rows] = await executor.execute(sql, params);
  return rows;
}

async function findAttendanceById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       id,
       record_code,
       DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date,
       staff_id,
       staff_name,
       unit_id,
       unit_name,
       TIME_FORMAT(check_in_at, '%H:%i:%s') AS check_in_at,
       TIME_FORMAT(check_out_at, '%H:%i:%s') AS check_out_at,
       check_in_latitude,
       check_in_longitude,
       gps_deviation_meters,
       record_category,
       attendance_status,
       is_backup,
       replaced_staff_id,
       exception_reason,
       notes,
       created_by_admin_id
     FROM attendance_logs
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findTodayPermanentLogByStaff(staffId, attendanceDate, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       id,
       record_code,
       DATE_FORMAT(attendance_date, '%Y-%m-%d') AS attendance_date,
       staff_id,
       staff_name,
       unit_id,
       unit_name,
       TIME_FORMAT(check_in_at, '%H:%i:%s') AS check_in_at,
       TIME_FORMAT(check_out_at, '%H:%i:%s') AS check_out_at,
       gps_deviation_meters,
       record_category,
       attendance_status,
       is_backup,
       replaced_staff_id,
       notes
     FROM attendance_logs
     WHERE staff_id = ?
       AND attendance_date = ?
       AND record_category = 'Tetap'
     ORDER BY id DESC
     LIMIT 1`,
    [staffId, attendanceDate]
  );
  return rows[0] || null;
}

async function countLogsByDatePrefix(prefixPattern, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM attendance_logs
     WHERE record_code LIKE ?`,
    [prefixPattern]
  );
  return Number(rows[0]?.total || 0);
}

async function insertAttendanceLog(payload, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO attendance_logs (
       record_code,
       attendance_date,
       staff_id,
       staff_name,
       unit_id,
       unit_name,
       check_in_at,
       check_out_at,
       check_in_latitude,
       check_in_longitude,
       gps_deviation_meters,
       record_category,
       attendance_status,
       is_backup,
       replaced_staff_id,
       exception_reason,
       notes,
       created_by_admin_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.record_code,
      payload.attendance_date,
      payload.staff_id ?? null,
      payload.staff_name,
      payload.unit_id ?? null,
      payload.unit_name,
      payload.check_in_at ?? null,
      payload.check_out_at ?? null,
      payload.check_in_latitude ?? null,
      payload.check_in_longitude ?? null,
      payload.gps_deviation_meters ?? null,
      payload.record_category,
      payload.attendance_status,
      payload.is_backup ? 1 : 0,
      payload.replaced_staff_id ?? null,
      payload.exception_reason ?? null,
      payload.notes ?? null,
      payload.created_by_admin_id ?? null,
    ]
  );
  return Number(result.insertId);
}

async function updateCheckOutById(id, checkOutAt, executor = pool) {
  await executor.execute(
    `UPDATE attendance_logs
     SET check_out_at = ?
     WHERE id = ?`,
    [checkOutAt, id]
  );
}

async function deleteAttendanceById(id, executor = pool) {
  const [result] = await executor.execute(
    `DELETE FROM attendance_logs WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  countActivePermanentStaff,
  getDailyMonitoringSummary,
  findDailyMonitoringLogs,
  findAttendanceById,
  findTodayPermanentLogByStaff,
  countLogsByDatePrefix,
  insertAttendanceLog,
  updateCheckOutById,
  deleteAttendanceById,
};
