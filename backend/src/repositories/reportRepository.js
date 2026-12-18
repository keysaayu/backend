const { pool } = require('../config/db');

function buildReportFilterQuery({ startDate, endDate, unit, status, search }) {
  const conditions = ['1 = 1'];
  const params = [];

  if (startDate) {
    conditions.push('al.attendance_date >= ?');
    params.push(startDate);
  }

  if (endDate) {
    conditions.push('al.attendance_date <= ?');
    params.push(endDate);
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

  if (status && status !== 'Semua') {
    if (status === 'Backup / Izin') {
      conditions.push("al.attendance_status IN ('Backup', 'Sakit', 'Izin')");
    } else {
      conditions.push('al.attendance_status = ?');
      params.push(status);
    }
  }

  if (search) {
    conditions.push('al.staff_name LIKE ?');
    params.push(`%${search}%`);
  }

  return {
    whereClause: conditions.join(' AND '),
    params,
  };
}

async function getAttendanceReportSummary(filters, executor = pool) {
  const { whereClause, params } = buildReportFilterQuery(filters);

  const [rows] = await executor.execute(
    `SELECT
       COUNT(*) AS total_attendance,
       SUM(CASE WHEN al.attendance_status = 'Tepat Waktu' THEN 1 ELSE 0 END) AS on_time_count,
       SUM(CASE WHEN al.attendance_status = 'Terlambat' THEN 1 ELSE 0 END) AS late_count,
       SUM(CASE WHEN al.attendance_status = 'Backup' THEN 1 ELSE 0 END) AS backup_count,
       SUM(CASE WHEN al.attendance_status IN ('Sakit', 'Izin') THEN 1 ELSE 0 END) AS exception_count,
       DATE_FORMAT(MIN(al.attendance_date), '%Y-%m-%d') AS min_date,
       DATE_FORMAT(MAX(al.attendance_date), '%Y-%m-%d') AS max_date
     FROM attendance_logs al
     LEFT JOIN work_units wu ON wu.id = al.unit_id
     WHERE ${whereClause}`,
    params
  );

  const row = rows[0] || {};
  return {
    total_attendance: Number(row.total_attendance || 0),
    on_time_count: Number(row.on_time_count || 0),
    late_count: Number(row.late_count || 0),
    backup_count: Number(row.backup_count || 0),
    exception_count: Number(row.exception_count || 0),
    min_date: row.min_date || null,
    max_date: row.max_date || null,
  };
}

async function findAttendanceReportRows(filters, { all = false, limit = 10, offset = 0 } = {}, executor = pool) {
  const { whereClause, params } = buildReportFilterQuery(filters);

  const baseSql = `
    SELECT
      al.id,
      al.record_code,
      al.staff_name,
      al.is_backup,
      DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS attendance_date,
      COALESCE(wu.unit_short_name, al.unit_name) AS unit_short_name,
      TIME_FORMAT(al.check_in_at, '%H:%i:%s') AS check_in_at,
      TIME_FORMAT(al.check_out_at, '%H:%i:%s') AS check_out_at,
      al.attendance_status
    FROM attendance_logs al
    LEFT JOIN work_units wu ON wu.id = al.unit_id
    WHERE ${whereClause}
    ORDER BY al.attendance_date DESC, al.id ASC
  `;

  if (all) {
    const [rows] = await executor.execute(baseSql, params);
    return rows;
  }

  const [rows] = await executor.execute(
    `${baseSql} LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );
  return rows;
}

module.exports = {
  getAttendanceReportSummary,
  findAttendanceReportRows,
};
