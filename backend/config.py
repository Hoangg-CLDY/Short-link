"""Cấu hình đọc từ biến môi trường (hoặc file backend/.env).

Chạy local không cần cấu hình gì: mọi giá trị đều có mặc định cho máy dev.
Khi triển khai, đặt ít nhất SECRET_KEY, ADMIN_PASSWORD, PUBLIC_BASE_URL và CORS_ORIGINS.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

# Biến môi trường thật luôn được ưu tiên hơn giá trị trong file .env
load_dotenv(Path(__file__).with_name(".env"), override=False)


def _flag(name: str, default: str = "false") -> bool:
    return os.getenv(name, default).strip().lower() in ("1", "true", "yes")


DEV_SECRET_KEY = "dev-only-secret-change-me"
DEV_ADMIN_PASSWORD = "123456"

# Bảo mật
SECRET_KEY = os.getenv("SECRET_KEY") or DEV_SECRET_KEY
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

# Tài khoản admin được tạo khi database chưa có tài khoản này
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "adminslt@gmail.com").strip().lower()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD") or DEV_ADMIN_PASSWORD

# Tạo sẵn dữ liệu demo khi khởi động (demo@example.com, member@example.com)
SEED_DEMO = _flag("SEED_DEMO")
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD") or "demo12345"

# Database (mặc định là file SQLite trong thư mục backend)
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./shortlink.db")

# Địa chỉ công khai của backend, dùng cho link rút gọn và mã QR
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")

# Các địa chỉ frontend được phép gọi API, cách nhau bằng dấu phẩy; "*" là cho phép tất cả
CORS_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

# Email (SMTP) để gửi mã OTP đặt lại mật khẩu
SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
EMAIL_FROM = os.getenv("EMAIL_FROM", "no-reply@slinktrack.local")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# Chỉ dùng khi dev: trả mã OTP trong phản hồi API vì không có email
SEND_RESET_LINK_IN_RESPONSE = _flag("SEND_RESET_LINK_IN_RESPONSE")

# Liên kết không bao giờ chết (linkguard.py): kiểm tra trang gốc và gắn bản lưu Wayback
LINK_GUARD = _flag("LINK_GUARD", "true")                                   # tắt hẳn: LINK_GUARD=false
LINK_CHECK_HOURS = float(os.getenv("LINK_CHECK_HOURS", "12"))              # mỗi liên kết được kiểm tra lại sau chừng này giờ
LINK_GUARD_POLL_MINUTES = float(os.getenv("LINK_GUARD_POLL_MINUTES", "10"))  # bao lâu tìm liên kết đến hạn một lần
LINK_BROKEN_AFTER = int(os.getenv("LINK_BROKEN_AFTER", "2"))               # hỏng liên tiếp chừng này lần mới coi là đã hỏng
LINK_CHECK_TIMEOUT = float(os.getenv("LINK_CHECK_TIMEOUT", "10"))
ARCHIVE_SAVE = _flag("ARCHIVE_SAVE", "true")                               # yêu cầu Wayback lưu bản mới
ARCHIVE_REFRESH_DAYS = int(os.getenv("ARCHIVE_REFRESH_DAYS", "30"))        # làm mới bản lưu sau chừng này ngày
# Khóa miễn phí tại https://archive.org/account/s3.php giúp lưu bản mới ổn định hơn (không bắt buộc)
ARCHIVE_ORG_KEY = os.getenv("ARCHIVE_ORG_KEY", "")
ARCHIVE_ORG_SECRET = os.getenv("ARCHIVE_ORG_SECRET", "")


def warnings() -> list:
    """Những cấu hình còn để giá trị dev, cần đổi trước khi triển khai."""
    out = []
    if SECRET_KEY == DEV_SECRET_KEY:
        out.append("SECRET_KEY is not set: using the development key")
    if ADMIN_PASSWORD == DEV_ADMIN_PASSWORD:
        out.append("ADMIN_PASSWORD is not set: a new admin account would get the development password")
    if "*" in CORS_ORIGINS:
        out.append("CORS_ORIGINS is '*': any website may call this API")
    if SEND_RESET_LINK_IN_RESPONSE:
        out.append("SEND_RESET_LINK_IN_RESPONSE is on: reset codes are returned by the API")
    return out
