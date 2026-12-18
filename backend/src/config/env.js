const path = require('path');
const dotenv = require('dotenv');
const pkg = require('../../package.json');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = Number(process.env.PORT) || 4000;
const DB_PORT = Number(process.env.DB_PORT) || 3306;

const env = Object.freeze({
  NODE_ENV,
  PORT,
  APP_NAME: pkg.name || 'sppg-presensi-backend',
  APP_VERSION: pkg.version || '1.0.0',
  TIMEZONE: 'Asia/Jakarta',
  DB_HOST: process.env.DB_HOST || '127.0.0.1',
  DB_PORT,
  DB_USER: process.env.DB_USER || 'root',
  DB_PASSWORD: process.env.DB_PASSWORD ?? '',
  DB_NAME: process.env.DB_NAME || 'sppg_presensi_db',
  JWT_SECRET: process.env.JWT_SECRET || '',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
});

if (env.NODE_ENV === 'production' && env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET wajib diset minimal 32 karakter pada lingkungan production.');
}

module.exports = env;
