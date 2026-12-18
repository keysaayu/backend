function quoteCsvField(value) {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function generateAttendanceReportCsv(rows) {
  const header = 'NO,NAMA PEGAWAI,TANGGAL,UNIT,MASUK - PULANG';
  const lines = rows.map((row, index) => {
    const no = row.no ?? index + 1;
    const displayName =
      row.is_backup && !/\(Backup\)$/i.test(String(row.staff_name || ''))
        ? `${row.staff_name} (Backup)`
        : row.staff_name;

    return [
      no,
      quoteCsvField(displayName),
      quoteCsvField(row.attendance_date_label),
      quoteCsvField(row.unit_short_name),
      quoteCsvField(row.check_in_out_label),
    ].join(',');
  });

  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

module.exports = {
  generateAttendanceReportCsv,
};
