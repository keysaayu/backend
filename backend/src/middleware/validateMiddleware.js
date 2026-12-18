const AppError = require('../utils/AppError');

function validateRequest(validatorFn) {
  return (req, res, next) => {
    try {
      const details = validatorFn(req) || [];
      if (Array.isArray(details) && details.length > 0) {
        return next(
          new AppError(
            'Validasi data permintaan gagal. Periksa kembali input Anda.',
            400,
            'VALIDATION_ERROR',
            details
          )
        );
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = {
  validateRequest,
};
