const reportRepository = require('../repositories/reportRepository');
const AppError = require('../utils/AppError');
const { generateAttendanceReportCsv } = require('../utils/csvExporter');
const {
  isValidIsoDate,
  resolvePeriodDateRange,
  formatShortDateId,
  formatFullDateId,
  formatCheckInOutRange,
} = require('../utils/dateTime');

const VALID_PERIODS = ['bulan_ini', 'minggu_ini', 'bulan_lalu', 'custom'];
const VALID_STATUSES = [
  'Semua',
  'Tepat Waktu',
  'Terlambat',
  'Backup',
  'Sakit',
  'Izin',
  'Backup / Izin',
];

function validateAndBuildFilters({ period, start_date, end_date, unit, status, search }) {
  const errors = [];
  const cleanPeriod = period ? String(period).trim() : '';
  const cleanStart = start_date ? String(start_date).trim() : '';
  const cleanEnd = end_date ? String(end_date).trim() : '';
  const cleanStatus = status ? String(status).trim() : 'Semua';
  const cleanUnit = unit ? String(unit).trim() : 'Semua';
  const cleanSearch = search ? String(search).trim() : '';

  if (cleanPeriod && !VALID_PERIODS.includes(cleanPeriod)) {
    errors.push({
      field: 'period',
      reason: 'Nilai period harus bulan_ini, minggu_ini, bulan_lalu, atau custom',
    });
  }
  if (cleanStart && !isValidIsoDate(cleanStart)) {
    errors.push({ field: 'start_date', reason: 'Format start_date harus YYYY-MM-DD' });
  }
  if (cleanEnd && !isValidIsoDate(cleanEnd)) {
    errors.push({ field: 'end_date', reason: 'Format end_date harus YYYY-MM-DD' });
  }
  if (cleanStart && cleanEnd && cleanStart > cleanEnd) {
    errors.push({
      field: 'end_date',
      reason: 'end_date tidak boleh lebih awal dari start_date',
    });
  }
  if (!VALID_STATUSES.includes(cleanStatus)) {
    errors.push({
      field: 'status',
      reason: 'Status filter tidak valid',
    });
  }

  if (errors.length > 0) {
    throw new AppError(
      'Parameter filter laporan tidak valid.',
      400,
      'VALIDATION_ERROR',
      errors
    );
  }

  const resolvedRange = resolvePeriodDateRange(cleanPeriod, cleanStart, cleanEnd);

  return {
    startDate: resolvedRange.startDate,
    endDate: resolvedRange.endDate,
    unit: cleanUnit,
    status: cleanStatus,
    search: cleanSearch,
  };
}

function formatReportRow(row, rowNumber) {
  const cleanName = String(row.staff_name || '')
    .trim()
    .replace(/\s*\(Backup\)$/i, '');
  const shortUnit = String(row.unit_short_name || '')
    .trim()
    .replace(/^Unit\s+/i, '');

  return {
    no: rowNumber,
    id: Number(row.id),
    record_code: row.record_code,
    staff_name: cleanName,
    is_backup: Boolean(row.is_backup),
    attendance_date: row.attendance_date,
    attendance_date_label: formatShortDateId(row.attendance_date),
    unit_short_name: shortUnit,
    check_in_out_label: formatCheckInOutRange(row.check_in_at, row.check_out_at),
  };
}

async function getAttendanceReport(query = {}) {
  const filters = validateAndBuildFilters(query);
  const fetchAll = String(query.all || '').toLowerCase() === 'true';
  const safePage = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const offset = fetchAll ? 0 : (safePage - 1) * safeLimit;

  const [summaryRaw, rawRows] = await Promise.all([
    reportRepository.getAttendanceReportSummary(filters),
    reportRepository.findAttendanceReportRows(filters, {
      all: fetchAll,
      limit: safeLimit,
      offset,
    }),
  ]);

  const onTimePercentage =
    summaryRaw.total_attendance > 0
      ? Math.round((summaryRaw.on_time_count / summaryRaw.total_attendance) * 100)
      : 0;

  let periodLabel = 'Semua Periode';
  if (filters.startDate && filters.endDate) {
    periodLabel = `${formatFullDateId(filters.startDate)} - ${formatFullDateId(filters.endDate)}`;
  } else if (summaryRaw.min_date && summaryRaw.max_date) {
    periodLabel = `${formatFullDateId(summaryRaw.min_date)} - ${formatFullDateId(summaryRaw.max_date)}`;
  }

  const rows = rawRows.map((row, idx) => formatReportRow(row, offset + idx + 1));
  const effectiveLimit = fetchAll ? Math.max(1, summaryRaw.total_attendance) : safeLimit;
  const totalPages = fetchAll
    ? 1
    : Math.max(1, Math.ceil(summaryRaw.total_attendance / safeLimit));

  return {
    data: {
      period_label: periodLabel,
      summary: {
        total_attendance: summaryRaw.total_attendance,
        on_time_count: summaryRaw.on_time_count,
        on_time_percentage: onTimePercentage,
        late_count: summaryRaw.late_count,
        backup_count: summaryRaw.backup_count,
        exception_count: summaryRaw.exception_count,
      },
      rows,
    },
    meta: {
      page: fetchAll ? 1 : safePage,
      limit: effectiveLimit,
      total_items: summaryRaw.total_attendance,
      total_pages: totalPages,
    },
  };
}

async function exportAttendanceReportCsv(query = {}) {
  const filters = validateAndBuildFilters(query);
  const rawRows = await reportRepository.findAttendanceReportRows(filters, {
    all: true,
  });
  const formattedRows = rawRows.map((row, idx) => formatReportRow(row, idx + 1));
  return generateAttendanceReportCsv(formattedRows);
}

module.exports = {
  getAttendanceReport,
  exportAttendanceReportCsv,
};
