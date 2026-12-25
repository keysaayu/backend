const { pool } = require('../config/db');

async function findAllStaff({ search, unit, status, limit, offset }, executor = pool) {
  const conditions = ['1 = 1'];
  const params = [];

  if (search) {
    conditions.push('sm.full_name LIKE ?');
    params.push(`%${search}%`);
  }

  if (unit && unit !== 'Semua') {
    if (/^\d+$/.test(String(unit).trim())) {
      conditions.push('sm.unit_id = ?');
      params.push(Number(unit));
    } else {
      conditions.push('(sm.unit_label = ? OR wu.unit_name = ? OR wu.unit_short_name = ?)');
      params.push(unit, unit, unit);
    }
  }

  if (status && status !== 'Semua') {
    conditions.push('sm.employment_status = ?');
    params.push(status);
  }

  const whereClause = conditions.join(' AND ');

  const [countRows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM staff_members sm
     LEFT JOIN work_units wu ON wu.id = sm.unit_id AND wu.is_active = 1
     WHERE ${whereClause}`,
    params
  );

  const totalItems = Number(countRows[0]?.total || 0);

  const [rows] = await executor.execute(
    `SELECT
       sm.id,
       sm.full_name,
       CASE WHEN wu.id IS NOT NULL THEN sm.unit_id ELSE NULL END AS unit_id,
       COALESCE(wu.unit_name, '') AS unit_label,
       sm.employment_status
     FROM staff_members sm
     LEFT JOIN work_units wu ON wu.id = sm.unit_id AND wu.is_active = 1
     WHERE ${whereClause}
     ORDER BY sm.id ASC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );

  return { rows, totalItems };
}

async function findActiveStaffForBootstrap(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       sm.id,
       sm.full_name,
       CASE WHEN wu.id IS NOT NULL THEN sm.unit_id ELSE NULL END AS unit_id,
       COALESCE(wu.unit_name, '') AS unit_label
     FROM staff_members sm
     LEFT JOIN work_units wu ON wu.id = sm.unit_id AND wu.is_active = 1
     WHERE sm.is_active = 1 AND sm.employment_status = 'Aktif'
     ORDER BY sm.id ASC`,
    []
  );
  return rows;
}

async function getStaffSummary(executor = pool) {
  const [countRows] = await executor.execute(
    `SELECT
       COUNT(*) AS total_registered_staff,
       SUM(CASE WHEN employment_status = 'Aktif' AND is_active = 1 THEN 1 ELSE 0 END) AS active_shift_today
     FROM staff_members`,
    []
  );

  const [unitRows] = await executor.execute(
    `SELECT unit_name
     FROM work_units
     WHERE is_active = 1
     ORDER BY id ASC`,
    []
  );

  const placementLabels = unitRows.map((row) =>
    String(row.unit_name || '').replace(/^Unit\s+/i, '').trim()
  );

  const counts = countRows[0] || {};
  return {
    total_registered_staff: Number(counts.total_registered_staff || 0),
    active_shift_today: Number(counts.active_shift_today || 0),
    total_placement_units: placementLabels.length,
    placement_unit_labels: placementLabels,
  };
}

async function findStaffById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       sm.id,
       sm.full_name,
       CASE WHEN wu.id IS NOT NULL THEN sm.unit_id ELSE NULL END AS unit_id,
       COALESCE(wu.unit_name, '') AS unit_label,
       sm.employment_status,
       sm.is_active,
       TIME_FORMAT(wu.check_in_schedule, '%H:%i:%s') AS unit_check_in_schedule,
       wu.unit_name AS work_unit_name
     FROM staff_members sm
     LEFT JOIN work_units wu ON wu.id = sm.unit_id AND wu.is_active = 1
     WHERE sm.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function createStaff(payload, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO staff_members (
       full_name,
       unit_id,
       unit_label,
       employment_status,
       is_active
     ) VALUES (?, ?, ?, ?, ?)`,
    [
      payload.full_name,
      payload.unit_id,
      payload.unit_label,
      payload.employment_status,
      payload.is_active,
    ]
  );
  return Number(result.insertId);
}

async function updateStaffById(id, payload, executor = pool) {
  await executor.execute(
    `UPDATE staff_members
     SET full_name = ?,
         unit_id = ?,
         unit_label = ?,
         employment_status = ?,
         is_active = ?
     WHERE id = ?`,
    [
      payload.full_name,
      payload.unit_id,
      payload.unit_label,
      payload.employment_status,
      payload.is_active,
      id,
    ]
  );
}

async function deleteStaffById(id, executor = pool) {
  const [result] = await executor.execute(
    `DELETE FROM staff_members WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  findAllStaff,
  findActiveStaffForBootstrap,
  getStaffSummary,
  findStaffById,
  createStaff,
  updateStaffById,
  deleteStaffById,
};
