const geofenceService = require('../services/geofenceService');
const { sendSuccess } = require('../utils/response');

async function getGeofence(req, res, next) {
  try {
    const config = await geofenceService.getGeofenceConfig();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Konfigurasi titik lokasi kantor berhasil diambil',
      data: config,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function updateGeofence(req, res, next) {
  try {
    const config = await geofenceService.updateGeofenceConfig(
      req.body,
      req.admin?.id
    );

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Pengaturan titik lokasi kantor & batas geofence berhasil disimpan!',
      data: config,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function resetGeofence(req, res, next) {
  try {
    const config = await geofenceService.resetGeofenceConfig(req.admin?.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Konfigurasi titik lokasi kantor berhasil dikembalikan ke default SPPG Ciomas Pagelaran 2.',
      data: config,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getGeofence,
  updateGeofence,
  resetGeofence,
};
