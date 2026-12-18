const env = require('../config/env');
const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

function mapMysqlError(err) {
  switch (err.code) {
    case 'ER_DUP_ENTRY':
      return {
        statusCode: 409,
        errorCode: 'DUPLICATE_ENTRY',
        message: 'Data sudah terdaftar dan tidak boleh duplikat.',
      };
    case 'ER_NO_REFERENCED_ROW_2':
    case 'ER_NO_REFERENCED_ROW':
      return {
        statusCode: 400,
        errorCode: 'FOREIGN_KEY_CONSTRAINT_ERROR',
        message: 'Data referensi terkait tidak ditemukan di basis data.',
      };
    case 'ER_ROW_IS_REFERENCED_2':
    case 'ER_ROW_IS_REFERENCED':
      return {
        statusCode: 409,
        errorCode: 'RESOURCE_IN_USE',
        message: 'Data tidak dapat dihapus karena masih direferensikan oleh data lain.',
      };
    case 'ER_DATA_TOO_LONG':
    case 'ER_TRUNCATED_WRONG_VALUE':
    case 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD':
      return {
        statusCode: 400,
        errorCode: 'INVALID_DATABASE_VALUE',
        message: 'Format atau panjang nilai data tidak sesuai dengan skema basis data.',
      };
    case 'ECONNREFUSED':
    case 'PROTOCOL_CONNECTION_LOST':
    case 'ETIMEDOUT':
    case 'ECONNRESET':
      return {
        statusCode: 503,
        errorCode: 'DATABASE_UNAVAILABLE',
        message: 'Koneksi ke server basis data MySQL tidak tersedia.',
      };
    case 'ER_ACCESS_DENIED_ERROR':
    case 'ER_BAD_DB_ERROR':
      return {
        statusCode: 500,
        errorCode: 'DATABASE_CONFIGURATION_ERROR',
        message: 'Konfigurasi koneksi atau nama basis data MySQL tidak valid.',
      };
    default:
      return null;
  }
}

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      errorCode: err.errorCode,
      details: err.details,
      extraMeta: err.extraMeta,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format payload JSON tidak valid.',
      errorCode: 'INVALID_JSON_PAYLOAD',
    });
  }

  const mappedMysql = mapMysqlError(err);
  if (mappedMysql) {
    if (env.NODE_ENV !== 'production') {
      console.error('[MySQL Error]', err.code, err.message);
    }
    return sendError(res, {
      statusCode: mappedMysql.statusCode,
      message: mappedMysql.message,
      errorCode: mappedMysql.errorCode,
    });
  }

  console.error('[Unhandled Error]', env.NODE_ENV === 'production' ? err.message : err);

  return sendError(res, {
    statusCode: 500,
    message: 'Terjadi kesalahan internal pada server.',
    errorCode: 'INTERNAL_SERVER_ERROR',
  });
}

module.exports = errorMiddleware;
