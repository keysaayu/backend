class AppError extends Error {
  constructor(
    message,
    statusCode = 500,
    errorCode = 'INTERNAL_SERVER_ERROR',
    details = null,
    extraMeta = null
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.extraMeta = extraMeta;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
