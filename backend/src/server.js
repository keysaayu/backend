const app = require('./app');
const env = require('./config/env');
const { testDatabaseConnection, closeDatabasePool } = require('./config/db');

let isShuttingDown = false;

const server = app.listen(env.PORT, async () => {
  console.log(
    `[${env.APP_NAME}] Server berjalan pada http://localhost:${env.PORT} (mode: ${env.NODE_ENV}, tz: ${env.TIMEZONE})`
  );

  try {
    const dbConnected = await testDatabaseConnection();
    if (dbConnected) {
      console.log(`[${env.APP_NAME}] Koneksi MySQL (${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}) terhubung.`);
    }
  } catch (error) {
    console.warn(
      `[${env.APP_NAME}] Peringatan: Koneksi MySQL awal gagal (${error.code || error.message}).`
    );
  }
});

async function gracefulShutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`[${env.APP_NAME}] Menerima sinyal ${signal}. Menutup server secara aman...`);

  const forceExitTimer = setTimeout(() => {
    console.error(`[${env.APP_NAME}] Shutdown melebihi batas waktu, menghentikan proses.`);
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error(`[${env.APP_NAME}] Gagal menutup HTTP server:`, serverErr.message);
    }

    try {
      await closeDatabasePool();
      console.log(`[${env.APP_NAME}] Connection pool MySQL berhasil ditutup.`);
      process.exit(serverErr ? 1 : 0);
    } catch (poolErr) {
      console.error(`[${env.APP_NAME}] Gagal menutup connection pool MySQL:`, poolErr.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
