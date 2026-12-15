"""Liên kết không bao giờ chết: kiểm tra trang gốc, bản lưu, trang chuyển hướng dự phòng.
Mọi lời gọi mạng đều được thay bằng bản giả nên kiểm thử chạy không cần Internet."""
import json
import os
import sqlite3
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

import pytest
import requests

import config
import linkguard
import models
from conftest import visit

ARCHIVE = "https://web.archive.org/web/20240101000000/https://example.com/old"


class FakeResponse:
    def __init__(self, status, location=None, payload=None):
        self.text = json.dumps(payload) if payload is not None else ""
        self.status_code = status
        self.headers = {"location": location} if location else {}
        self._payload = payload
        self.ok = status < 400

    @property
    def is_redirect(self):
        return self.status_code in (301, 302, 303, 307, 308) and "location" in self.headers

    def json(self):
        return self._payload

    def close(self):
        pass


@pytest.fixture
def web(monkeypatch):
    """Giả lập Internet: pages[url] = mã trạng thái, (mã, chuyển tới) hoặc một ngoại lệ."""
    pages = {}
    calls = []

    def fake(method):
        def _call(url, **kwargs):
            calls.append((method, url))
            page = pages.get(url, 404)
            if isinstance(page, Exception):
                raise page
            if isinstance(page, tuple):
                return FakeResponse(page[0], location=page[1])
            return FakeResponse(page)
        return _call

    monkeypatch.setattr(linkguard.requests, "head", fake("HEAD"))
    monkeypatch.setattr(linkguard.requests, "get", fake("GET"))
    monkeypatch.setattr(linkguard, "is_public_host", lambda host: host not in ("localhost", "10.0.0.5"))
    return pages, calls


# ---------------------------------------------------------------- kiểm tra trang
def test_probe_classifies_pages(web):
    pages, _ = web
    pages.update({
        "https://site.vn/ok": 200,
        "https://site.vn/gone": 410,
        "https://site.vn/error": 503,
        "https://site.vn/blocked": 403,
        "https://site.vn/slow": requests.exceptions.Timeout(),
        "https://site.vn/nodns": requests.exceptions.ConnectionError(),
        "https://site.vn/old": (301, "/new"),
        "https://site.vn/new": 200,
        "https://site.vn/to-inside": (302, "http://10.0.0.5/admin"),
    })
    assert linkguard.probe("https://site.vn/ok") == ("ok", "HTTP 200")
    assert linkguard.probe("https://site.vn/missing") == ("dead", "HTTP 404")
    assert linkguard.probe("https://site.vn/gone")[0] == "dead"
    assert linkguard.probe("https://site.vn/error")[0] == "dead"
    assert linkguard.probe("https://site.vn/blocked")[0] == "unsure"
    assert linkguard.probe("https://site.vn/slow") == ("dead", "Quá thời gian chờ")
    assert linkguard.probe("https://site.vn/nodns")[0] == "dead"
    assert linkguard.probe("https://site.vn/old") == ("ok", "HTTP 200")  # đi theo chuyển hướng


def test_probe_never_calls_private_addresses(web):
    pages, calls = web
    pages["https://site.vn/to-inside"] = (302, "http://10.0.0.5/admin")
    assert linkguard.probe("http://localhost:8000/")[0] == "unsure"
    assert linkguard.probe("https://site.vn/to-inside")[0] == "unsure"
    assert all("10.0.0.5" not in url and "localhost" not in url for _, url in calls)


def test_private_hosts_are_detected():
    assert not linkguard.is_public_host("localhost")
    assert not linkguard.is_public_host("127.0.0.1")
    assert not linkguard.is_public_host("192.168.1.10")
    assert not linkguard.is_public_host("169.254.169.254")
    assert linkguard.is_public_host("8.8.8.8")


def test_link_is_broken_only_after_repeated_failures():
    link = models.Link(health="unknown", health_fails=0)
    linkguard.apply_probe(link, "dead", "HTTP 404")
    assert link.health == "unknown" and link.broken_since is None
    linkguard.apply_probe(link, "dead", "HTTP 404")
    assert link.health == "broken" and link.broken_since is not None
    since = link.broken_since
    linkguard.apply_probe(link, "dead", "HTTP 404")
    assert link.broken_since == since  # vẫn tính từ lần hỏng đầu
    linkguard.apply_probe(link, "unsure", "HTTP 403")
    assert link.health == "broken"  # một lần không chắc chắn không xóa trạng thái hỏng
    linkguard.apply_probe(link, "ok", "HTTP 200")
    assert link.health == "ok" and link.health_fails == 0 and link.broken_since is None


# ---------------------------------------------------------------- bản lưu
def _snapshot_api(monkeypatch, closest, saves, cdx_rows=None):
    def fake_get(url, **kwargs):
        if url == linkguard.AVAILABLE_API:
            return FakeResponse(200, payload={"archived_snapshots": {"closest": closest} if closest else {}})
        if url == linkguard.CDX_API:
            return FakeResponse(200, payload=[["timestamp", "original"], *(cdx_rows or [])] if cdx_rows else [])
        saves.append(url)
        return FakeResponse(200)
    monkeypatch.setattr(linkguard.requests, "get", fake_get)


def test_archive_uses_the_latest_good_snapshot(monkeypatch):
    saves = []
    _snapshot_api(monkeypatch, {"available": True, "status": "200", "url": "http://web.archive.org/web/20240101000000/https://example.com/old", "timestamp": "20240101000000"}, saves)
    link = models.Link(original_url="https://example.com/old", health="ok")
    assert linkguard.refresh_archive(link) is True
    assert link.archive_url == ARCHIVE and link.archived_at == datetime(2024, 1, 1)
    assert saves == [f"{linkguard.SAVE_API}/https://example.com/old"]  # trang còn sống: xin lưu bản mới


def test_archive_ignores_snapshots_of_error_pages(monkeypatch):
    _snapshot_api(monkeypatch, {"available": True, "status": "404", "url": "http://web.archive.org/web/2024/x", "timestamp": "20240101000000"}, [])
    link = models.Link(original_url="https://example.com/x", health="ok")
    assert linkguard.refresh_archive(link) is False and link.archive_url is None


def test_falls_back_to_the_latest_good_capture_in_the_index(monkeypatch):
    # API nhanh chỉ trả bản gần nhất là trang lỗi: tra chỉ mục CDX lấy bản 200 mới nhất
    closest = {"available": True, "status": "404", "url": "http://web.archive.org/web/2026/x", "timestamp": "20260101000000"}
    rows = [["20190101000000", "https://example.com/x"], ["20210503140021", "https://example.com/x"]]
    _snapshot_api(monkeypatch, closest, [], cdx_rows=rows)
    link = models.Link(original_url="https://example.com/x", health="broken")
    assert linkguard.refresh_archive(link) is True
    assert link.archive_url == "https://web.archive.org/web/20210503140021/https://example.com/x"
    assert link.archived_at == datetime(2021, 5, 3, 14, 0, 21)


def test_never_saves_a_copy_of_a_broken_page(monkeypatch):
    saves = []
    _snapshot_api(monkeypatch, None, saves)
    link = models.Link(original_url="https://example.com/x", health="broken")
    linkguard.refresh_archive(link)
    assert saves == []


# ---------------------------------------------------------------- khách mở liên kết
def _set(db, code, **fields):
    link = db.query(models.Link).filter(models.Link.short_code == code).first()
    for k, v in fields.items():
        setattr(link, k, v)
    db.commit()


def test_visitors_of_a_dead_link_get_the_saved_copy(client, db, make_link, make_user):
    _, h = make_user()
    code = make_link(h, url="https://example.com/old", params="utm_source=qr")
    _set(db, code, health="broken", archive_url=ARCHIVE, archived_at=datetime(2024, 1, 1), broken_since=datetime.utcnow())
    r = visit(client, code)
    assert r.status_code == 200 and "Trang gốc không còn truy cập được" in r.text
    assert ARCHIVE in r.text and "https://example.com/old?utm_source=qr" in r.text and "01/01/2024" in r.text
    # Lượt click vẫn được ghi nhận
    assert client.get(f"/api/analytics/{code}", headers=h).json()["summary"]["total_clicks"] == 1


def test_password_links_also_fall_back_after_the_password(client, db, make_link):
    code = make_link(url="https://example.com/old", password="bimat")
    _set(db, code, health="broken", archive_url=ARCHIVE)
    assert "Mật khẩu yêu cầu" in visit(client, code).text
    r = client.post(f"/{code}", data={"password": "bimat"}, follow_redirects=False)
    assert r.status_code == 200 and ARCHIVE in r.text


def test_healthy_or_unsaved_links_redirect_normally(client, db, make_link):
    ok = make_link(url="https://example.com/a")
    _set(db, ok, health="ok", archive_url=ARCHIVE)
    assert visit(client, ok).status_code == 307
    no_copy = make_link(url="https://example.com/b")
    _set(db, no_copy, health="broken")
    assert visit(client, no_copy).status_code == 307


def test_fallback_page_escapes_addresses(client, db, make_link):
    code = make_link(url="https://example.com/a?x=%22%3E%3Cscript%3E")
    _set(db, code, health="broken", archive_url='https://web.archive.org/web/1/"><script>alert(1)</script>')
    assert "<script>alert(1)</script>" not in visit(client, code).text


# ---------------------------------------------------------------- API
def test_link_list_reports_guard_state(client, db, make_link, make_user):
    _, h = make_user()
    code = make_link(h)
    _set(db, code, health="broken", archive_url=ARCHIVE, archived_at=datetime(2024, 1, 1), broken_since=datetime(2024, 2, 1))
    link = next(l for l in client.get("/api/all-links", headers=h).json() if l["short_code"] == code)
    assert link["health"] == "broken" and link["archive_url"] == ARCHIVE
    assert link["archived_at"] == "2024-01-01T00:00:00Z" and link["broken_since"].startswith("2024-02-01")


def test_check_now(client, monkeypatch, make_link, make_user):
    _, owner = make_user()
    _, stranger = make_user()
    code = make_link(owner)
    monkeypatch.setattr(linkguard, "probe", lambda url: ("dead", "HTTP 404"))
    monkeypatch.setattr(linkguard, "find_snapshot", lambda url: (ARCHIVE, datetime(2024, 1, 1)))
    assert client.post(f"/api/links/{code}/check").status_code == 401
    assert client.post(f"/api/links/{code}/check", headers=stranger).status_code == 403
    r = client.post(f"/api/links/{code}/check", headers=owner).json()
    # Người dùng tự kiểm tra: thử lại ngay nên kết luận "hỏng" trong một lần bấm
    assert r["health"] == "broken" and r["archive_url"] == ARCHIVE
    monkeypatch.setattr(linkguard, "probe", lambda url: ("ok", "HTTP 200"))
    assert client.post(f"/api/links/{code}/check", headers=owner).json()["health"] == "ok"


def test_check_now_is_rate_limited(client, monkeypatch, make_link, make_user):
    _, h = make_user()
    code = make_link(h)
    monkeypatch.setattr(linkguard, "probe", lambda url: ("ok", "HTTP 200"))
    monkeypatch.setattr(linkguard, "find_snapshot", lambda url: None)
    codes = [client.post(f"/api/links/{code}/check", headers=h).status_code for _ in range(21)]
    assert codes[:20] == [200] * 20 and codes[20] == 429


def test_admin_changing_the_destination_resets_the_guard(client, db, admin, make_link):
    code = make_link(url="https://example.com/a")
    _set(db, code, health="broken", archive_url=ARCHIVE, health_fails=3)
    link_id = db.query(models.Link).filter(models.Link.short_code == code).first().id
    assert client.put(f"/api/admin/links/{link_id}", headers=admin, json={"original_url": "https://example.com/b"}).status_code == 200
    db.expire_all()
    link = db.query(models.Link).get(link_id)
    assert (link.health, link.archive_url, link.health_fails) == ("unknown", None, 0)


def test_due_links_selection(db, make_link):
    now = datetime.utcnow()
    fresh = make_link()
    stale = make_link()
    broken = make_link()
    paused = make_link()
    _set(db, fresh, health="ok", health_checked_at=now - timedelta(hours=1))
    _set(db, stale, health="ok", health_checked_at=now - timedelta(hours=config.LINK_CHECK_HOURS + 1))
    _set(db, broken, health="broken", health_checked_at=now - timedelta(hours=2))
    _set(db, paused, status="paused")
    codes = {l.short_code for l in db.query(models.Link).filter(models.Link.id.in_(linkguard.due_link_ids(db, limit=10_000)))}
    assert {stale, broken} <= codes and fresh not in codes and paused not in codes


# ---------------------------------------------------------------- nâng cấp cơ sở dữ liệu cũ
def test_old_database_gets_the_new_columns(tmp_path):
    old = tmp_path / "old.db"
    con = sqlite3.connect(old)
    con.execute("CREATE TABLE links (id INTEGER PRIMARY KEY, original_url TEXT NOT NULL, short_code VARCHAR UNIQUE NOT NULL, domain_id INTEGER, workspace_id INTEGER, user_id INTEGER, status VARCHAR, password_hash VARCHAR, expired_at DATETIME, created_at DATETIME)")
    con.execute("INSERT INTO links (original_url, short_code, status) VALUES ('https://example.com', 'cu', 'active')")
    con.commit()
    con.close()
    env = dict(os.environ, DATABASE_URL=f"sqlite:///{old.as_posix()}", LINK_GUARD="false")
    backend = Path(__file__).resolve().parents[1]
    subprocess.run([sys.executable, "-c", "import main"], cwd=backend, env=env, check=True, capture_output=True)
    con = sqlite3.connect(old)
    cols = {row[1] for row in con.execute("PRAGMA table_info(links)")}
    con.close()
    assert {"name", "params", "health", "archive_url", "archived_at", "broken_since"} <= cols
