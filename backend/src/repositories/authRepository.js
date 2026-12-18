const { pool } = require('../config/db');

async function findAdminByUsername(username) {
  const [rows] = await pool.execute(
    `SELECT id, username, password_hash, full_name, admin_role, is_active, last_login_at
     FROM admin_users
     WHERE username = ?
     LIMIT 1`,
    [username]
  );
  return rows[0] || null;
}

async function findAdminById(id) {
  const [rows] = await pool.execute(
    `SELECT id, username, full_name, admin_role, is_active, last_login_at
     FROM admin_users
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function updateLastLoginAt(id) {
  await pool.execute(
    `UPDATE admin_users
     SET last_login_at = NOW()
     WHERE id = ?`,
    [id]
  );
}

module.exports = {
  findAdminByUsername,
  findAdminById,
  updateLastLoginAt,
};
