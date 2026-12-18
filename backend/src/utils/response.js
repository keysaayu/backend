function sendSuccess(
  res,
  {
    statusCode = 200,
    message = 'Permintaan berhasil diproses',
    data = null,
    meta = null,
  } = {}
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta,
  });
}

function sendError(
  res,
  {
    statusCode = 500,
    message = 'Terjadi kesalahan pada server',
    errorCode = 'INTERNAL_SERVER_ERROR',
    details = null,
    extraMeta = null,
  } = {}
) {
  const meta = {
    error_code: errorCode,
  };

  if (details !== null && details !== undefined) {
    meta.details = details;
  }

  if (extraMeta && typeof extraMeta === 'object') {
    Object.assign(meta, extraMeta);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    meta,
  });
}

module.exports = {
  sendSuccess,
  sendError,
};
