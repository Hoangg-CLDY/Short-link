"""Phân quyền: chủ liên kết, vai trò trong nhóm, quản trị viên, quyền xem thống kê và CSV."""
from datetime import datetime, timedelta, timezone

from conftest import visit


def _team(client, make_user, viewer_role="viewer"):
    owner_email, owner = make_user("owner")
    member_email, member = make_user("member")
    ws = client.post("/api/workspaces", headers=owner, json={"name": "Nhóm kiểm thử"}).json()["workspace_id"]
    r = client.post(f"/api/workspaces/{ws}/invite", headers=owner, json={"email": member_email, "role_in_workspace": viewer_role})
    assert r.status_code == 200, r.text
    return ws, owner, member


def test_strangers_cannot_change_personal_links(client, make_link, make_user):
    _, owner = make_user()
    _, stranger = make_user()
    code = make_link(owner)
    future = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    assert client.put(f"/api/links/{code}/toggle", headers=stranger).status_code == 403
    assert client.patch(f"/api/links/{code}", headers=stranger, json={"expired_at": future}).status_code == 403
    assert client.delete(f"/api/links/{code}?force=true", headers=stranger).status_code == 403
    assert visit(client, code).status_code == 307


def test_viewer_can_read_but_not_change_team_links(client, make_link, make_user):
    ws, owner, viewer = _team(client, make_user, "viewer")
    code = make_link(owner, workspace_id=ws)
    assert client.get(f"/api/all-links?workspace_id={ws}", headers=viewer).status_code == 200
    assert client.get(f"/api/analytics/{code}", headers=viewer).status_code == 200
    assert client.put(f"/api/links/{code}/toggle", headers=viewer).status_code == 403
    assert client.delete(f"/api/links/{code}?force=true", headers=viewer).status_code == 403
    assert client.post("/api/shorten", headers=viewer, json={"url": "https://example.com/x", "workspace_id": ws}).status_code == 403


def test_editor_can_change_team_links(client, make_link, make_user):
    ws, owner, editor = _team(client, make_user, "editor")
    code = make_link(editor, workspace_id=ws)
    assert client.put(f"/api/links/{code}/toggle", headers=editor).status_code == 200
    assert client.delete(f"/api/links/{code}", headers=owner).status_code == 200


def test_outsiders_and_anonymous_cannot_add_team_links(client, make_user):
    ws, _, _ = _team(client, make_user)
    _, outsider = make_user()
    assert client.post("/api/shorten", headers=outsider, json={"url": "https://example.com/x", "workspace_id": ws}).status_code == 403
    assert client.post("/api/shorten", json={"url": "https://example.com/x", "workspace_id": ws}).status_code == 401


def test_csv_export_needs_permission(client, make_link, make_user, admin):
    _, owner = make_user()
    _, stranger = make_user()
    code = make_link(owner)
    visit(client, code)
    assert client.get(f"/api/analytics/{code}/export").status_code == 401
    assert client.get(f"/api/analytics/{code}/export", headers=stranger).status_code == 403
    r = client.get(f"/api/analytics/{code}/export", headers=owner)
    assert r.status_code == 200 and "IP Address" in r.text and len(r.text.strip().splitlines()) == 2
    assert client.get(f"/api/analytics/{code}/export", headers=admin).status_code == 200


def test_admin_can_read_any_analytics_but_strangers_cannot(client, make_link, make_user, admin):
    _, owner = make_user()
    _, stranger = make_user()
    code = make_link(owner)
    assert client.get(f"/api/analytics/{code}", headers=admin).status_code == 200
    assert client.get(f"/api/analytics/{code}", headers=stranger).status_code == 403


def test_admin_api_is_admin_only(client, make_user, admin):
    _, member = make_user()
    for path in ("/api/admin/users", "/api/admin/links", "/api/admin/workspaces"):
        assert client.get(path, headers=member).status_code == 403
        assert client.get(path, headers=admin).status_code == 200


def test_alerts_need_login_and_only_show_readable_links(client, make_link, make_user):
    assert client.get("/api/system/alerts").status_code == 401
    _, owner = make_user()
    _, stranger = make_user()
    code = make_link(owner)
    for _ in range(31):
        visit(client, code)
    assert [a["short_code"] for a in client.get("/api/system/alerts", headers=owner).json()["alerts"]] == [code]
    assert client.get("/api/system/alerts", headers=stranger).json()["alerts"] == []


def test_removed_dashboard_endpoint_is_gone(client):
    # Endpoint thống kê toàn hệ thống không cần đăng nhập đã bị bỏ
    assert client.get("/api/dashboard/analytics").status_code == 404
