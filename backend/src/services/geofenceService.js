const { pool } = require('../config/db');
const geofenceRepository = require('../repositories/geofenceRepository');
const AppError = require('../utils/AppError');
const { formatJakartaIsoTime } = require('../utils/dateTime');

const DEFAULT_GEOFENCE_CONFIG = Object.freeze({
  location_name: 'SPPG Ciomas Pagelaran 2 (Gedung Utama)',
  office_address:
    'Jl. Raya Pagelaran No. 42, RT 02 / RW 07, Kel. Pagelaran, Kec. Ciomas, Kabupaten Bogor, Jawa Barat 16610',
  latitude: -6.598123,
  longitude: 106.75689,
  radius_meters: 50,
  is_geofence_active: true,
});

function formatGeofenceRow(row, includeUpdatedAt = true) {
  const formatted = {
    id: Number(row.id),
    location_name: row.location_name,
    office_address: row.office_address,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    radius_meters: Number(row.radius_meters),
    is_geofence_active: Boolean(row.is_geofence_active),
  };

  if (includeUpdatedAt) {
    formatted.updated_at = formatJakartaIsoTime(row.updated_at);
  }

  return formatted;
}

async function getGeofenceConfig() {
  let row = await geofenceRepository.getActiveGeofence();
  if (!row) {
    await geofenceRepository.insertGeofence({
      ...DEFAULT_GEOFENCE_CONFIG,
      updated_by_admin_id: null,
    });
    row = await geofenceRepository.getActiveGeofence();
  }
  return formatGeofenceRow(row, true);
}

async function updateGeofenceConfig(payload, adminId) {
  const errors = [];
  const locationName = String(payload.location_name || '').trim();
  const officeAddress = String(payload.office_address || '').trim();
  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  const radiusMeters = Number(payload.radius_meters);
  const isGeofenceActive =
    payload.is_geofence_active !== undefined
      ? Boolean(payload.is_geofence_active)
      : true;

  if (!locationName) {
    errors.push({ field: 'location_name', reason: 'Nama lokasi wajib diisi' });
  }
  if (!officeAddress) {
    errors.push({ field: 'office_address', reason: 'Alamat kantor wajib diisi' });
  }
  if (Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
    errors.push({
      field: 'latitude',
      reason: 'Nilai latitude harus di antara -90 dan 90',
    });
  }
  if (Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
    errors.push({
      field: 'longitude',
      reason: 'Nilai longitude harus di antara -180 dan 180',
    });
  }
  if (
    !Number.isInteger(radiusMeters) ||
    radiusMeters < 10 ||
    radiusMeters > 300
  ) {
    errors.push({
      field: 'radius_meters',
      reason: 'Radius geofence harus berupa bilangan bulat antara 10 hingga 300 meter',
    });
  }

  if (errors.length > 0) {
    throw new AppError(
      'Validasi konfigurasi geofence gagal.',
      400,
      'VALIDATION_ERROR',
      errors
    );
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const existing = await geofenceRepository.getActiveGeofence(conn);
    const dataToSave = {
      location_name: locationName,
      office_address: officeAddress,
      latitude,
      longitude,
      radius_meters: radiusMeters,
      is_geofence_active: isGeofenceActive,
      updated_by_admin_id: adminId || null,
    };

    if (existing) {
      await geofenceRepository.updateGeofenceById(existing.id, dataToSave, conn);
    } else {
      await geofenceRepository.insertGeofence(dataToSave, conn);
    }

    const updated = await geofenceRepository.getActiveGeofence(conn);
    await conn.commit();
    return formatGeofenceRow(updated, true);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function resetGeofenceConfig(adminId) {
  return updateGeofenceConfig(DEFAULT_GEOFENCE_CONFIG, adminId);
}

module.exports = {
  DEFAULT_GEOFENCE_CONFIG,
  getGeofenceConfig,
  updateGeofenceConfig,
  resetGeofenceConfig,
};
