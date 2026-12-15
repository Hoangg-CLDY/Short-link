import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Building2, CalendarClock, KeyRound, Link2, Mail, Pencil, Plus, Search, Shield, Trash2, Type, UserRound, Users } from 'lucide-react';
import Modal, { ConfirmModal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { Badge, Button, Card, IconButton, Input, PageHeader, Select, Skeleton, StatusBadge, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatNumber, fromLocalInput, toLocalInput } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { SPRING } from '../../lib/motion';

const SEED_ADMIN = 'adminslt@gmail.com';

function Tabs({ tab, setTab, counts }) {
  const { t } = useI18n();
  const items = [
    { id: 'users', label: t('admin.users'), icon: UserRound },
    { id: 'links', label: t('admin.links'), icon: Link2 },
    { id: 'workspaces', label: t('admin.workspaces'), icon: Building2 },
  ];
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line px-2">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={tab === it.id}
          onClick={() => setTab(it.id)}
          className={cx('relative flex items-center gap-2 px-3 py-3.5 text-sm font-semibold whitespace-nowrap transition-colors', tab === it.id ? 'text-fg' : 'text-muted hover:text-fg')}
        >
          <it.icon className={cx('size-4', tab === it.id && 'text-accent')} aria-hidden />
          {it.label}
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-dim">{counts[it.id] ?? '…'}</span>
          {tab === it.id && <motion.span layoutId="admin-tab" transition={SPRING} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

function Table({ head, children, minWidth = 760 }) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-dim uppercase">
            {head.map((h, i) => (
              <th key={i} className={cx('px-4 py-3 font-semibold first:pl-5', h.right && 'text-right')}>
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>{children}</AnimatePresence>
        </tbody>
      </table>
    </div>
  );
}

const Row = ({ children }) => (
  <motion.tr layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="border-b border-line last:border-b-0 hover:bg-surface-2/60">
    {children}
  </motion.tr>
);
const Td = ({ children, className }) => <td className={cx('px-4 py-3 first:pl-5', className)}>{children}</td>;

/* ------------------------------------------------------------ biểu mẫu */
function UserForm({ initial, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const editing = !!initial?.id;
  const [f, setF] = useState({ email: initial?.email || '', password: '', role: initial?.role || 'member' });
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editing) await api(`/api/admin/users/${initial.id}`, { method: 'PUT', body: { role: f.role, ...(f.password ? { password: f.password } : {}) } });
      else await api('/api/admin/users', { method: 'POST', body: { email: f.email.trim(), password: f.password, role: f.role } });
      toast.success(editing ? t('admin.saved') : t('admin.userCreated'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(t('admin.saveFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Input label={t('auth.email')} icon={Mail} type="email" value={f.email} onChange={set('email')} disabled={editing} required />
      <Input label={editing ? t('admin.newPassword') : t('auth.password')} icon={KeyRound} type="password" value={f.password} onChange={set('password')} required={!editing} hint={editing ? t('admin.keepPassword') : undefined} autoComplete="new-password" />
      <Select label={t('admin.role')} value={f.role} onChange={set('role')}>
        <option value="member">{t('role.member')}</option>
        <option value="admin">{t('role.admin')}</option>
      </Select>
      <FormButtons onClose={onClose} loading={loading} />
    </form>
  );
}

function LinkForm({ initial, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const editing = !!initial?.id;
  const [f, setF] = useState({
    url: initial?.original_url || '',
    name: initial?.name || '',
    code: initial?.short_code || '',
    owner: '',
    status: initial?.status === 'paused' ? 'paused' : 'active',
    expires: toLocalInput(initial?.expired_at),
  });
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const expired_at = fromLocalInput(f.expires);
      if (editing) {
        await api(`/api/admin/links/${initial.id}`, {
          method: 'PUT',
          body: { short_code: f.code.trim() || null, name: f.name, original_url: f.url.trim() || null, status: f.status, ...(expired_at ? { expired_at } : {}) },
        });
      } else {
        await api('/api/admin/links', {
          method: 'POST',
          body: { url: f.url.trim(), name: f.name || null, alias: f.code.trim() || null, owner_email: f.owner.trim() || null, expired_at },
        });
      }
      toast.success(editing ? t('admin.saved') : t('admin.linkCreated'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(t('admin.saveFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Input label={t('links.f.url')} icon={Link2} type="url" value={f.url} onChange={set('url')} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t('links.f.name')} icon={Type} value={f.name} onChange={set('name')} />
        <Input label={t('admin.code')} value={f.code} onChange={set('code')} inputClassName="font-mono" hint={editing ? undefined : t('admin.codeHint')} />
      </div>
      {editing ? (
        <Select label={t('admin.status')} value={f.status} onChange={set('status')}>
          <option value="active">{t('status.active')}</option>
          <option value="paused">{t('status.paused')}</option>
        </Select>
      ) : (
        <Input label={t('admin.owner')} icon={Mail} type="email" value={f.owner} onChange={set('owner')} hint={t('admin.ownerHint')} />
      )}
      <Input label={t('links.f.expires')} icon={CalendarClock} type="datetime-local" value={f.expires} onChange={set('expires')} />
      <FormButtons onClose={onClose} loading={loading} />
    </form>
  );
}

function WorkspaceForm({ initial, onClose, onSaved }) {
  const { t } = useI18n();
  const toast = useToast();
  const editing = !!initial?.id;
  const [f, setF] = useState({ name: initial?.name || '', owner: '' });
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editing) await api(`/api/admin/workspaces/${initial.id}`, { method: 'PUT', body: { name: f.name.trim() } });
      else await api('/api/admin/workspaces', { method: 'POST', body: { name: f.name.trim(), owner_email: f.owner.trim() } });
      toast.success(editing ? t('admin.saved') : t('ws.created'));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(t('admin.saveFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Input label={t('ws.name')} icon={Users} value={f.name} onChange={set('name')} required />
      {!editing && <Input label={t('admin.owner')} icon={Mail} type="email" value={f.owner} onChange={set('owner')} required />}
      <FormButtons onClose={onClose} loading={loading} />
    </form>
  );
}

function FormButtons({ onClose, loading }) {
  const { t } = useI18n();
  return (
    <div className="flex justify-end gap-2 pt-1">
      <Button type="button" variant="secondary" onClick={onClose}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" loading={loading}>
        {t('common.save')}
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------ trang */
export default function Admin() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { user } = useAuth();
  const [tab, setTab] = useState('users');
  const [data, setData] = useState({ users: null, links: null, workspaces: null });
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null); // { kind, item }
  const [del, setDel] = useState(null); // { kind, item }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [u, l, w] = await Promise.allSettled([api('/api/admin/users'), api('/api/admin/links'), api('/api/admin/workspaces')]);
    setData({
      users: u.status === 'fulfilled' ? u.value.users : [],
      links: l.status === 'fulfilled' ? l.value.links : [],
      workspaces: w.status === 'fulfilled' ? w.value.workspaces : [],
    });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu bất đồng bộ, state chỉ đổi sau await
    if (user?.role === 'admin') load();
  }, [load, user]);

  const rows = useMemo(() => {
    const list = data[tab] || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  }, [data, tab, query]);

  if (user?.role !== 'admin') return <Navigate to="/app" replace />;

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/api/admin/${del.kind}/${del.item.id}`, { method: 'DELETE' });
      toast.success(t('admin.deleted'));
      setDel(null);
      load();
    } catch (err) {
      toast.error(t('admin.deleteFail'), err.message);
    } finally {
      setBusy(false);
    }
  };

  const counts = { users: data.users?.length, links: data.links?.length, workspaces: data.workspaces?.length };
  const addLabel = { users: t('admin.addUser'), links: t('admin.addLink'), workspaces: t('admin.addWorkspace') }[tab];
  const FormFor = { users: UserForm, links: LinkForm, workspaces: WorkspaceForm }[form?.kind];
  const formTitle = form && (form.item ? t('admin.edit') : { users: t('admin.addUser'), links: t('admin.addLink'), workspaces: t('admin.addWorkspace') }[form.kind]);
  const delName = del && (del.item.email || (del.item.short_code && `/${del.item.short_code}`) || del.item.name);

  return (
    <>
      <PageHeader title={t('admin.title')} subtitle={t('admin.sub')} actions={<Badge tone="accent"><Shield className="size-3.5" aria-hidden />Admin</Badge>} />
      <Card className="overflow-hidden">
        <Tabs tab={tab} setTab={(v) => { setTab(v); setQuery(''); }} counts={counts} />
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dim" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('admin.search')}
              aria-label={t('admin.search')}
              className="h-10 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-10 text-sm text-fg outline-none placeholder:text-dim focus:border-accent focus:ring-4 focus:ring-accent-soft"
            />
          </div>
          <Button icon={Plus} onClick={() => setForm({ kind: tab, item: null })}>
            {addLabel}
          </Button>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {data[tab] === null ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : tab === 'users' ? (
              <Table head={[{ label: t('auth.email') }, { label: t('admin.role') }, { label: t('admin.links'), right: true }, { label: t('admin.workspaces'), right: true }, { label: t('admin.joined') }, { label: '' }]}>
                {rows.map((u) => (
                  <Row key={u.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent">{u.email[0].toUpperCase()}</span>
                        <span className="font-medium text-fg">{u.email}</span>
                        {u.id === user.id && <span className="text-xs text-dim">({t('ws.you')})</span>}
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={u.role === 'admin' ? 'accent' : 'neutral'}>{u.role === 'admin' ? t('role.admin') : t('role.member')}</Badge>
                    </Td>
                    <Td className="text-right font-semibold text-fg tabular-nums">{formatNumber(u.link_count, lang)}</Td>
                    <Td className="text-right font-semibold text-fg tabular-nums">{formatNumber(u.workspace_count, lang)}</Td>
                    <Td className="whitespace-nowrap text-muted">{u.created_at}</Td>
                    <Td className="text-right whitespace-nowrap">
                      <IconButton icon={Pencil} label={t('admin.edit')} onClick={() => setForm({ kind: 'users', item: u })} />
                      <IconButton icon={Trash2} variant="danger" label={t('common.delete')} onClick={() => setDel({ kind: 'users', item: u })} disabled={u.id === user.id || u.email === SEED_ADMIN} />
                    </Td>
                  </Row>
                ))}
              </Table>
            ) : tab === 'links' ? (
              <Table minWidth={900} head={[{ label: t('admin.link') }, { label: t('admin.owner') }, { label: t('admin.status') }, { label: t('common.clicks'), right: true }, { label: t('admin.created') }, { label: '' }]}>
                {rows.map((l) => (
                  <Row key={l.id}>
                    <Td>
                      <p className="font-mono font-semibold text-accent">/{l.short_code}</p>
                      <p className="max-w-[16rem] truncate text-xs text-dim" title={l.original_url}>
                        {l.name ? `${l.name} · ` : ''}
                        {l.original_url}
                      </p>
                    </Td>
                    <Td className="text-muted">{l.owner_email}</Td>
                    <Td>
                      <StatusBadge status={l.status} />
                    </Td>
                    <Td className="text-right font-semibold text-fg tabular-nums">{formatNumber(l.clicks, lang)}</Td>
                    <Td className="whitespace-nowrap text-muted">{l.created_at}</Td>
                    <Td className="text-right whitespace-nowrap">
                      <IconButton icon={Pencil} label={t('admin.edit')} onClick={() => setForm({ kind: 'links', item: l })} />
                      <IconButton icon={Trash2} variant="danger" label={t('common.delete')} onClick={() => setDel({ kind: 'links', item: l })} />
                    </Td>
                  </Row>
                ))}
              </Table>
            ) : (
              <Table head={[{ label: t('ws.name') }, { label: t('admin.owner') }, { label: t('ws.members'), right: true }, { label: t('admin.links'), right: true }, { label: t('admin.created') }, { label: '' }]}>
                {rows.map((w) => (
                  <Row key={w.id}>
                    <Td className="font-semibold text-fg">{w.name}</Td>
                    <Td className="text-muted">{w.owner_email}</Td>
                    <Td className="text-right font-semibold text-fg tabular-nums">{w.member_count}</Td>
                    <Td className="text-right font-semibold text-fg tabular-nums">{w.link_count}</Td>
                    <Td className="whitespace-nowrap text-muted">{w.created_at}</Td>
                    <Td className="text-right whitespace-nowrap">
                      <IconButton icon={Pencil} label={t('admin.edit')} onClick={() => setForm({ kind: 'workspaces', item: w })} />
                      <IconButton icon={Trash2} variant="danger" label={t('common.delete')} onClick={() => setDel({ kind: 'workspaces', item: w })} />
                    </Td>
                  </Row>
                ))}
              </Table>
            )}
            {data[tab] !== null && rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-dim">{t('links.noResults')}</p>}
          </motion.div>
        </AnimatePresence>
        <p className="border-t border-line px-5 py-3 text-xs text-dim">{t('admin.utcNote')}</p>
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={formTitle || ''} size="md">
        {FormFor && <FormFor key={`${form.kind}-${form.item?.id ?? 'new'}`} initial={form.item} onClose={() => setForm(null)} onSaved={load} />}
      </Modal>
      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={remove}
        loading={busy}
        title={t('admin.deleteTitle')}
        confirmLabel={t('common.delete')}
        message={del ? t(`admin.deleteMsg.${del.kind}`, { name: delName }) : ''}
      />
    </>
  );
}
