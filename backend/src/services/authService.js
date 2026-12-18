const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const authRepository = require('../repositories/authRepository');
const AppError = require('../utils/AppError');
const { formatJakartaIsoTime } = require('../utils/dateTime');

async function loginAdmin({ username, password, remember_me = false }) {
  const cleanUsername = String(username || '').trim();
  const plainPassword = String(password || '');

  const admin = await authRepository.findAdminByUsername(cleanUsername);

  if (!admin || Number(admin.is_active) !== 1) {
    throw new AppError(
      'Username atau kata sandi tidak sesuai. Silakan periksa kembali.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const isPasswordMatch = await bcrypt.compare(plainPassword, admin.password_hash);
  if (!isPasswordMatch) {
    throw new AppError(
      'Username atau kata sandi tidak sesuai. Silakan periksa kembali.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  if (!env.JWT_SECRET) {
    throw new AppError(
      'Konfigurasi JWT_SECRET belum diatur di server.',
      500,
      'JWT_CONFIG_ERROR'
    );
  }

  const expiresIn = remember_me ? '7d' : '8h';

  const token = jwt.sign(
    {
      sub: admin.id,
      username: admin.username,
      full_name: admin.full_name,
      admin_role: admin.admin_role,
    },
    env.JWT_SECRET,
    { expiresIn }
  );

  await authRepository.updateLastLoginAt(admin.id);

  return {
    token,
    token_type: 'Bearer',
    expires_in: expiresIn,
    admin: {
      id: admin.id,
      username: admin.username,
      full_name: admin.full_name,
      admin_role: admin.admin_role,
    },
  };
}

async function getCurrentAdminProfile(adminId) {
  const admin = await authRepository.findAdminById(adminId);

  if (!admin || Number(admin.is_active) !== 1) {
    throw new AppError(
      'Akun admin tidak ditemukan atau tidak aktif.',
      401,
      'UNAUTHORIZED'
    );
  }

  return {
    id: admin.id,
    username: admin.username,
    full_name: admin.full_name,
    admin_role: admin.admin_role,
    last_login_at: formatJakartaIsoTime(admin.last_login_at),
  };
}

module.exports = {
  loginAdmin,
  getCurrentAdminProfile,
};
