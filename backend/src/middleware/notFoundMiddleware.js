const AppError = require('../utils/AppError');

function notFoundMiddleware(req, res, next) {
  next(
    new AppError(
      `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
      404,
      'ROUTE_NOT_FOUND'
    )
  );
}

module.exports = notFoundMiddleware;
