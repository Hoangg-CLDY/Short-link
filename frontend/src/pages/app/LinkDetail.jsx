import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, CalendarClock, CalendarDays, ExternalLink, FileDown, History, Lock, MonitorSmartphone, MousePointerClick, Pause, Pencil, Play, QrCode, Share2, Trash2, TrendingUp } from 'lucide-react';
import { CopyButton } from '../../components/bits';
import { AreaChart, BarList } from '../../components/charts';
import { GuardCard } from '../../components/LinkGuard';
import { DeleteLinkModal, EditLinkModal, QrModal, notifyLinksChanged } from '../../components/LinkModals';
import { useToast } from '../../components/Toast';
import { Button, Card, EmptyState, Skeleton, StatusBadge } from '../../components/ui';
import { api, downloadFile, qrUrl, shortUrl } from '../../lib/api';
import { formatDateTime, formatDay, formatNumber } from '../../lib/format';
import { seriesFor, toItems, topOf, useAnalytics, useLinksChanged } from '../../lib/hooks';
import { useI18n } from '../../lib/i18n';
import { fadeUp, stagger } from '../../lib/motion';
import { useWorkspace } from '../../lib/workspace';
import { PeriodPicker, SectionTitle, StatTile } from './shared';

/** Tìm bản ghi liên kết (trạng thái, hạn...) trong danh sách cá nhân hoặc các nhóm */
function useLinkRecord(code) {
  const { workspaces, loaded } = useWorkspace();
  const [state, setState] = useState({ link: null, workspace: null, done: false, code: null });

  const load = useCallback(async () => {
    const scopes = [null, ...workspaces.map((w) => w)];
    for (const ws of scopes) {
      try {
        const list = await api(`/api/all-links${ws ? `?workspace_id=${ws.id}` : ''}`);
        const found = list.find((l) => l.short_code === code);
        if (found) return setState({ link: found, workspace: ws, done: true, code });
      } catch {
        /* thử phạm vi tiếp theo */
      }
    }
    setState({ link: null, workspace: null, done: true, code });
  }, [code, workspaces]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải dữ liệu bất đồng bộ, state chỉ đổi sau await
    if (loaded) load();
  }, [loaded, load]);
  useLinksChanged(load);
  return state.code === code ? state : { link: null, workspace: null, done: false };
}

export default function LinkDetail() {
  const { code } = useParams();
  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [period, setPeriod] = useState('30days');
  const { data, loading, error } = useAnalytics(code, period);
  const { link, workspace } = useLinkRecord(code);
  const [qr, setQr] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const canEdit = !workspace || workspace.role === 'owner' || workspace.role === 'editor';
  const charts = data?.charts || {};
  const series = useMemo(() => seriesFor(period, charts.clicks_over_time), [period, charts.clicks_over_time]);
  const peak = useMemo(() => [...series].sort((a, b) => b.value - a.value)[0], [series]);
  const url = shortUrl(code);
  const info = data?.link_info || {};

  if (error) {
    return (
      <Card>
        <EmptyState
          icon={Lock}
          title={error.status === 404 ? t('detail.notFound') : t('detail.noAccess')}
          text={error.message}
          action={
            <Link to="/app/links">
              <Button variant="secondary" icon={ArrowLeft}>
                {t('detail.back')}
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const toggle = async () => {
    setBusy(true);
    try {
      const d = await api(`/api/links/${encodeURIComponent(code)}/toggle`, { method: 'PUT' });
      toast.success(d.new_status === 'active' ? t('links.resumed') : t('links.paused'));
      notifyLinksChanged();
    } catch (err) {
      toast.error(t('links.updateFail'), err.message);
    } finally {
      setBusy(false);
    }
  };

  const csv = async () => {
    try {
      await downloadFile(`/api/analytics/${encodeURIComponent(code)}/export`, `clicks_${code}.csv`);
    } catch (err) {
      toast.error(t('error.download'), err.message);
    }
  };

  const status = link?.status;
  const rows = data?.click_rows || [];

  return (
    <>
      <Link to="/app/links" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden />
        {t('detail.back')}
      </Link>

      <motion.div variants={fadeUp} initial="hidden" animate="show">
        <Card className="overflow-hidden p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
            <button type="button" onClick={() => setQr(code)} className="shrink-0 self-start rounded-xl border border-line bg-white p-1.5 transition-transform hover:scale-105" aria-label={t('links.qrTitle')}>
              <img src={qrUrl(code)} alt="" className="size-20" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight text-fg">{info.name || link?.name || `/${code}`}</h1>
                {status && <StatusBadge status={status} />}
                {workspace && <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-muted">{workspace.name}</span>}
              </div>
              <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
                <a href={url} target="_blank" rel="noreferrer" className="truncate font-mono text-accent hover:underline">
                  {url.replace(/^https?:\/\//, '')}
                </a>
                <CopyButton text={url} size="sm" />
              </div>
              {(info.original_url || link?.original_url) && (
                <a href={info.original_url || link.original_url} target="_blank" rel="noreferrer" className="mt-1 flex max-w-full items-center gap-1 truncate text-sm text-dim hover:text-fg">
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{info.original_url || link.original_url}</span>
                </a>
              )}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dim">
                {link?.date && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="size-3.5" aria-hidden />
                    {t('links.createdOn', { date: link.date })}
                  </span>
                )}
                {link?.expired_at && (
                  <span className="flex items-center gap-1">
                    <CalendarClock className="size-3.5" aria-hidden />
                    {t('detail.expires', { date: formatDateTime(link.expired_at, lang) })}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={QrCode} onClick={() => setQr(code)}>
                QR
              </Button>
              <Button variant="secondary" size="sm" icon={FileDown} onClick={csv}>
                CSV
              </Button>
              {canEdit && link && status !== 'expired' && (
                <>
                  <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(link)}>
                    {t('links.edit')}
                  </Button>
                  <Button variant="secondary" size="sm" icon={status === 'active' ? Pause : Play} onClick={toggle} loading={busy}>
                    {status === 'active' ? t('links.pause') : t('links.resume')}
                  </Button>
                </>
              )}
              {canEdit && link && (
                <Button variant="danger-soft" size="sm" icon={Trash2} onClick={() => setDeleting(link)}>
                  {t('common.delete')}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      <GuardCard code={code} link={link} canEdit={canEdit} />

      <div className="mt-8 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-fg">{t('detail.analytics')}</h2>
        <PeriodPicker value={period} onChange={setPeriod} id="detail" />
      </div>

      <motion.div key={period} variants={stagger(0.07)} initial="hidden" animate="show" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile hero icon={MousePointerClick} label={t('ov.stat.clicks')} value={data?.summary?.total_clicks ?? 0} text={t(`period.long.${period}`)} />
        <StatTile icon={TrendingUp} tone="success" label={t('detail.peak')} value={peak && peak.value > 0 ? formatDay(peak.day, lang, true) : '—'} text={peak && peak.value > 0 ? t('chart.clicks', { n: peak.value }) : t('chart.noData')} />
        <StatTile icon={Share2} tone="warning" label={t('ov.stat.source')} value={topOf(charts.traffic_sources) || '—'} />
        <StatTile icon={MonitorSmartphone} tone="teal" label={t('detail.topDevice')} value={topOf(charts.devices) || '—'} />
      </motion.div>

      <Card className="mt-6 p-5 sm:p-6">
        <SectionTitle>{t('ov.chart')}</SectionTitle>
        {loading ? <Skeleton className="h-[240px] w-full" /> : period === 'today' ? (
          <div className="flex h-[200px] items-center justify-center text-center">
            <div>
              <p className="text-5xl font-bold text-fg tabular-nums">{formatNumber(data?.summary?.total_clicks ?? 0, lang)}</p>
              <p className="mt-2 text-sm text-muted">{t('ov.todayNote')}</p>
            </div>
          </div>
        ) : (
          <AreaChart data={series} />
        )}
      </Card>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {[
          ['ov.sources', charts.traffic_sources],
          ['ov.devices', charts.devices],
          ['ov.browsers', charts.browsers],
          ['ov.os', charts.operating_systems],
        ].map(([k, obj]) => (
          <Card key={k} className="p-5 sm:p-6">
            <SectionTitle>{t(k)}</SectionTitle>
            {loading ? <Skeleton className="h-32 w-full" /> : <BarList items={toItems(obj)} />}
          </Card>
        ))}
      </div>

      {data?.edit_history?.length > 0 && (
        <Card className="mt-6 p-5 sm:p-6">
          <SectionTitle>{t('detail.history')}</SectionTitle>
          <ol className="relative ml-2 border-l border-line">
            {data.edit_history.map((h, i) => (
              <li key={i} className="relative mb-4 pl-5 last:mb-0">
                <span className="absolute top-1 -left-[5px] size-2.5 rounded-full bg-accent ring-4 ring-surface" aria-hidden />
                <p className="text-sm text-fg">
                  <span className="text-dim line-through">{h.old_expired_at}</span> → <span className="font-semibold">{h.new_expired_at}</span>
                </p>
                <p className="mt-0.5 text-xs text-dim">
                  <History className="mr-1 inline size-3" aria-hidden />
                  {h.edited_by} · {h.edited_at} (UTC)
                </p>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <Card className="mt-6 overflow-hidden">
        <div className="p-5 pb-3 sm:p-6 sm:pb-3">
          <SectionTitle action={<span className="text-xs text-dim">{t('detail.latest', { n: rows.length })}</span>}>{t('detail.clickLog')}</SectionTitle>
        </div>
        {rows.length === 0 ? (
          <p className="px-6 pb-8 text-center text-sm text-dim">{loading ? t('common.loading') : t('chart.noData')}</p>
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-xs font-semibold text-dim uppercase">
                  <th className="px-5 py-3 font-semibold">{t('detail.col.time')}</th>
                  <th className="px-3 py-3 font-semibold">{t('detail.col.device')}</th>
                  <th className="px-3 py-3 font-semibold">{t('detail.col.os')}</th>
                  <th className="px-3 py-3 font-semibold">{t('detail.col.browser')}</th>
                  <th className="px-3 py-3 font-semibold">{t('detail.col.source')}</th>
                  <th className="px-3 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-line last:border-b-0 hover:bg-surface-2/60">
                    <td className="px-5 py-2.5 whitespace-nowrap text-muted tabular-nums">{formatDateTime(r.timestamp, lang)}</td>
                    <td className="px-3 py-2.5 text-fg">{r.device_type || '—'}</td>
                    <td className="px-3 py-2.5 text-fg">{r.os || '—'}</td>
                    <td className="px-3 py-2.5 text-fg">{r.browser || '—'}</td>
                    <td className="max-w-[14rem] truncate px-3 py-2.5 text-fg" title={r.referer || ''}>
                      {r.traffic_source || '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-dim">{r.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <QrModal code={qr} onClose={() => setQr(null)} />
      <EditLinkModal link={editing} onClose={() => setEditing(null)} />
      <DeleteLinkModal link={deleting} onClose={() => setDeleting(null)} onDeleted={() => navigate('/app/links')} />
    </>
  );
}
