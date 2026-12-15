import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, CalendarClock, Eye, Link2, MousePointerClick, Pause, Pencil, Play, Plus, QrCode, Search, SearchX, Trash2 } from 'lucide-react';
import { CopyButton } from '../../components/bits';
import { DeleteLinkModal, EditLinkModal, QrModal, notifyLinksChanged } from '../../components/LinkModals';
import { useToast } from '../../components/Toast';
import { Button, Card, EmptyState, IconButton, PageHeader, Segmented, Skeleton, StatusBadge, cx } from '../../components/ui';
import { api, shortUrl } from '../../lib/api';
import { formatDateTime, formatNumber, hostOf } from '../../lib/format';
import { openCreateLink, useLinks } from '../../lib/hooks';
import { useI18n } from '../../lib/i18n';
import { SPRING } from '../../lib/motion';
import { useWorkspace } from '../../lib/workspace';
import { GuardBadge } from '../../components/LinkGuard';
import { LinkAvatar } from './shared';

function LinkRow({ link, canEdit, onQr, onEdit, onDelete, onToggle, toggling }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const url = shortUrl(link.short_code);
  const expired = link.status === 'expired';
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.18 } }}
      transition={SPRING}
      className="group border-t border-line first:border-t-0"
    >
      <div className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-2/60 sm:px-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <LinkAvatar text={link.name || link.short_code} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/app/links/${encodeURIComponent(link.short_code)}`} className="truncate font-semibold text-fg hover:text-accent">
                {link.name || `/${link.short_code}`}
              </Link>
              <StatusBadge status={link.status} />
              <GuardBadge link={link} />
            </div>
            <div className="mt-1 flex min-w-0 items-center gap-1.5">
              <a href={url} target="_blank" rel="noreferrer" className="truncate font-mono text-sm text-accent hover:underline">
                {url.replace(/^https?:\/\//, '')}
              </a>
              <CopyButton text={url} size="sm" label={false} variant="ghost" />
            </div>
            <p className="mt-0.5 truncate text-xs text-dim" title={link.original_url}>
              → {hostOf(link.original_url)}
              <span className="hidden sm:inline">{link.original_url.replace(/^https?:\/\/[^/]+/, '').slice(0, 60)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-5 pl-[54px] text-sm lg:pl-0">
          <div className="flex items-center gap-1.5 text-fg" title={t('common.clicks')}>
            <MousePointerClick className="size-4 text-dim" aria-hidden />
            <span className="font-semibold tabular-nums">{formatNumber(link.clicks, lang)}</span>
          </div>
          <div className="hidden min-w-[7.5rem] flex-col text-xs text-dim sm:flex">
            <span>{t('links.createdOn', { date: link.date })}</span>
            {link.expired_at && (
              <span className={cx('flex items-center gap-1', expired && 'text-danger')}>
                <CalendarClock className="size-3" aria-hidden />
                {formatDateTime(link.expired_at, lang)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 pl-[54px] lg:pl-0">
          <IconButton icon={QrCode} label={t('links.qrTitle')} onClick={() => onQr(link.short_code)} />
          <IconButton icon={BarChart3} label={t('links.viewStats')} onClick={() => navigate(`/app/links/${encodeURIComponent(link.short_code)}`)} />
          {canEdit && !expired && (
            <>
              <IconButton icon={Pencil} label={t('links.edit')} onClick={() => onEdit(link)} />
              <IconButton
                icon={link.status === 'active' ? Pause : Play}
                label={link.status === 'active' ? t('links.pause') : t('links.resume')}
                onClick={() => onToggle(link)}
                disabled={toggling}
              />
            </>
          )}
          {canEdit && <IconButton icon={Trash2} variant="danger" label={t('common.delete')} onClick={() => onDelete(link)} />}
        </div>
      </div>
    </motion.li>
  );
}

export default function Links() {
  const { t } = useI18n();
  const toast = useToast();
  const { current, currentId, canEdit } = useWorkspace();
  const { links, loading } = useLinks(currentId);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('new');
  const [qr, setQr] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [toggling, setToggling] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = links.filter(
      (l) =>
        (status === 'all' || l.status === status) &&
        (!q || [l.name, l.short_code, l.original_url].some((v) => (v || '').toLowerCase().includes(q))),
    );
    if (sort === 'clicks') list.sort((a, b) => b.clicks - a.clicks);
    return list;
  }, [links, query, status, sort]);

  const counts = useMemo(() => {
    const c = { all: links.length, active: 0, paused: 0, expired: 0 };
    links.forEach((l) => (c[l.status] = (c[l.status] || 0) + 1));
    return c;
  }, [links]);

  const toggle = async (link) => {
    setToggling(link.short_code);
    try {
      const d = await api(`/api/links/${encodeURIComponent(link.short_code)}/toggle`, { method: 'PUT' });
      toast.success(d.new_status === 'active' ? t('links.resumed') : t('links.paused'));
      notifyLinksChanged();
    } catch (err) {
      toast.error(t('links.updateFail'), err.message);
    } finally {
      setToggling(null);
    }
  };

  return (
    <>
      <PageHeader
        title={t('links.title')}
        subtitle={current ? t('links.subWs', { name: current.name }) : t('links.subPersonal')}
        actions={canEdit && <Button icon={Plus} onClick={openCreateLink}>{t('links.create')}</Button>}
      />

      {!canEdit && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-line bg-accent-soft px-4 py-3 text-sm text-muted">
          <Eye className="size-4 shrink-0 text-accent" aria-hidden />
          {t('links.viewerNote')}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-dim" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('links.search')}
              aria-label={t('links.search')}
              className="h-10 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-10 text-sm text-fg outline-none placeholder:text-dim focus:border-accent focus:ring-4 focus:ring-accent-soft"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              id="status"
              size="sm"
              value={status}
              onChange={setStatus}
              options={['all', 'active', 'paused', 'expired'].map((s) => ({ value: s, label: `${s === 'all' ? t('links.all') : t(`status.${s}`)} ${counts[s] || 0}` }))}
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label={t('links.sort')}
              className="h-9 cursor-pointer rounded-lg border border-line-strong bg-surface px-2.5 text-sm font-medium text-fg outline-none focus:border-accent"
            >
              <option value="new">{t('links.sortNew')}</option>
              <option value="clicks">{t('links.sortClicks')}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col gap-4 p-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="size-10" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : links.length === 0 ? (
          <EmptyState
            icon={Link2}
            title={t('links.empty.title')}
            text={canEdit ? t('links.empty.text') : t('ov.empty.viewer')}
            action={canEdit && <Button icon={Plus} onClick={openCreateLink}>{t('links.create')}</Button>}
          />
        ) : shown.length === 0 ? (
          <EmptyState icon={SearchX} title={t('links.noResults')} text={t('links.noResultsText')} />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {shown.map((l) => (
                <LinkRow
                  key={l.short_code}
                  link={l}
                  canEdit={canEdit}
                  onQr={setQr}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                  onToggle={toggle}
                  toggling={toggling === l.short_code}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Card>

      <QrModal code={qr} onClose={() => setQr(null)} />
      <EditLinkModal link={editing} onClose={() => setEditing(null)} />
      <DeleteLinkModal link={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
