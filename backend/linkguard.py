"""Liên kết không bao giờ chết (Link Guard).

Mỗi liên kết được:
  1. gắn với một bản lưu trên Internet Archive (Wayback Machine): lấy bản lưu tốt
     gần nhất đã có, và nếu được thì yêu cầu lưu một bản mới;
  2. kiểm tra định kỳ xem trang gốc còn sống không (404, 410, lỗi máy chủ, không
     kết nối được...). Hỏng liên tiếp LINK_BROKEN_AFTER lần thì coi là "đã hỏng".

Khi trang gốc đã hỏng và có bản lưu, khách mở liên kết sẽ thấy trang chuyển sang
bản lưu thay vì một trang lỗi (xem main.perform_tracking_and_redirect).

Máy chủ chỉ gọi tới các địa chỉ công khai: địa chỉ nội bộ (localhost, 10.x,
192.168.x, 169.254.x...) bị bỏ qua để không thể dùng tính năng này dò mạng nội bộ
(SSRF).
"""
import ipaddress
import queue
import socket
import threading
import time
from datetime import datetime, timedelta
from typing import Optional, Tuple
from urllib.parse import urljoin, urlparse

import requests

import config
import models
from database import SessionLocal

USER_AGENT = "Mozilla/5.0 (compatible; SLinkTrack-LinkGuard/1.0; +link health check)"
OK, BROKEN, UNKNOWN = "ok", "broken", "unknown"
MAX_REDIRECTS = 5
AVAILABLE_API = "https://archive.org/wayback/available"
CDX_API = "https://web.archive.org/cdx/search/cdx"
SAVE_API = "https://web.archive.org/save"


# ---------------------------------------------------------------- kiểm tra trang
def is_public_host(host: str) -> bool:
    """True nếu mọi địa chỉ IP của host đều là địa chỉ công khai."""
    if not host:
        return False
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return True  # không phân giải được: để requests báo lỗi "không kết nối được"
    for info in infos:
        ip = ipaddress.ip_address(info[4][0].split("%")[0])
        if not ip.is_global:
            return False
    return True


def probe(url: str) -> Tuple[str, str]:
    """Mở thử url. Trả về (kết quả, chi tiết) với kết quả là:
    "ok"      trang trả 2xx / 3xx
    "dead"    404, 410, lỗi 5xx, không kết nối được, hết thời gian chờ, lỗi chứng chỉ
    "unsure"  trang chặn máy (401, 403, 429...) hoặc là địa chỉ nội bộ: không kết luận
    """
    current = url
    for _ in range(MAX_REDIRECTS + 1):
        host = urlparse(current).hostname or ""
        if not is_public_host(host):
            return "unsure", "Địa chỉ nội bộ, không kiểm tra"
        try:
            r = requests.head(current, allow_redirects=False, timeout=config.LINK_CHECK_TIMEOUT, headers={"User-Agent": USER_AGENT})
            if r.status_code in (403, 405, 501) or (r.status_code >= 400 and r.status_code not in (404, 410)):
                # Nhiều trang không nhận HEAD: thử lại bằng GET (không tải nội dung)
                r = requests.get(current, allow_redirects=False, timeout=config.LINK_CHECK_TIMEOUT, headers={"User-Agent": USER_AGENT}, stream=True)
                r.close()
        except requests.exceptions.SSLError:
            return "dead", "Lỗi chứng chỉ HTTPS"
        except requests.exceptions.Timeout:
            return "dead", "Quá thời gian chờ"
        except requests.exceptions.RequestException:
            return "dead", "Không kết nối được tới trang"
        if r.is_redirect and r.headers.get("location"):
            current = urljoin(current, r.headers["location"])
            continue
        code = r.status_code
        if code < 400:
            return "ok", f"HTTP {code}"
        if code in (404, 410) or code >= 500:
            return "dead", f"HTTP {code}"
        return "unsure", f"HTTP {code} (trang chặn kiểm tra tự động)"
    return "dead", "Chuyển hướng quá nhiều lần"


def apply_probe(link: models.Link, result: str, detail: str, now: Optional[datetime] = None):
    """Cập nhật trạng thái sức khỏe của liên kết từ một lần kiểm tra."""
    now = now or datetime.utcnow()
    link.health_checked_at = now
    link.health_detail = detail
    if result == "ok":
        link.health = OK
        link.health_fails = 0
        link.broken_since = None
    elif result == "dead":
        link.health_fails = (link.health_fails or 0) + 1
        if link.health_fails >= config.LINK_BROKEN_AFTER:
            if link.health != BROKEN:
                link.broken_since = now
            link.health = BROKEN
        elif link.health != BROKEN:
            link.health = link.health or UNKNOWN
    else:
        if link.health not in (OK, BROKEN):
            link.health = UNKNOWN


# ---------------------------------------------------------------- bản lưu
def _snapshot(timestamp: str, original: str) -> Optional[Tuple[str, datetime]]:
    try:
        when = datetime.strptime(timestamp, "%Y%m%d%H%M%S")
    except (TypeError, ValueError):
        return None
    return f"https://web.archive.org/web/{timestamp}/{original}", when


def find_snapshot(url: str) -> Optional[Tuple[str, datetime]]:
    """Bản lưu tốt (HTTP 200) mới nhất của url trên Wayback Machine, nếu có.
    Hỏi API nhanh trước (khoảng 1 giây); API này chỉ trả bản gần nhất, nên nếu bản đó
    là trang lỗi thì tra chỉ mục CDX (chậm hơn) để tìm bản tốt mới nhất."""
    headers = {"User-Agent": USER_AGENT}
    try:
        r = requests.get(AVAILABLE_API, params={"url": url}, timeout=20, headers=headers)
        closest = r.json().get("archived_snapshots", {}).get("closest") or {}
        if closest.get("available") and str(closest.get("status", "")).startswith("2"):
            snap = _snapshot(closest.get("timestamp"), url)
            if snap:
                return snap
    except (requests.exceptions.RequestException, ValueError, AttributeError):
        pass
    try:
        r = requests.get(CDX_API, params={"url": url, "filter": "statuscode:200", "fl": "timestamp,original", "output": "json", "limit": "-1"}, timeout=40, headers=headers)
        rows = r.json() if r.text.strip() else []
    except (requests.exceptions.RequestException, ValueError):
        return None
    if len(rows) < 2 or len(rows[-1]) < 2:  # dòng đầu là tên cột
        return None
    return _snapshot(rows[-1][0], rows[-1][1])


def request_save(url: str) -> bool:
    """Yêu cầu Wayback Machine lưu bản mới. Có ARCHIVE_ORG_KEY / SECRET thì dùng API
    chính thức (đáng tin cậy); không có thì thử lưu ẩn danh (thường bị giới hạn)."""
    headers = {"User-Agent": USER_AGENT}
    try:
        if config.ARCHIVE_ORG_KEY and config.ARCHIVE_ORG_SECRET:
            headers.update({"Accept": "application/json", "Authorization": f"LOW {config.ARCHIVE_ORG_KEY}:{config.ARCHIVE_ORG_SECRET}"})
            r = requests.post(SAVE_API, data={"url": url, "skip_first_archive": "1"}, timeout=30, headers=headers)
            job = (r.json() or {}).get("job_id") if r.ok else None
            for _ in range(12):  # chờ tối đa khoảng 1 phút
                if not job:
                    return False
                time.sleep(5)
                s = requests.get(f"{SAVE_API}/status/{job}", timeout=20, headers=headers).json()
                if s.get("status") == "success":
                    return True
                if s.get("status") == "error":
                    return False
            return False
        r = requests.get(f"{SAVE_API}/{url}", timeout=90, headers=headers)
        return r.ok
    except (requests.exceptions.RequestException, ValueError):
        return False


def refresh_archive(link: models.Link, now: Optional[datetime] = None, save: bool = True) -> bool:
    """Gắn / làm mới bản lưu cho liên kết. Không bao giờ lưu đè khi trang gốc đang hỏng
    (nếu không sẽ lưu luôn trang lỗi). Trả về True nếu có thay đổi."""
    now = now or datetime.utcnow()
    stale = not link.archived_at or link.archived_at < now - timedelta(days=config.ARCHIVE_REFRESH_DAYS)
    if not stale:
        return False
    if save and link.health == OK and config.ARCHIVE_SAVE:
        request_save(link.original_url)
    snap = find_snapshot(link.original_url)
    link.archive_checked_at = now
    if snap and (not link.archived_at or snap[1] > link.archived_at):
        link.archive_url, link.archived_at = snap
        return True
    return False


def check_link(link: models.Link, archive: bool = True):
    """Một lượt đầy đủ: kiểm tra trang gốc rồi gắn / làm mới bản lưu."""
    result, detail = probe(link.original_url)
    apply_probe(link, result, detail)
    if archive:
        refresh_archive(link)


# ---------------------------------------------------------------- chạy nền
_queue: "queue.Queue[int]" = queue.Queue()
_stop = threading.Event()
_thread: Optional[threading.Thread] = None


def check_soon(link_id: int):
    """Đưa liên kết vào hàng đợi để kiểm tra + lưu bản sao ngay (liên kết mới tạo)."""
    if _thread and _thread.is_alive():
        _queue.put(link_id)


def _run_one(link_id: int):
    db = SessionLocal()
    try:
        link = db.query(models.Link).filter(models.Link.id == link_id).first()
        if link:
            check_link(link)
            db.commit()
    except Exception as e:  # không để một liên kết lỗi làm dừng cả luồng
        db.rollback()
        print(f"LinkGuard: lỗi khi kiểm tra liên kết {link_id}: {e}")
    finally:
        db.close()


def due_link_ids(db, now: Optional[datetime] = None, limit: int = 50):
    """Liên kết đang chạy cần kiểm tra: chưa kiểm tra lần nào, quá LINK_CHECK_HOURS,
    hoặc đang hỏng và đã quá 1 giờ (để phát hiện trang sống lại)."""
    now = now or datetime.utcnow()
    regular = now - timedelta(hours=config.LINK_CHECK_HOURS)
    retry = now - timedelta(hours=1)
    q = db.query(models.Link.id).filter(models.Link.status == "active").filter(
        (models.Link.health_checked_at == None)  # noqa: E711
        | (models.Link.health_checked_at < regular)
        | ((models.Link.health != OK) & (models.Link.health_checked_at < retry))
    ).order_by(models.Link.health_checked_at.is_(None).desc(), models.Link.health_checked_at)
    return [row[0] for row in q.limit(limit).all()]


def _loop():
    next_sweep = time.monotonic() + 15  # để máy chủ khởi động xong trước đã
    while not _stop.is_set():
        try:
            link_id = _queue.get(timeout=1)
            _run_one(link_id)
            continue
        except queue.Empty:
            pass
        if time.monotonic() >= next_sweep:
            db = SessionLocal()
            try:
                ids = due_link_ids(db)
            finally:
                db.close()
            for link_id in ids:
                if _stop.is_set():
                    break
                _run_one(link_id)
                _stop.wait(2)  # lịch sự với các trang web và Internet Archive
            next_sweep = time.monotonic() + config.LINK_GUARD_POLL_MINUTES * 60


def start():
    global _thread
    if not config.LINK_GUARD or (_thread and _thread.is_alive()):
        return
    _stop.clear()
    _thread = threading.Thread(target=_loop, name="link-guard", daemon=True)
    _thread.start()
    print("LinkGuard: đang theo dõi các liên kết")


def stop():
    _stop.set()
