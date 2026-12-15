"""Tạo dữ liệu demo (tài khoản, liên kết, lượt click, nhóm) khi bật SEED_DEMO=true.

Chỉ chạy nếu tài khoản demo chưa có, nên khởi động lại nhiều lần không tạo trùng.
Hữu ích trên Render gói miễn phí: dữ liệu bị xóa mỗi lần máy chủ khởi động lại.
"""
import random
from datetime import datetime, timedelta

import config
import models
import utils

DEMO_EMAIL = "demo@example.com"
MEMBER_EMAIL = "member@example.com"

DEVICES = [  # (device_type, os, browser, trọng số) — cùng nhãn với phần ghi click thật
    ("Mobile (Điện thoại)", "iOS", "Mobile Safari", 30),
    ("Mobile (Điện thoại)", "Android", "Chrome Mobile", 26),
    ("Desktop (Máy tính vuông)", "Windows", "Chrome", 18),
    ("Desktop (Máy tính vuông)", "Windows", "Edge", 6),
    ("Desktop (Máy tính vuông)", "Mac OS X", "Safari", 8),
    ("Desktop (Máy tính vuông)", "Windows", "Firefox", 3),
    ("Tablet (Máy tính bảng)", "iOS", "Mobile Safari", 6),
    ("Tablet (Máy tính bảng)", "Android", "Chrome Mobile", 3),
]
SOURCES = [  # (traffic_source, referer, trọng số)
    ("Facebook", "https://www.facebook.com/", 34),
    ("Zalo", "https://zalo.me/", 20),
    ("Direct (Trực tiếp / Gõ URL)", None, 16),
    ("Google Search", "https://www.google.com/", 12),
    ("TikTok", "https://www.tiktok.com/", 9),
    ("YouTube", "https://www.youtube.com/", 6),
    ("LinkedIn", "https://www.linkedin.com/", 3),
]

WIKI = "https://vi.wikipedia.org/wiki/"
# Trang đích là các bài Wikipedia có thật (còn sống) để luồng kiểm tra trang gốc báo "ổn"
LINKS = [  # (đuôi, tên, url, tham số, mật khẩu, số ngày còn hạn, trạng thái, số click, của nhóm?)
    ("muadong", "Khuyến mãi mùa đông", WIKI + "M%C3%B9a_%C4%91%C3%B4ng", "utm_source=demo&utm_campaign=winter", None, 60, "active", 128, False),
    ("sukien", "Đăng ký sự kiện", WIKI + "H%E1%BB%99i_ngh%E1%BB%8B", None, None, 45, "active", 74, False),
    ("sanpham", "Trang sản phẩm", WIKI + "%C3%81o_kho%C3%A1c", None, None, None, "active", 52, False),
    ("noibo", "Tài liệu nội bộ", WIKI + "T%C3%A0i_li%E1%BB%87u", None, "matkhau", None, "active", 9, False),
    ("tuyendung", "Tuyển dụng (đã tạm dừng)", WIKI + "Tuy%E1%BB%83n_d%E1%BB%A5ng", None, None, None, "paused", 23, False),
    ("blog-moi", "Bài viết blog", WIKI + "Blog", "utm_source=team", None, None, "active", 31, True),
    # Trang gốc đã ngừng hoạt động (Google Reader đóng năm 2013, trang trả 404) nhưng còn
    # bản lưu trên Internet Archive: minh họa "liên kết không bao giờ chết"
    ("tin-cu", "Trang Google Reader (đã đóng)", "https://www.google.com/reader/about/", None, None, None, "active", 17, False),
]


def _pick(rng, items):
    return rng.choices(items, weights=[i[-1] for i in items], k=1)[0]


def seed(db):
    if db.query(models.User).filter(models.User.email == DEMO_EMAIL).first():
        return False
    rng = random.Random(2026)
    now = datetime.utcnow()

    demo = models.User(email=DEMO_EMAIL, password_hash=utils.hash_password(config.DEMO_PASSWORD), role="member", created_at=now - timedelta(days=30))
    member = models.User(email=MEMBER_EMAIL, password_hash=utils.hash_password(config.DEMO_PASSWORD), role="member", created_at=now - timedelta(days=25))
    db.add_all([demo, member])
    db.flush()

    ws = models.Workspace(name="Nhóm Marketing", created_by=demo.id, created_at=now - timedelta(days=20))
    db.add(ws)
    db.flush()
    db.add_all([
        models.WorkspaceMember(workspace_id=ws.id, user_id=demo.id, role_in_workspace="owner"),
        models.WorkspaceMember(workspace_id=ws.id, user_id=member.id, role_in_workspace="editor"),
    ])

    for code, name, url, params, pw, days_left, status, clicks, in_ws in LINKS:
        if db.query(models.Link).filter(models.Link.short_code == code).first():
            continue  # đuôi đã có người dùng
        created = now - timedelta(days=21)
        link = models.Link(
            short_code=code, name=name, original_url=url, params=params, status=status,
            password_hash=utils.hash_password(pw) if pw else None,
            expired_at=now + timedelta(days=days_left) if days_left else None,
            user_id=(member.id if in_ws else demo.id), workspace_id=(ws.id if in_ws else None), created_at=created,
        )
        if code == "tin-cu":
            link.health, link.health_detail, link.health_fails = "broken", "HTTP 404", 2
            link.health_checked_at, link.broken_since = now - timedelta(hours=3), now - timedelta(days=4)
            link.archive_url = "https://web.archive.org/web/20210503140021/https://www.google.com/reader/about/"
            link.archived_at = datetime(2021, 5, 3, 14, 0, 21)
            link.archive_checked_at = now - timedelta(days=4)
        db.add(link)
        db.flush()
        for _ in range(clicks):
            # Nhiều click hơn vào những ngày gần đây, phân bố theo giờ trong ngày
            age_days = min(int(rng.expovariate(1 / 6)), 20)
            when = now - timedelta(days=age_days, hours=rng.uniform(0, 23), minutes=rng.uniform(0, 59))
            device, os_name, browser, _ = _pick(rng, DEVICES)
            source, referer, _ = _pick(rng, SOURCES)
            db.add(models.ClickLog(
                link_id=link.id, ip_address=f"203.0.113.{rng.randint(1, 254)}", device_type=device, os=os_name,
                browser=browser, traffic_source=source, referer=referer, created_at=when,
            ))
    db.commit()
    return True
