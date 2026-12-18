const { pool } = require('../config/db');

async function pingDatabase() {
  const [rows] = await pool.execute('SELECT 1 AS db_ok', []);
  return Boolean(rows[0] && Number(rows[0].db_ok) === 1);
}

module.exports = {
  pingDatabase,
};
