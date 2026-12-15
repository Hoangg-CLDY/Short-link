"""Thống kê theo múi giờ người xem, khoảng thời gian, và dữ liệu demo."""
from datetime import datetime, timedelta

import models
import seed_demo
from conftest import login


def _add_click(db, link_id, when):
    db.add(models.ClickLog(link_id=link_id, ip_address="203.0.113.9", device_type="Desktop (Máy tính vuông)", os="Windows", browser="Chrome", traffic_source="Facebook", created_at=when))
    db.commit()


def _link_id(db, code):
    return db.query(models.Link).filter(models.Link.short_code == code).first().id


def test_days_are_grouped_in_the_viewers_time_zone(client, db, make_user, make_link):
    _, h = make_user()
    code = make_link(h)
    # 20:30 UTC ngày D là 03:30 sáng ngày D+1 ở Việt Nam (UTC+7)
    when = (datetime.utcnow() - timedelta(days=3)).replace(hour=20, minute=30, second=0, microsecond=0)
    _add_click(db, _link_id(db, code), when)
    utc_days = client.get(f"/api/analytics/{code}?tz=0", headers=h).json()["charts"]["clicks_over_time"]
    vn_days = client.get(f"/api/analytics/{code}?tz=420", headers=h).json()["charts"]["clicks_over_time"]
    assert utc_days == {when.strftime("%Y-%m-%d"): 1}
    assert vn_days == {(when + timedelta(days=1)).strftime("%Y-%m-%d"): 1}


def test_today_starts_at_local_midnight(client, db, make_user, make_link):
    _, h = make_user()
    code = make_link(h)
    tz = 420
    local_midnight_utc = datetime(*(datetime.utcnow() + timedelta(minutes=tz)).timetuple()[:3]) - timedelta(minutes=tz)
    lid = _link_id(db, code)
    _add_click(db, lid, local_midnight_utc + timedelta(minutes=5))  # hôm nay theo giờ VN
    _add_click(db, lid, local_midnight_utc - timedelta(minutes=5))  # hôm qua theo giờ VN
    total = client.get(f"/api/analytics/{code}?period=today&tz={tz}", headers=h).json()["summary"]["total_clicks"]
    assert total == 1


def test_periods_filter_clicks(client, db, make_user, make_link):
    _, h = make_user()
    code = make_link(h)
    lid = _link_id(db, code)
    for days in (1, 10, 40):
        _add_click(db, lid, datetime.utcnow() - timedelta(days=days))
    totals = {p: client.get(f"/api/analytics/{code}?period={p}", headers=h).json()["summary"]["total_clicks"] for p in ("7days", "30days")}
    totals["all"] = client.get(f"/api/analytics/{code}", headers=h).json()["summary"]["total_clicks"]
    assert totals == {"7days": 1, "30days": 2, "all": 3}


def test_demo_seed_creates_accounts_links_and_clicks_once(client, db):
    assert seed_demo.seed(db) is True
    assert seed_demo.seed(db) is False  # lần sau bỏ qua
    h = login(client, seed_demo.DEMO_EMAIL, "demo12345")
    links = client.get("/api/all-links", headers=h).json()
    assert len(links) == 6 and any(l["status"] == "paused" for l in links)
    album = next(l for l in links if l["short_code"] == "tin-cu")
    assert album["health"] == "broken" and album["archive_url"].startswith("https://web.archive.org/")
    stats = client.get("/api/analytics/all?period=30days", headers=h).json()
    assert stats["summary"]["total_clicks"] > 200
    assert len(client.get("/api/workspaces", headers=h).json()["workspaces"]) == 1
    login(client, seed_demo.MEMBER_EMAIL, "demo12345")
