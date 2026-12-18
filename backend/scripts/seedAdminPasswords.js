const bcrypt = require('bcryptjs');
const { pool, closeDatabasePool } = require('../src/config/db');

const DEMO_ADMIN_CREDENTIALS = [
  { username: 'admin', password: 'admin123' },
  { username: 'admin.sppg', password: 'admin2026' },
  { username: 'koordinator', password: 'sppg2026' },
];

async function seedAdminPasswords() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const account of DEMO_ADMIN_CREDENTIALS) {
      const hash = await bcrypt.hash(account.password, 10);
      const [result] = await conn.execute(
        `UPDATE admin_users
         SET password_hash = ?
         WHERE username = ?`,
        [hash, account.username]
      );
      console.log(
        `[seedAdminPasswords] ${account.username}: updated=${result.affectedRows}`
      );
    }

    await conn.commit();
    console.log('[seedAdminPasswords] Seluruh hash password admin demo berhasil disinkronkan.');
  } catch (error) {
    await conn.rollback();
    console.error('[seedAdminPasswords] Gagal menyinkronkan password:', error.message);
    process.exitCode = 1;
  } finally {
    conn.release();
    await closeDatabasePool();
  }
}

seedAdminPasswords();
