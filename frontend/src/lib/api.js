// Gọi API backend. Địa chỉ đặt bằng VITE_API_URL khi triển khai.
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

export const shortUrl = (code) => `${API_URL}/${code}`;
export const qrUrl = (code) => `${API_URL}/api/qrcode/${encodeURIComponent(code)}`;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const TOKEN_KEY = 'token';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* trình duyệt chặn lưu trữ: phiên chỉ tồn tại tới khi tải lại trang */
  }
}

/** Gọi API, trả về JSON. Lỗi có `message` lấy từ `detail` của backend. */
export async function api(path, { method = 'GET', body, form, auth = true, raw = false } = {}) {
  const headers = {};
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) {
    payload = new URLSearchParams(form);
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError('network', 0);
  }

  if (res.status === 401 && token) {
    window.dispatchEvent(new CustomEvent('auth:expired'));
  }
  if (!res.ok) {
    let detail = '';
    try {
      const data = await res.json();
      detail = typeof data.detail === 'string' ? data.detail : '';
    } catch {
      /* không phải JSON */
    }
    throw new ApiError(detail || `HTTP ${res.status}`, res.status);
  }
  if (raw) return res;
  if (res.status === 204) return null;
  return res.json();
}

/** Tải một file từ API về máy (CSV, ảnh QR). */
export async function downloadFile(path, filename) {
  const res = await api(path, { raw: true });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Đọc phần nội dung (payload) của JWT: user_id, email, role, exp. */
export function decodeToken(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}
