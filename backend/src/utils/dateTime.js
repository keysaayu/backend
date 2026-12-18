const env = require('../config/env');

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function getJakartaParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: env.TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value])
  );
  const hour = parts.hour === '24' ? '00' : parts.hour;

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour,
    minute: parts.minute,
    second: parts.second,
  };
}

function formatJakartaIsoTime(date = new Date()) {
  if (!date) return null;
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;

  const p = getJakartaParts(parsed);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}+07:00`;
}

function getTodayJakartaDate(date = new Date()) {
  const p = getJakartaParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

function getCurrentJakartaTime(date = new Date()) {
  const p = getJakartaParts(date);
  return `${p.hour}:${p.minute}:${p.second}`;
}

function normalizeDateString(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return getTodayJakartaDate(value);
  }
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

function normalizeTimeString(value) {
  if (!value) return null;
  const str = String(value).trim();
  const match = str.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = match[3] ? Number(match[3]) : 0;
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return `${match[1]}:${match[2]}:${match[3] || '00'}`;
}

function formatTimeWib(timeStr) {
  if (!timeStr) return '-';
  const clean = String(timeStr).trim();
  return `${clean} WIB`;
}

function formatScheduleWib(timeStr) {
  if (!timeStr) return '-';
  const clean = String(timeStr).trim();
  const hhmm = clean.length >= 5 ? clean.slice(0, 5) : clean;
  return `${hhmm} WIB`;
}

function formatCheckInOutRange(checkIn, checkOut) {
  if (!checkIn && !checkOut) return '-';
  const inPart = checkIn ? String(checkIn).slice(0, 5) : '-';
  if (!checkOut) {
    return `${inPart} - Belum Pulang`;
  }
  const outPart = String(checkOut).slice(0, 5);
  return `${inPart} - ${outPart} WIB`;
}

function formatShortDateId(dateStr) {
  const normalized = normalizeDateString(dateStr);
  if (!normalized) return '-';
  const [y, m, d] = normalized.split('-').map(Number);
  if (!y || !m || !d) return normalized;
  return `${d} ${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

function formatFullDateId(dateStr) {
  const normalized = normalizeDateString(dateStr);
  if (!normalized) return '-';
  const [y, m, d] = normalized.split('-').map(Number);
  if (!y || !m || !d) return normalized;
  return `${d} ${MONTHS_FULL_ID[m - 1]} ${y}`;
}

function isValidIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return false;
  }
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function resolvePeriodDateRange(period, startDate, endDate) {
  const todayStr = getTodayJakartaDate();
  const [year, month, day] = todayStr.split('-').map(Number);

  if (period === 'custom' || (startDate && endDate)) {
    return {
      startDate: startDate || null,
      endDate: endDate || null,
    };
  }

  if (period === 'bulan_ini') {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    return { startDate: start, endDate: todayStr };
  }

  if (period === 'bulan_lalu') {
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    return {
      startDate: `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`,
      endDate: `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  if (period === 'minggu_ini') {
    const todayUtc = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = todayUtc.getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const mondayUtc = new Date(todayUtc.getTime() - diffToMonday * 86400000);
    const start = `${mondayUtc.getUTCFullYear()}-${String(mondayUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(mondayUtc.getUTCDate()).padStart(2, '0')}`;
    return { startDate: start, endDate: todayStr };
  }

  return {
    startDate: startDate || null,
    endDate: endDate || null,
  };
}

module.exports = {
  formatJakartaIsoTime,
  getTodayJakartaDate,
  getCurrentJakartaTime,
  normalizeDateString,
  normalizeTimeString,
  formatTimeWib,
  formatScheduleWib,
  formatCheckInOutRange,
  formatShortDateId,
  formatFullDateId,
  isValidIsoDate,
  resolvePeriodDateRange,
};
