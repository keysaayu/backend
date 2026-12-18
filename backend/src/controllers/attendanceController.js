const attendanceService = require('../services/attendanceService');
const { sendSuccess } = require('../utils/response');

async function getPublicBootstrap(req, res, next) {
  try {
    const result = await attendanceService.getPublicAttendanceBootstrap();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data awal presensi staf berhasil dimuat',
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function checkAttendance(req, res, next) {
  try {
    const result = await attendanceService.recordStaffCheck(req.body || {});

    return sendSuccess(res, {
      statusCode: result.statusCode,
      message: result.message,
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function getMonitoring(req, res, next) {
  try {
    const { date, search, unit } = req.query;
    const result = await attendanceService.getMonitoringDashboard({
      date,
      search,
      unit,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data monitoring presensi berhasil diambil',
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function createBackup(req, res, next) {
  try {
    const result = await attendanceService.recordBackupAttendance(
      req.body || {},
      req.admin?.id
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: result.message,
      data: result.data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function createException(req, res, next) {
  try {
    const result = await attendanceService.recordExceptionAttendance(
      req.body || {},
      req.admin?.id
    );

    return sendSuccess(res, {
      statusCode: 201,
      message: result.message,
      data: result.data,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteAttendance(req, res, next) {
  try {
    const result = await attendanceService.deleteAttendanceLog(req.params.id);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data log presensi berhasil dihapus',
      data: result,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getPublicBootstrap,
  checkAttendance,
  getMonitoring,
  createBackup,
  createException,
  deleteAttendance,
};
