const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(
      new AppError(
        'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
        401,
        'UNAUTHORIZED'
      )
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(
      new AppError(
        'Token autentikasi tidak valid.',
        401,
        'UNAUTHORIZED'
      )
    );
  }

  try {
    const secret = env.JWT_SECRET;
    if (!secret) {
      return next(
        new AppError(
          'Konfigurasi JWT_SECRET belum diatur di server.',
          500,
          'JWT_CONFIG_ERROR'
        )
      );
    }

    const decoded = jwt.verify(token, secret);
    req.admin = {
      id: decoded.sub,
      username: decoded.username,
      full_name: decoded.full_name,
      admin_role: decoded.admin_role,
    };

    return next();
  } catch (error) {
    const errorCode =
      error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
    const message =
      error.name === 'TokenExpiredError'
        ? 'Sesi login telah berakhir. Silakan login kembali.'
        : 'Token autentikasi tidak valid.';

    return next(new AppError(message, 401, errorCode));
  }
}

module.exports = authMiddleware;
