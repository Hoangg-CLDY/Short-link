// Backend trả thời gian UTC không kèm múi giờ ("2026-12-15T05:53:21").
// Gắn "Z" để trình duyệt hiểu là UTC và hiển thị theo giờ địa phương.
export function parseUtc(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value).trim().replace(' ', 'T');
  const hasZone = /([zZ]|[+-]\d\d:?\d\d)$/.test(s);
  const d = new Date(hasZone ? s : `${s}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const localeOf = (lang) => (lang === 'en' ? 'en-GB' : 'vi-VN');

export function formatDateTime(value, lang) {
  const d = parseUtc(value);
  if (!d) return '';
  return d.toLocaleString(localeOf(lang), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatDate(value, lang) {
  const d = parseUtc(value);
  if (!d) return '';
  return d.toLocaleDateString(localeOf(lang), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** "2026-12-15" -> "15/12" */
export function formatDay(isoDay, lang, withYear = false) {
  const [y, m, d] = String(isoDay).split('-').map(Number);
  if (!y) return String(isoDay);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString(localeOf(lang), {
    day: '2-digit',
    month: '2-digit',
    ...(withYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

export function formatNumber(n, lang) {
  return Number(n || 0).toLocaleString(localeOf(lang));
}

/** Giá trị cho ô <input type="datetime-local"> theo giờ địa phương */
export function toLocalInput(value) {
  const d = parseUtc(value);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Ô datetime-local -> ISO UTC gửi cho backend */
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Điền các ngày không có click bằng 0, để biểu đồ liền mạch */
export function fillDays(map, startIso, endIso) {
  const days = [];
  const start = new Date(`${startIso}T00:00:00Z`);
  const end = new Date(`${endIso}T00:00:00Z`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) {
    const key = d.toISOString().slice(0, 10);
    days.push({ day: key, value: map[key] || 0 });
  }
  return days;
}

/** Ngày theo giờ trên máy người xem, dạng YYYY-MM-DD (khớp với cách backend nhóm theo tham số tz) */
export function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export const todayLocal = () => localDay();
export const daysAgoLocal = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDay(d);
};
/** Số phút giờ địa phương lệch so với UTC (Việt Nam: 420) */
export const tzOffsetMinutes = () => -new Date().getTimezoneOffset();

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function normalizeUrl(input) {
  const s = input.trim();
  if (!s) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
}

export function isValidUrl(s) {
  try {
    const u = new URL(s);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}
