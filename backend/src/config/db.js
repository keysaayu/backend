const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+07:00',
  decimalNumbers: true,
});

async function testDatabaseConnection() {
  const [rows] = await pool.execute('SELECT 1 AS db_ok', []);
  return Boolean(rows[0] && Number(rows[0].db_ok) === 1);
}

async function closeDatabasePool() {
  await pool.end();
}

module.exports = {
  pool,
  testDatabaseConnection,
  closeDatabasePool,
};
