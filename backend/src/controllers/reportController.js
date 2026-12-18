const reportService = require('../services/reportService');
const { sendSuccess } = require('../utils/response');

async function getAttendanceReport(req, res, next) {
  try {
    const result = await reportService.getAttendanceReport(req.query);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data rekapitulasi presensi berhasil diambil',
      data: result.data,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

async function exportAttendanceCsv(req, res, next) {
  try {
    const csvContent = await reportService.exportAttendanceReportCsv(req.query);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Rekap_Presensi_5Kolom_SPPG_Ciomas.csv"'
    );

    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAttendanceReport,
  exportAttendanceCsv,
};
