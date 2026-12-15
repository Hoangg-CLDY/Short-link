/* eslint-disable react-refresh/only-export-components -- file component kèm vài hàm/hằng dùng chung */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, CalendarClock, ChevronDown, Download, KeyRound, Link2, Plus, Sparkles, Tag, Type } from 'lucide-react';
import Modal, { ConfirmModal } from './Modal';
import { CopyButton } from './bits';
import { Button, Input, Select, cx } from './ui';
import { API_URL, api, downloadFile, qrUrl, shortUrl } from '../lib/api';
import { fromLocalInput, isValidUrl, normalizeUrl, toLocalInput } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { EASE_OUT, SPRING_SOFT } from '../lib/motion';
import { useWorkspace } from '../lib/workspace';
import { useToast } from './Toast';

export const notifyLinksChanged = () => window.dispatchEvent(new CustomEvent('links:changed'));
const ALIAS_RE = /^[A-Za-z0-9_-]{3,40}$/;
const hostPrefix = `${API_URL.replace(/^https?:\/\//, '')}/`;

export function CreateLinkModal({ open, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { workspaces, currentId } = useWorkspace();
  const writable = workspaces.filter((w) => w.role === 'owner' || w.role === 'editor');

  const blank = { url: '', name: '', alias: '', params: '', password: '', expires: '', workspace: '' };
  const [form, setForm] = useState(blank);
  const [advanced, setAdvanced] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);
  const [wasOpen, setWasOpen] = useState(false);

  // Mỗi lần mở: làm trống biểu mẫu, chọn sẵn nhóm hiện tại nếu được phép tạo trong nhóm đó
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setForm({ ...blank, workspace: writable.some((w) => w.id === currentId) ? String(currentId) : '' });
      setErrors({});
      setCreated(null);
      setAdvanced(false);
    }
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const url = normalizeUrl(form.url);
    const errs = {};
    if (!isValidUrl(url)) errs.url = t('links.err.url');
    if (form.alias && !ALIAS_RE.test(form.alias)) errs.alias = t('links.err.alias');
    const expires = fromLocalInput(form.expires);
    if (form.expires && (!expires || new Date(expires) <= new Date())) errs.expires = t('links.err.future');
    setErrors(errs);
    if (Object.keys(errs).length) {
      if (errs.expires) setAdvanced(true);
      return;
    }
    setLoading(true);
    try {
      const data = await api('/api/shorten', {
        method: 'POST',
        body: {
          url,
          name: form.name.trim() || null,
          alias: form.alias.trim() || null,
          params: form.params.trim() || null,
          password: form.password || null,
          expired_at: expires,
          workspace_id: form.workspace ? Number(form.workspace) : null,
        },
      });
      setCreated(data);
      notifyLinksChanged();
    } catch (err) {
      toast.error(t('links.createFail'), err.message === 'network' ? t('error.network') : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={created ? t('links.created') : t('links.create')} description={created ? undefined : t('links.createDesc')}>
      <AnimatePresence mode="wait" initial={false}>
        {created ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            className="flex flex-col items-center text-center"
          >
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, transition: { ...SPRING_SOFT, delay: 0.05 } }}
              className="rounded-2xl border border-line bg-white p-3 shadow-card"
            >
              <img src={qrUrl(created.short_code)} alt={t('links.qrAlt', { code: created.short_code })} className="size-40" />
            </motion.div>
            <div className="mt-5 flex w-full items-center gap-2 rounded-xl border border-line bg-surface-2 p-1.5 pl-3.5">
              <span className="min-w-0 flex-1 truncate text-left font-mono text-sm text-accent">{created.short_url}</span>
              <CopyButton text={created.short_url} variant="primary" />
            </div>
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              <Button
                variant="secondary"
                icon={BarChart3}
                onClick={() => {
                  onClose();
                  navigate(`/app/links/${encodeURIComponent(created.short_code)}`);
                }}
              >
                {t('links.viewStats')}
              </Button>
              <Button
                variant="secondary"
                icon={Plus}
                onClick={() => {
                  setCreated(null);
                  setForm((f) => ({ ...blank, workspace: f.workspace }));
                }}
              >
                {t('links.createAnother')}
              </Button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            id="create-link"
            onSubmit={submit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="flex flex-col gap-4"
            noValidate
          >
            <Input label={t('links.f.url')} icon={Link2} placeholder="https://example.com/bai-viet-rat-dai" value={form.url} onChange={set('url')} error={errors.url} autoComplete="off" />
            <Input label={t('links.f.alias')} prefix={hostPrefix} placeholder="ten-cua-ban" value={form.alias} onChange={set('alias')} error={errors.alias} hint={t('links.f.aliasHint')} inputClassName="font-mono" />
            <div className={cx('grid gap-4', writable.length > 0 && 'sm:grid-cols-2')}>
              <Input label={t('links.f.name')} icon={Type} placeholder={t('links.f.namePh')} value={form.name} onChange={set('name')} />
              {writable.length > 0 && (
                <Select label={t('links.f.workspace')} value={form.workspace} onChange={set('workspace')}>
                  <option value="">{t('ws.personal')}</option>
                  {writable.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAdvanced((a) => !a)}
              className="flex items-center gap-2 self-start rounded-lg text-sm font-semibold text-accent"
              aria-expanded={advanced}
            >
              <Sparkles className="size-4" aria-hidden />
              {t('links.advanced')}
              <ChevronDown className={cx('size-4 transition-transform duration-200', advanced && 'rotate-180')} aria-hidden />
            </button>
            <div className="collapse-grid" data-open={advanced}>
              <div>
                <div className="grid gap-4 pb-1 sm:grid-cols-2">
                  <Input label={t('links.f.params')} icon={Tag} placeholder="utm_source=facebook" value={form.params} onChange={set('params')} hint={t('links.f.paramsHint')} className="sm:col-span-2" tabIndex={advanced ? 0 : -1} />
                  <Input label={t('links.f.password')} icon={KeyRound} type="password" placeholder={t('links.f.passwordPh')} value={form.password} onChange={set('password')} autoComplete="new-password" tabIndex={advanced ? 0 : -1} />
                  <Input label={t('links.f.expires')} icon={CalendarClock} type="datetime-local" value={form.expires} onChange={set('expires')} error={errors.expires} tabIndex={advanced ? 0 : -1} />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={loading} icon={Plus}>
                {t('links.createBtn')}
              </Button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Modal>
  );
}

export function EditLinkModal({ link, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const [name, setName] = useState('');
  const [expires, setExpires] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forLink, setForLink] = useState(null);

  if (link !== forLink) {
    setForLink(link);
    if (link) {
      setName(link.name || '');
      setExpires(toLocalInput(link.expired_at));
      setError('');
    }
  }

  const paused = link?.status === 'paused';

  const submit = async (e) => {
    e.preventDefault();
    const iso = fromLocalInput(expires);
    // Backend chưa hỗ trợ xóa ngày hết hạn, nên bắt buộc chọn một thời điểm trong tương lai
    if (!iso || new Date(iso) <= new Date()) {
      setError(expires ? t('links.err.future') : t('links.err.expiresRequired'));
      return;
    }
    setLoading(true);
    try {
      await api(`/api/links/${encodeURIComponent(link.short_code)}`, {
        method: 'PATCH',
        body: { ...(paused ? { name: name.trim() } : {}), expired_at: iso },
      });
      toast.success(t('links.updated'));
      notifyLinksChanged();
      onClose();
    } catch (err) {
      toast.error(t('links.updateFail'), err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={!!link} onClose={onClose} title={t('links.edit')} description={link ? `/${link.short_code}` : ''} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <div className="rounded-xl border border-line bg-accent-soft px-3.5 py-3 text-sm text-muted">{paused ? t('links.editPausedNote') : t('links.editActiveNote')}</div>
        {paused && <Input label={t('links.f.name')} icon={Type} value={name} onChange={(e) => setName(e.target.value)} />}
        <Input
          label={t('links.f.expires')}
          icon={CalendarClock}
          type="datetime-local"
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
          error={error}
          hint={t('links.f.expiresHint')}
        />
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={loading}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function QrModal({ code, onClose }) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const url = code ? shortUrl(code) : '';
  const download = async () => {
    setBusy(true);
    try {
      await downloadFile(`/api/qrcode/${encodeURIComponent(code)}`, `qr-${code}.png`);
    } catch (err) {
      toast.error(t('error.download'), err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!code} onClose={onClose} title={t('links.qrTitle')} description={code ? `/${code}` : ''} size="sm">
      {code && (
        <div className="flex flex-col items-center">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, transition: SPRING_SOFT }}
            className="rounded-2xl border border-line bg-white p-4 shadow-card"
          >
            <img src={qrUrl(code)} alt={t('links.qrAlt', { code })} className="size-52" />
          </motion.div>
          <div className="mt-5 flex w-full items-center gap-2 rounded-xl border border-line bg-surface-2 p-1.5 pl-3.5">
            <span className="min-w-0 flex-1 truncate font-mono text-sm text-accent">{url}</span>
            <CopyButton text={url} />
          </div>
          <Button variant="secondary" icon={Download} className="mt-3 w-full" onClick={download} loading={busy}>
            {t('links.qrDownload')}
          </Button>
        </div>
      )}
    </Modal>
  );
}

export function DeleteLinkModal({ link, onClose, onDeleted }) {
  const { t } = useI18n();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const active = link?.status === 'active';
  const confirm = async () => {
    setLoading(true);
    try {
      await api(`/api/links/${encodeURIComponent(link.short_code)}?force=${active}`, { method: 'DELETE' });
      toast.success(t('links.deleted'));
      notifyLinksChanged();
      onDeleted?.(link);
      onClose();
    } catch (err) {
      toast.error(t('links.deleteFail'), err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <ConfirmModal
      open={!!link}
      onClose={onClose}
      onConfirm={confirm}
      loading={loading}
      title={t('links.deleteTitle')}
      confirmLabel={t('common.delete')}
      message={link ? t(active ? 'links.deleteActiveMsg' : 'links.deleteMsg', { code: link.short_code }) : ''}
    />
  );
}
