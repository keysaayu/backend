const { pool } = require('../config/db');

async function getActiveGeofence(executor = pool) {
  const [rows] = await executor.execute(
    `SELECT
       id,
       location_name,
       office_address,
       latitude,
       longitude,
       radius_meters,
       is_geofence_active,
       updated_by_admin_id,
       updated_at
     FROM geofence_settings
     ORDER BY id ASC
     LIMIT 1`,
    []
  );
  return rows[0] || null;
}

async function updateGeofenceById(id, payload, executor = pool) {
  await executor.execute(
    `UPDATE geofence_settings
     SET location_name = ?,
         office_address = ?,
         latitude = ?,
         longitude = ?,
         radius_meters = ?,
         is_geofence_active = ?,
         updated_by_admin_id = ?
     WHERE id = ?`,
    [
      payload.location_name,
      payload.office_address,
      payload.latitude,
      payload.longitude,
      payload.radius_meters,
      payload.is_geofence_active ? 1 : 0,
      payload.updated_by_admin_id || null,
      id,
    ]
  );
}

async function insertGeofence(payload, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO geofence_settings (
       location_name,
       office_address,
       latitude,
       longitude,
       radius_meters,
       is_geofence_active,
       updated_by_admin_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.location_name,
      payload.office_address,
      payload.latitude,
      payload.longitude,
      payload.radius_meters,
      payload.is_geofence_active ? 1 : 0,
      payload.updated_by_admin_id || null,
    ]
  );
  return Number(result.insertId);
}

module.exports = {
  getActiveGeofence,
  updateGeofenceById,
  insertGeofence,
};
