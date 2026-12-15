"""Đăng ký, đăng nhập, đặt lại mật khẩu bằng OTP và chặn dò mật khẩu."""
import models
from conftest import PASSWORD, login, unique_email


def test_register_and_login(client):
    email = unique_email()
    r = client.post("/api/auth/register", json={"email": email, "password": PASSWORD})
    assert r.status_code == 201
    r = client.post("/api/auth/token", data={"username": email, "password": PASSWORD})
    assert r.status_code == 200
    assert r.json()["role"] == "member" and r.json()["access_token"]


def test_register_rejects_duplicates_and_admin_emails(client, make_user):
    email, _ = make_user()
    assert client.post("/api/auth/register", json={"email": email, "password": PASSWORD}).status_code == 400
    assert client.post("/api/auth/register", json={"email": unique_email("admin"), "password": PASSWORD}).status_code == 400
    assert client.post("/api/auth/register", json={"email": "khong-phai-email", "password": PASSWORD}).status_code == 422


def test_login_error_does_not_reveal_which_emails_exist(client, make_user):
    email, _ = make_user()
    wrong_password = client.post("/api/auth/token", data={"username": email, "password": "sai"})
    unknown_email = client.post("/api/auth/token", data={"username": unique_email(), "password": "sai"})
    assert wrong_password.status_code == unknown_email.status_code == 400
    assert wrong_password.json()["detail"] == unknown_email.json()["detail"]


def test_login_is_blocked_after_five_failures(client, make_user):
    email, _ = make_user()
    other, _ = make_user()
    for _ in range(5):
        assert client.post("/api/auth/token", data={"username": email, "password": "sai"}).status_code == 400
    blocked = client.post("/api/auth/token", data={"username": email, "password": PASSWORD})
    assert blocked.status_code == 429
    # Tài khoản khác không bị ảnh hưởng
    assert client.post("/api/auth/token", data={"username": other, "password": PASSWORD}).status_code == 200


def test_protected_endpoints_need_a_valid_token(client):
    assert client.get("/api/all-links").status_code == 401
    assert client.get("/api/all-links", headers={"Authorization": "Bearer khong-hop-le"}).status_code == 401


def _otp(db, email):
    db.expire_all()
    return db.query(models.User).filter(models.User.email == email).first().reset_otp


def test_password_reset_with_otp(client, db, make_user):
    email, _ = make_user()
    r = client.post("/api/auth/forgot", json={"email": email})
    assert r.status_code == 200 and "otp" not in r.json()
    code = _otp(db, email)
    assert code and len(code) == 6 and code.isdigit()
    r = client.post("/api/auth/reset", json={"email": email, "otp": code, "new_password": "matkhaumoi"})
    assert r.status_code == 200
    login(client, email, "matkhaumoi")
    assert _otp(db, email) is None  # mã chỉ dùng được một lần


def test_forgot_gives_the_same_answer_for_unknown_emails(client, make_user):
    email, _ = make_user()
    known = client.post("/api/auth/forgot", json={"email": email}).json()
    unknown = client.post("/api/auth/forgot", json={"email": unique_email()}).json()
    assert known == unknown


def test_otp_is_cancelled_after_five_wrong_tries(client, db, make_user):
    email, _ = make_user()
    client.post("/api/auth/forgot", json={"email": email})
    code = _otp(db, email)
    wrong = "000000" if code != "000000" else "111111"
    codes = [client.post("/api/auth/reset", json={"email": email, "otp": wrong, "new_password": "x"}).status_code for _ in range(5)]
    assert codes == [400, 400, 400, 400, 429]
    assert _otp(db, email) is None
    assert client.post("/api/auth/reset", json={"email": email, "otp": code, "new_password": "x"}).status_code == 400


def test_otp_requests_are_limited(client, make_user):
    email, _ = make_user()
    codes = [client.post("/api/auth/forgot", json={"email": email}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_reset_with_unknown_email_or_odd_input_fails_cleanly(client):
    assert client.post("/api/auth/reset", json={"email": unique_email(), "otp": "123456", "new_password": "x"}).status_code == 400
    assert client.post("/api/auth/reset", json={"email": unique_email(), "otp": "１２３", "new_password": "x"}).status_code == 400
