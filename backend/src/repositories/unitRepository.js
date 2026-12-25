const { pool } = require('../config/db');

async function findAllUnits({ search, category, limit, offset }, executor = pool) {
  const conditions = ['wu.is_active = 1'];
  const params = [];

  if (search) {
    conditions.push('(wu.unit_name LIKE ? OR wu.unit_short_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (category && category !== 'Semua') {
    conditions.push('wu.category_type = ?');
    params.push(category);
  }

  const whereClause = conditions.join(' AND ');

  const [countRows] = await executor.execute(
    `SELECT COUNT(*) AS total
     FROM work_units wu
     WHERE ${whereClause}`,
    params
  );

  const totalItems = Number(countRows[0]?.total || 0);

  const [rows] = await executor.execute(
    `SELECT
       wu.id,
       wu.unit_name,
       wu.unit_short_name,
       wu.category_type,
       TIME_FORMAT(wu.check_in_schedule, '%H:%i:%s') AS check_in_schedule,
       wu.check_out_policy,
       wu.planned_staff_count,
       wu.icon_name,
       COUNT(sm.id) AS registered_staff_count
     FROM work_units wu
     LEFT JOIN staff_members sm
       ON sm.unit_id = wu.id
       AND sm.is_active = 1
       AND sm.employment_status = 'Aktif'
     WHERE ${whereClause}
     GROUP BY
       wu.id,
       wu.unit_name,
       wu.unit_short_name,
       wu.category_type,
       wu.check_in_schedule,
       wu.check_out_policy,
       wu.planned_staff_count,
       wu.icon_name
     ORDER BY wu.id ASC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)]
  );

  return { rows, totalItems };
}

async function getUnitsSummary(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       COUNT(*) AS total_units,
       SUM(CASE WHEN category_type = 'Operasional Tim' THEN 1 ELSE 0 END) AS team_units_count,
       SUM(CASE WHEN category_type = 'Fungsional / Mandiri' THEN 1 ELSE 0 END) AS independent_units_count,
       COALESCE(SUM(planned_staff_count), 0) AS total_registered_staff
     FROM work_units
     WHERE is_active = 1`,
    []
  );

  const row = rows[0] || {};
  return {
    total_units: Number(row.total_units || 0),
    team_units_count: Number(row.team_units_count || 0),
    independent_units_count: Number(row.independent_units_count || 0),
    total_registered_staff: Number(row.total_registered_staff || 0),
    check_out_model: 'Fleksibel / Selesai Tugas',
  };
}

async function findUnitById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       wu.id,
       wu.unit_name,
       wu.unit_short_name,
       wu.category_type,
       TIME_FORMAT(wu.check_in_schedule, '%H:%i:%s') AS check_in_schedule,
       wu.check_out_policy,
       wu.planned_staff_count,
       wu.icon_name,
       COUNT(sm.id) AS registered_staff_count
     FROM work_units wu
     LEFT JOIN staff_members sm
       ON sm.unit_id = wu.id
       AND sm.is_active = 1
       AND sm.employment_status = 'Aktif'
     WHERE wu.id = ?
     GROUP BY
       wu.id,
       wu.unit_name,
       wu.unit_short_name,
       wu.category_type,
       wu.check_in_schedule,
       wu.check_out_policy,
       wu.planned_staff_count,
       wu.icon_name
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findUnitByName(unitName, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, unit_name, unit_short_name, category_type,
            TIME_FORMAT(check_in_schedule, '%H:%i:%s') AS check_in_schedule
     FROM work_units
     WHERE unit_name = ? OR unit_short_name = ?
     LIMIT 1`,
    [unitName, unitName]
  );
  return rows[0] || null;
}

async function createUnit(payload, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO work_units (
       unit_name,
       unit_short_name,
       category_type,
       check_in_schedule,
       check_out_policy,
       planned_staff_count,
       icon_name,
       is_active
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      payload.unit_name,
      payload.unit_short_name,
      payload.category_type,
      payload.check_in_schedule,
      payload.check_out_policy,
      payload.planned_staff_count,
      payload.icon_name,
    ]
  );
  return Number(result.insertId);
}

async function updateUnitById(id, payload, executor = pool) {
  await executor.execute(
    `UPDATE work_units
     SET unit_name = ?,
         unit_short_name = ?,
         category_type = ?,
         check_in_schedule = ?,
         check_out_policy = ?,
         planned_staff_count = ?,
         icon_name = ?
     WHERE id = ?`,
    [
      payload.unit_name,
      payload.unit_short_name,
      payload.category_type,
      payload.check_in_schedule,
      payload.check_out_policy,
      payload.planned_staff_count,
      payload.icon_name,
      id,
    ]
  );
}

async function syncStaffUnitLabelByUnitId(unitId, newUnitLabel, executor = pool) {
  await executor.execute(
    `UPDATE staff_members
     SET unit_label = ?
     WHERE unit_id = ?`,
    [newUnitLabel, unitId]
  );
}

async function clearStaffUnitByUnitId(unitId, executor = pool) {
  await executor.execute(
    `UPDATE staff_members
     SET unit_id = NULL,
         unit_label = ''
     WHERE unit_id = ?`,
    [unitId]
  );
}

async function deleteUnitById(id, executor = pool) {
  const [result] = await executor.execute(
    `DELETE FROM work_units WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}

module.exports = {
  findAllUnits,
  getUnitsSummary,
  findUnitById,
  findUnitByName,
  createUnit,
  updateUnitById,
  syncStaffUnitLabelByUnitId,
  clearStaffUnitByUnitId,
  deleteUnitById,
};
