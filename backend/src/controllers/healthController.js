const healthService = require('../services/healthService');
const { sendSuccess } = require('../utils/response');

async function getHealth(req, res, next) {
  try {
    const healthData = await healthService.getSystemHealth();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Layanan backend SPPG Presensi berjalan normal',
      data: healthData,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getHealth,
};
