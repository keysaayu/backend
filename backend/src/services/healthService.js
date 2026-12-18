const env = require('../config/env');
const healthRepository = require('../repositories/healthRepository');
const AppError = require('../utils/AppError');
const { formatJakartaIsoTime } = require('../utils/dateTime');

async function getSystemHealth() {
  const isConnected = await healthRepository.pingDatabase();

  if (!isConnected) {
    throw new AppError(
      'Koneksi basis data MySQL gagal diverifikasi.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  return {
    service: env.APP_NAME,
    version: env.APP_VERSION,
    database: 'connected',
    timezone: env.TIMEZONE,
    server_time: formatJakartaIsoTime(),
  };
}

module.exports = {
  getSystemHealth,
};
