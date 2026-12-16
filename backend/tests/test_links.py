"""Rút gọn, chuyển hướng, ghi click, mật khẩu liên kết, trang lỗi cho khách, sửa / tạm dừng / xóa."""
from datetime import datetime, timedelta, timezone

import pytest

import models
from conftest import visit

IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1"


def test_anonymous_shorten_and_redirect(client, make_link):
    code = make_link(url="https://example.com/khach")
    r = visit(client, code)
    assert r.status_code == 307 and r.headers["location"] == "https://example.com/khach"


def test_params_are_appended_on_redirect(client, make_link, make_user):
    _, h = make_user()
    code = make_link(h, url="https://example.com/a?x=1", params="utm_source=test")
    assert visit(client, code).headers["location"] == "https://example.com/a?x=1&utm_source=test"


def test_click_is_recorded_with_device_and_source(client, db, make_link, make_user):
    _, h = make_user()
    code = make_link(h)
    visit(client, code, **{"User-Agent": IPHONE, "Referer": "https://www.facebook.com/"})
    data = client.get(f"/api/analytics/{code}", headers=h).json()
    assert data["summary"]["total_clicks"] == 1
    assert data["charts"]["devices"] == {"Mobile (Điện thoại)": 1}
    assert data["charts"]["traffic_sources"] == {"Facebook": 1}


@pytest.mark.parametrize("alias", ["docs", "API", "admin", "a b", "x/y", "q?x=1", "ab", "a" * 41])
def test_invalid_or_reserved_aliases_are_rejected(client, alias):
    r = client.post("/api/shorten", json={"url": "https://example.com/a", "alias": alias})
    assert r.status_code == 400


def test_valid_alias_is_used_and_must_be_unique(client, make_link):
    code = make_link(alias="hop-le_123")
    assert code == "hop-le_123"
    assert client.post("/api/shorten", json={"url": "https://example.com/b", "alias": "hop-le_123"}).status_code == 400


@pytest.mark.parametrize("url", ["khong phai link", "javascript:alert(1)", "ftp://example.com/x", "https://", "http://no-dot"])
def test_invalid_destinations_are_rejected(client, url):
    assert client.post("/api/shorten", json={"url": url}).status_code == 400


@pytest.mark.parametrize("url", ["https://example.com", "http://localhost:3000/x", "https://sub.example.vn/path?q=1#top"])
def test_valid_destinations_are_accepted(client, url):
    assert client.post("/api/shorten", json={"url": url}).status_code == 200


def test_qr_code_is_a_png(client, make_link):
    r = client.get(f"/api/qrcode/{make_link()}")
    assert r.status_code == 200 and r.content[:4] == b"\x89PNG"


def test_password_protected_link(client, make_link):
    code = make_link(url="https://example.com/secret", password="bimat")
    assert "Mật khẩu yêu cầu" in visit(client, code).text
    wrong = client.post(f"/{code}", data={"password": "sai"}, follow_redirects=False)
    assert wrong.status_code == 200 and "không chính xác" in wrong.text
    right = client.post(f"/{code}", data={"password": "bimat"}, follow_redirects=False)
    # 303 (không phải 307): trình duyệt mở trang gốc bằng GET, không gửi kèm mật khẩu sang trang đích
    assert right.status_code == 303 and right.headers["location"] == "https://example.com/secret"


def test_link_password_is_not_forwarded_to_the_destination(client, make_link):
    code = make_link(url="https://example.com/form", params="utm_source=qr", password="bimat")
    r = client.post(f"/{code}", data={"password": "bimat"}, follow_redirects=False)
    assert r.status_code == 303
    assert "bimat" not in r.headers["location"]
    # Liên kết không có mật khẩu mở bằng POST cũng không được chuyển tiếp dữ liệu form
    plain = make_link(url="https://example.com/plain")
    assert client.post(f"/{plain}", data={"password": "x"}, follow_redirects=False).status_code == 303
    assert visit(client, plain).status_code == 307


def test_link_password_guessing_is_limited(client, make_link):
    code = make_link(password="bimat")
    for _ in range(10):
        client.post(f"/{code}", data={"password": "sai"}, follow_redirects=False)
    r = client.post(f"/{code}", data={"password": "bimat"}, follow_redirects=False)
    assert r.status_code == 429 and "quá nhiều lần" in r.text


def test_visitors_get_a_page_for_unknown_paused_and_expired_links(client, make_link, make_user):
    r = visit(client, "khong-ton-tai-xyz")
    assert r.status_code == 404 and "text/html" in r.headers["content-type"] and "Không tìm thấy liên kết" in r.text

    _, h = make_user()
    code = make_link(h)
    client.put(f"/api/links/{code}/toggle", headers=h)
    assert "tạm dừng" in visit(client, code).text

    past = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    expired = make_link(h, expired_at=past)
    r = visit(client, expired)
    assert r.status_code == 404 and "hết hạn" in r.text


def test_edit_expiry_accepts_browser_dates_and_rejects_the_past(client, make_link, make_user):
    _, h = make_user()
    code = make_link(h)
    future = (datetime.now(timezone.utc) + timedelta(days=10)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    assert client.patch(f"/api/links/{code}", headers=h, json={"expired_at": future}).status_code == 200
    past = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    assert client.patch(f"/api/links/{code}", headers=h, json={"expired_at": past}).status_code == 400


def test_active_link_can_only_change_expiry(client, make_link, make_user):
    _, h = make_user()
    code = make_link(h, name="Tên cũ")
    assert client.patch(f"/api/links/{code}", headers=h, json={"name": "Tên mới"}).status_code == 400
    client.put(f"/api/links/{code}/toggle", headers=h)
    assert client.patch(f"/api/links/{code}", headers=h, json={"name": "Tên mới"}).status_code == 200


def test_delete_removes_clicks_and_history(client, db, make_link, make_user):
    _, h = make_user()
    code = make_link(h)
    visit(client, code)
    future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    client.patch(f"/api/links/{code}", headers=h, json={"expired_at": future})
    link_id = db.query(models.Link).filter(models.Link.short_code == code).first().id
    assert client.delete(f"/api/links/{code}", headers=h).status_code == 400  # đang chạy: cần xác nhận
    assert client.delete(f"/api/links/{code}?force=true", headers=h).status_code == 200
    db.expire_all()
    assert db.query(models.ClickLog).filter(models.ClickLog.link_id == link_id).count() == 0
    assert db.query(models.LinkEditHistory).filter(models.LinkEditHistory.link_id == link_id).count() == 0
