"""Cấu hình chung cho kiểm thử backend.

Mỗi lần chạy dùng một file SQLite tạm, nên không đụng tới dữ liệu thật.
Chạy:  cd backend  &&  pip install -r requirements-dev.txt  &&  pytest
"""
import os
import sys
import tempfile
import uuid
from pathlib import Path

import pytest

# Cấu hình phải đặt trước khi import ứng dụng
_TMP = tempfile.mkdtemp(prefix="slinktrack-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TMP, 'test.db').as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789"
os.environ["ADMIN_PASSWORD"] = "admin-test-pass"
os.environ["SEED_DEMO"] = "false"
os.environ["LINK_GUARD"] = "false"  # không chạy luồng nền gọi ra Internet khi kiểm thử
os.environ["SEND_RESET_LINK_IN_RESPONSE"] = "false"
os.environ["SMTP_SERVER"] = "127.0.0.1"  # không có máy chủ thư: gửi mail thất bại nhưng không làm hỏng luồng
os.environ["SMTP_PORT"] = "2525"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
import models  # noqa: E402
import security  # noqa: E402
from database import SessionLocal  # noqa: E402

ADMIN = ("adminslt@gmail.com", "admin-test-pass")
PASSWORD = "matkhau123"


@pytest.fixture(scope="session")
def client():
    with TestClient(main.app) as c:
        yield c


@pytest.fixture(autouse=True)
def reset_limiters():
    """Bộ đếm số lần thử dùng chung cả tiến trình: làm trống trước mỗi bài kiểm thử."""
    for limiter in (security.login_limiter, security.otp_request_limiter, security.otp_attempts, security.link_password_limiter, security.link_check_limiter):
        limiter._hits.clear()
    yield


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()


def unique_email(prefix="user"):
    return f"{prefix}-{uuid.uuid4().hex[:8]}@example.com"


def login(client, email, password=PASSWORD):
    r = client.post("/api/auth/token", data={"username": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def make_user(client):
    """Tạo tài khoản mới, trả về (email, headers đã đăng nhập)."""

    def _make(prefix="user"):
        email = unique_email(prefix)
        r = client.post("/api/auth/register", json={"email": email, "password": PASSWORD})
        assert r.status_code == 201, r.text
        return email, login(client, email)

    return _make


@pytest.fixture
def admin(client):
    return login(client, *ADMIN)


@pytest.fixture
def make_link(client):
    def _make(headers=None, **body):
        body.setdefault("url", "https://example.com/page")
        r = client.post("/api/shorten", headers=headers or {}, json=body)
        assert r.status_code == 200, r.text
        return r.json()["short_code"]

    return _make


def visit(client, code, **headers):
    return client.get(f"/{code}", follow_redirects=False, headers=headers)


def user_id(db, email):
    return db.query(models.User).filter(models.User.email == email).first().id
