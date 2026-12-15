import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Link2, LogOut, Mail, Pencil, Plus, Send, Trash2, UserMinus, Users } from 'lucide-react';
import Modal, { ConfirmModal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { Badge, Button, Card, EmptyState, IconButton, Input, PageHeader, Select, Skeleton } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDate } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { SPRING, fadeUp, stagger } from '../../lib/motion';
import { useWorkspace } from '../../lib/workspace';

const ROLE_TONE = { owner: 'accent', editor: 'success', viewer: 'neutral' };

function RoleBadge({ role }) {
  const { t } = useI18n();
  return (
    <Badge tone={ROLE_TONE[role] || 'neutral'}>
      {role === 'owner' && <Crown className="size-3" aria-hidden />}
      {t(`role.${role}`)}
    </Badge>
  );
}

function MembersModal({ workspace, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const [loadedMembers, setLoadedMembers] = useState({ id: null, list: [] });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('viewer');
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const isOwner = workspace?.role === 'owner';
  // null = đang tải danh sách của nhóm đang mở
  const members = workspace && loadedMembers.id === workspace.id ? loadedMembers.list : null;

  const load = useCallback(async () => {
    if (!workspace) return;
    try {
      const d = await api(`/api/workspaces/${workspace.id}/members`);
      setLoadedMembers({ id: workspace.id, list: d.members || [] });
    } catch (err) {
      toast.error(t('ws.membersFail'), err.message);
      setLoadedMembers({ id: workspace.id, list: [] });
    }
  }, [workspace, toast, t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải bất đồng bộ, state chỉ đổi sau await
    load();
  }, [load]);

  const invite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    try {
      await api(`/api/workspaces/${workspace.id}/invite`, { method: 'POST', body: { email: email.trim(), role_in_workspace: role } });
      toast.success(t('ws.invited'), email.trim());
      setEmail('');
      load();
    } catch (err) {
      toast.error(t('ws.inviteFail'), err.message);
    } finally {
      setInviting(false);
    }
  };

  const changeRole = async (m, next) => {
    try {
      await api(`/api/workspaces/${workspace.id}/members/${m.user_id}`, { method: 'PUT', body: { role_in_workspace: next } });
      toast.success(t('ws.roleChanged'), `${m.email} → ${t(`role.${next}`)}`);
      load();
    } catch (err) {
      toast.error(t('ws.roleFail'), err.message);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/api/workspaces/${workspace.id}/members/${removing.user_id}`, { method: 'DELETE' });
      toast.success(t('ws.removed'), removing.email);
      setRemoving(null);
      load();
    } catch (err) {
      toast.error(t('ws.removeFail'), err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={!!workspace} onClose={onClose} title={t('ws.members')} description={workspace?.name} size="lg">
        {isOwner && (
          <form onSubmit={invite} className="mb-5 flex flex-col gap-2 rounded-xl border border-line bg-surface-2 p-3 sm:flex-row sm:items-end">
            <Input label={t('ws.inviteEmail')} icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@example.com" className="flex-1" />
            <Select label={t('ws.role')} value={role} onChange={(e) => setRole(e.target.value)} className="sm:w-36">
              <option value="viewer">{t('role.viewer')}</option>
              <option value="editor">{t('role.editor')}</option>
            </Select>
            <Button type="submit" icon={Send} loading={inviting} className="h-11">
              {t('ws.invite')}
            </Button>
          </form>
        )}
        <p className="mb-3 text-xs text-dim">{t('ws.rolesHelp')}</p>
        {members === null ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {members.map((m) => (
                <motion.li
                  key={m.user_id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={SPRING}
                  className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent">{m.email[0].toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-fg">
                      {m.email}
                      {m.user_id === user?.id && <span className="ml-1.5 text-xs font-normal text-dim">({t('ws.you')})</span>}
                    </p>
                  </div>
                  {isOwner && m.role_in_workspace !== 'owner' ? (
                    <>
                      <select
                        value={m.role_in_workspace}
                        onChange={(e) => changeRole(m, e.target.value)}
                        aria-label={t('ws.role')}
                        className="h-8 cursor-pointer rounded-lg border border-line-strong bg-surface px-2 text-sm text-fg outline-none focus:border-accent"
                      >
                        <option value="owner">{t('role.owner')}</option>
                        <option value="editor">{t('role.editor')}</option>
                        <option value="viewer">{t('role.viewer')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setRemoving(m)}
                        className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        aria-label={t('ws.remove')}
                        title={t('ws.remove')}
                      >
                        <UserMinus className="size-4" />
                      </button>
                    </>
                  ) : (
                    <RoleBadge role={m.role_in_workspace} />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Modal>
      <ConfirmModal
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={busy}
        title={t('ws.remove')}
        confirmLabel={t('ws.remove')}
        message={removing ? t('ws.removeMsg', { email: removing.email }) : ''}
      />
    </>
  );
}

function CreateWorkspaceModal({ open, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const { refresh, select } = useWorkspace();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const d = await api('/api/workspaces', { method: 'POST', body: { name: name.trim() } });
      toast.success(t('ws.created'), name.trim());
      await refresh();
      select(d.workspace_id);
      setName('');
      onClose();
    } catch (err) {
      toast.error(t('ws.createFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title={t('ws.create')} description={t('ws.createDesc')} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input label={t('ws.name')} icon={Users} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('ws.namePh')} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={loading} disabled={!name.trim()} icon={Plus}>
            {t('ws.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RenameWorkspaceModal({ workspace, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const { refresh } = useWorkspace();
  const [name, setName] = useState('');
  const [forWs, setForWs] = useState(null);
  const [loading, setLoading] = useState(false);
  if (workspace !== forWs) {
    setForWs(workspace);
    if (workspace) setName(workspace.name);
  }
  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      await api(`/api/workspaces/${workspace.id}`, { method: 'PUT', body: { name: name.trim() } });
      toast.success(t('ws.renamed'), name.trim());
      await refresh();
      onClose();
    } catch (err) {
      toast.error(t('ws.renameFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open={!!workspace} onClose={onClose} title={t('ws.rename')} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input label={t('ws.name')} icon={Users} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={loading} disabled={!name.trim()}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Workspaces() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { workspaces, loaded, currentId, select, refresh } = useWorkspace();
  const [create, setCreate] = useState(false);
  const [members, setMembers] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'delete' | 'leave', ws }
  const [busy, setBusy] = useState(false);

  const runConfirm = async () => {
    const { kind, ws } = confirm;
    setBusy(true);
    try {
      if (kind === 'delete') await api(`/api/workspaces/${ws.id}`, { method: 'DELETE' });
      else await api(`/api/workspaces/${ws.id}/leave`, { method: 'POST' });
      toast.success(kind === 'delete' ? t('ws.deleted') : t('ws.left'), ws.name);
      if (ws.id === currentId) select(null);
      setConfirm(null);
      await refresh();
    } catch (err) {
      toast.error(kind === 'delete' ? t('ws.deleteFail') : t('ws.leaveFail'), err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title={t('ws.title')} subtitle={t('ws.sub')} actions={<Button icon={Plus} onClick={() => setCreate(true)}>{t('ws.create')}</Button>} />

      {!loaded ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : workspaces.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title={t('ws.empty.title')} text={t('ws.empty.text')} action={<Button icon={Plus} onClick={() => setCreate(true)}>{t('ws.create')}</Button>} />
        </Card>
      ) : (
        <motion.div variants={stagger(0.07)} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((w) => (
            <motion.div key={w.id} variants={fadeUp} whileHover={{ y: -3 }} transition={SPRING}>
              <Card className={`flex h-full flex-col p-5 ${w.id === currentId ? 'ring-2 ring-accent' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b7cf6] to-[#2dd4bf] text-lg font-bold text-white">{w.name[0].toUpperCase()}</span>
                  <div className="flex items-center gap-1">
                    <RoleBadge role={w.role} />
                    {w.role === 'owner' ? (
                      <>
                        <IconButton icon={Pencil} label={t('ws.rename')} onClick={() => setRenaming(w)} className="size-8" />
                        <IconButton icon={Trash2} variant="danger" label={t('ws.delete')} onClick={() => setConfirm({ kind: 'delete', ws: w })} className="size-8" />
                      </>
                    ) : (
                      <IconButton icon={LogOut} variant="danger" label={t('ws.leave')} onClick={() => setConfirm({ kind: 'leave', ws: w })} className="size-8" />
                    )}
                  </div>
                </div>
                <h3 className="mt-4 truncate text-lg font-semibold text-fg" title={w.name}>
                  {w.name}
                </h3>
                <p className="text-xs text-dim">{t('ws.createdOn', { date: formatDate(w.created_at, lang) })}</p>
                <div className="mt-5 flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Link2}
                    className="flex-1"
                    onClick={() => {
                      select(w.id);
                      navigate('/app/links');
                    }}
                  >
                    {t('ws.viewLinks')}
                  </Button>
                  <Button size="sm" variant="secondary" icon={Users} className="flex-1" onClick={() => setMembers(w)}>
                    {t('ws.members')}
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}

      <CreateWorkspaceModal open={create} onClose={() => setCreate(false)} />
      <MembersModal workspace={members} onClose={() => setMembers(null)} />
      <RenameWorkspaceModal workspace={renaming} onClose={() => setRenaming(null)} />
      <ConfirmModal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={runConfirm}
        loading={busy}
        title={confirm?.kind === 'delete' ? t('ws.delete') : t('ws.leave')}
        confirmLabel={confirm?.kind === 'delete' ? t('ws.delete') : t('ws.leave')}
        message={confirm ? t(confirm.kind === 'delete' ? 'ws.deleteMsg' : 'ws.leaveMsg', { name: confirm.ws.name }) : ''}
      />
    </>
  );
}
