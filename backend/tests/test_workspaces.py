"""Nhóm: mời, vai trò, đổi tên, xóa, rời nhóm và xóa người dùng."""
import models
from conftest import user_id, visit


def _workspace(client, owner, name="Nhóm"):
    return client.post("/api/workspaces", headers=owner, json={"name": name}).json()["workspace_id"]


def _invite(client, owner, ws, email, role):
    return client.post(f"/api/workspaces/{ws}/invite", headers=owner, json={"email": email, "role_in_workspace": role})


def test_invite_and_role_validation(client, make_user):
    _, owner = make_user()
    member_email, _ = make_user()
    ws = _workspace(client, owner)
    assert _invite(client, owner, ws, member_email, "superadmin").status_code == 400
    assert _invite(client, owner, ws, member_email, "viewer").status_code == 200
    assert _invite(client, owner, ws, member_email, "viewer").status_code == 400  # đã ở trong nhóm
    members = client.get(f"/api/workspaces/{ws}/members", headers=owner).json()["members"]
    mid = next(m["user_id"] for m in members if m["email"] == member_email)
    assert client.put(f"/api/workspaces/{ws}/members/{mid}", headers=owner, json={"role_in_workspace": "boss"}).status_code == 400
    assert client.put(f"/api/workspaces/{ws}/members/{mid}", headers=owner, json={"role_in_workspace": "editor"}).status_code == 200


def test_only_owner_can_rename_or_delete(client, make_user):
    _, owner = make_user()
    editor_email, editor = make_user()
    ws = _workspace(client, owner)
    _invite(client, owner, ws, editor_email, "editor")
    assert client.put(f"/api/workspaces/{ws}", headers=editor, json={"name": "Tên lạ"}).status_code == 403
    assert client.delete(f"/api/workspaces/{ws}", headers=editor).status_code == 403
    assert client.put(f"/api/workspaces/{ws}", headers=owner, json={"name": "  "}).status_code == 400
    assert client.put(f"/api/workspaces/{ws}", headers=owner, json={"name": "Tên mới"}).status_code == 200
    names = [w["name"] for w in client.get("/api/workspaces", headers=owner).json()["workspaces"]]
    assert "Tên mới" in names


def test_deleting_a_workspace_removes_its_links_and_clicks(client, db, make_user, make_link):
    _, owner = make_user()
    ws = _workspace(client, owner)
    code = make_link(owner, workspace_id=ws)
    visit(client, code)
    assert client.delete(f"/api/workspaces/{ws}", headers=owner).status_code == 200
    db.expire_all()
    assert db.query(models.Link).filter(models.Link.short_code == code).count() == 0
    assert db.query(models.WorkspaceMember).filter(models.WorkspaceMember.workspace_id == ws).count() == 0
    assert visit(client, code).status_code == 404


def test_leaving_rules(client, make_user):
    owner_email, owner = make_user()
    member_email, member = make_user()
    ws = _workspace(client, owner)
    _invite(client, owner, ws, member_email, "viewer")
    # Chủ nhóm duy nhất không được rời
    assert client.post(f"/api/workspaces/{ws}/leave", headers=owner).status_code == 400
    # Thành viên rời được và mất quyền xem
    assert client.post(f"/api/workspaces/{ws}/leave", headers=member).status_code == 200
    assert client.get(f"/api/all-links?workspace_id={ws}", headers=member).status_code == 403
    # Khi đã có chủ nhóm khác thì chủ nhóm cũ rời được
    _invite(client, owner, ws, member_email, "viewer")
    mid = next(m["user_id"] for m in client.get(f"/api/workspaces/{ws}/members", headers=owner).json()["members"] if m["email"] == member_email)
    client.put(f"/api/workspaces/{ws}/members/{mid}", headers=owner, json={"role_in_workspace": "owner"})
    assert client.post(f"/api/workspaces/{ws}/leave", headers=owner).status_code == 200


def test_deleting_a_user_hands_workspaces_to_a_member(client, db, make_user, make_link, admin):
    owner_email, owner = make_user()
    member_email, member = make_user()
    ws = _workspace(client, owner)
    _invite(client, owner, ws, member_email, "editor")
    team_code = make_link(owner, workspace_id=ws)
    personal_code = make_link(owner)
    visit(client, personal_code)

    assert client.delete(f"/api/admin/users/{user_id(db, owner_email)}", headers=admin).status_code == 200
    db.expire_all()
    roles = {m.user_id: m.role_in_workspace for m in db.query(models.WorkspaceMember).filter(models.WorkspaceMember.workspace_id == ws)}
    assert roles == {user_id(db, member_email): "owner"}
    assert db.query(models.Link).filter(models.Link.short_code == team_code).count() == 1  # liên kết nhóm được giữ
    assert db.query(models.Link).filter(models.Link.short_code == personal_code).count() == 0
    assert client.put(f"/api/workspaces/{ws}", headers=member, json={"name": "Của tôi"}).status_code == 200


def test_deleting_the_last_member_removes_the_workspace(client, db, make_user, make_link, admin):
    owner_email, owner = make_user()
    ws = _workspace(client, owner)
    make_link(owner, workspace_id=ws)
    client.delete(f"/api/admin/users/{user_id(db, owner_email)}", headers=admin)
    db.expire_all()
    assert db.query(models.Workspace).filter(models.Workspace.id == ws).count() == 0
    assert db.query(models.Link).filter(models.Link.workspace_id == ws).count() == 0
