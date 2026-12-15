"""Kiểm tra dữ liệu vào và giới hạn số lần thử (chống dò mật khẩu / mã OTP)."""
import re
import threading
import time
from collections import defaultdict, deque
from urllib.parse import urlsplit

from fastapi import HTTPException

# ---------------------------------------------------------------- đuôi liên kết
ALIAS_RE = re.compile(r"^[A-Za-z0-9_-]{3,40}$")
# Đường dẫn backend đang dùng hoặc dễ gây nhầm: không cho đặt làm đuôi
RESERVED_ALIASES = {
    "api", "docs", "redoc", "openapi", "admin", "app", "static", "assets",
    "login", "logout", "register", "forgot", "reset", "health", "favicon",
}


def clean_alias(alias):
    """Trả về đuôi đã chuẩn hóa, hoặc None nếu bỏ trống; báo lỗi 400 nếu không hợp lệ."""
    if alias is None:
        return None
    alias = alias.strip()
    if not alias:
        return None
    if not ALIAS_RE.fullmatch(alias):
        raise HTTPException(status_code=400, detail="Đuôi liên kết chỉ gồm chữ, số, dấu - và _, dài 3–40 ký tự.")
    if alias.lower() in RESERVED_ALIASES:
        raise HTTPException(status_code=400, detail=f"Đuôi '{alias}' được hệ thống dùng riêng, hãy chọn đuôi khác.")
    return alias


# ---------------------------------------------------------------- URL đích
def clean_target_url(url):
    """Chỉ chấp nhận liên kết http/https có tên miền; báo lỗi 400 nếu không hợp lệ."""
    url = (url or "").strip()
    if len(url) > 2048:
        raise HTTPException(status_code=400, detail="Liên kết gốc quá dài (tối đa 2048 ký tự).")
    try:
        parts = urlsplit(url)
    except ValueError:
        parts = None
    host = (parts.hostname or "") if parts else ""
    if not parts or parts.scheme.lower() not in ("http", "https") or not host or (" " in url):
        raise HTTPException(status_code=400, detail="Liên kết gốc không hợp lệ: cần bắt đầu bằng http:// hoặc https://.")
    if "." not in host and host != "localhost":
        raise HTTPException(status_code=400, detail="Liên kết gốc không hợp lệ: thiếu tên miền.")
    return url


# ---------------------------------------------------------------- giới hạn số lần thử
class AttemptLimiter:
    """Đếm số lần thất bại theo khóa (vd. IP + email) trong một khung thời gian.

    Lưu trong bộ nhớ của tiến trình: đủ cho triển khai 1 worker. Khởi động lại máy chủ sẽ xóa bộ đếm.
    """

    def __init__(self, max_failures: int, window_seconds: int):
        self.max_failures = max_failures
        self.window = window_seconds
        self._hits = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key, now):
        q = self._hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        return q

    def blocked_for(self, key) -> int:
        """Số giây còn bị chặn (0 nếu được thử tiếp)."""
        now = time.monotonic()
        with self._lock:
            q = self._prune(key, now)
            if len(q) < self.max_failures:
                return 0
            return int(self.window - (now - q[0])) + 1

    def fail(self, key):
        now = time.monotonic()
        with self._lock:
            self._prune(key, now).append(now)

    def reset(self, key):
        with self._lock:
            self._hits.pop(key, None)

    def check(self, key, what: str):
        """Báo lỗi 429 nếu khóa đang bị chặn."""
        wait = self.blocked_for(key)
        if wait:
            minutes = max(1, round(wait / 60))
            raise HTTPException(status_code=429, detail=f"Bạn đã {what} sai quá nhiều lần. Vui lòng thử lại sau khoảng {minutes} phút.")


# Đăng nhập: 5 lần sai / 15 phút cho mỗi cặp IP + email
login_limiter = AttemptLimiter(max_failures=5, window_seconds=15 * 60)
# Gửi mã OTP: 3 yêu cầu / 10 phút cho mỗi email
otp_request_limiter = AttemptLimiter(max_failures=3, window_seconds=10 * 60)
# Nhập mã OTP: 5 lần sai thì mã bị hủy, phải xin mã mới
OTP_MAX_WRONG = 5
otp_attempts = AttemptLimiter(max_failures=OTP_MAX_WRONG, window_seconds=10 * 60)
# Mật khẩu liên kết: 10 lần sai / 15 phút cho mỗi cặp IP + liên kết
link_password_limiter = AttemptLimiter(max_failures=10, window_seconds=15 * 60)
# Nút "Kiểm tra ngay" của liên kết (máy chủ gọi ra ngoài): 20 lượt / 10 phút cho mỗi người dùng
link_check_limiter = AttemptLimiter(max_failures=20, window_seconds=10 * 60)
