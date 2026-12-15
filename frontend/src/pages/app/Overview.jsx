import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, ArrowRight, Flame, LifeBuoy, Link2, MousePointerClick, Plus, Radio, Share2 } from 'lucide-react';
import { AreaChart, BarList } from '../../components/charts';
import { Button, Card, EmptyState, PageHeader, Skeleton, StatusBadge } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatNumber } from '../../lib/format';
import { openCreateLink, seriesFor, toItems, topOf, useAnalytics, useLinks } from '../../lib/hooks';
import { useI18n } from '../../lib/i18n';
import { fadeUp, stagger } from '../../lib/motion';
import { useWorkspace } from '../../lib/workspace';
import { LinkAvatar, PeriodPicker, SectionTitle, StatTile } from './shared';

function useAlerts(codes) {
  const [alerts, setAlerts] = useState([]);
  const key = codes.join(',');
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    const load = () =>
      api('/api/system/alerts')
        .then((d) => alive && setAlerts(d.alerts || []))
        .catch(() => {});
    load();
    const id = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [key]);
  const mine = new Set(codes);
  return key ? alerts.filter((a) => mine.has(a.short_code)) : [];
}

export default function Overview() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { current, currentId, canEdit } = useWorkspace();
  const [period, setPeriod] = useState('7days');
  const { links, loading: linksLoading } = useLinks(currentId);
  const { data, loading } = useAnalytics('all', period, currentId);
  const alerts = useAlerts(links.map((l) => l.short_code));

  const series = useMemo(() => seriesFor(period, data?.charts?.clicks_over_time), [period, data]);
  const charts = data?.charts || {};
  const active = links.filter((l) => l.status === 'active').length;
  const broken = links.filter((l) => l.status === 'active' && l.health === 'broken');
  const top = [...links].sort((a, b) => b.clicks - a.clicks).slice(0, 5);
  const name = (user?.email || '').split('@')[0];

  if (!linksLoading && links.length === 0) {
    return (
      <>
        <PageHeader title={t('ov.hello', { name })} subtitle={current ? t('ov.inWorkspace', { name: current.name }) : t('ov.personal')} />
        <Card>
          <EmptyState
            icon={Link2}
            title={t('ov.empty.title')}
            text={canEdit ? t('ov.empty.text') : t('ov.empty.viewer')}
            action={canEdit && <Button icon={Plus} onClick={openCreateLink}>{t('links.create')}</Button>}
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('ov.hello', { name })}
        subtitle={current ? t('ov.inWorkspace', { name: current.name }) : t('ov.personal')}
        actions={<PeriodPicker value={period} onChange={setPeriod} id="ov" />}
      />

      <AnimatePresence>
        {alerts.length > 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-4">
            <Flame className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div className="text-sm">
              <p className="font-semibold text-fg">{t('ov.alert.title')}</p>
              {alerts.map((a) => (
                <p key={a.short_code} className="mt-0.5 text-muted">
                  <Link to={`/app/links/${encodeURIComponent(a.short_code)}`} className="font-mono font-semibold text-accent hover:underline">
                    /{a.short_code}
                  </Link>{' '}
                  {t('ov.alert.text')}
                </p>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {broken.length > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft p-4">
          <LifeBuoy className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold text-fg">{t('guard.ov.title', { n: broken.length })}</p>
            {broken.map((l) => (
              <p key={l.short_code} className="mt-0.5 text-muted">
                <Link to={`/app/links/${encodeURIComponent(l.short_code)}`} className="font-mono font-semibold text-accent hover:underline">
                  /{l.short_code}
                </Link>{' '}
                {l.archive_url ? t('guard.ov.rescued') : t('guard.ov.broken')}
              </p>
            ))}
          </div>
        </motion.div>
      )}

      <motion.div variants={stagger(0.07)} initial="hidden" animate="show" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile hero icon={MousePointerClick} label={t('ov.stat.clicks')} value={data?.summary?.total_clicks ?? 0} text={t(`period.long.${period}`)} />
        <StatTile icon={Radio} tone="success" label={t('ov.stat.active')} value={active} text={t('ov.stat.activeOf', { n: links.length })} />
        <StatTile icon={Link2} tone="teal" label={t('ov.stat.links')} value={links.length} text={current ? current.name : t('ws.personal')} />
        <StatTile icon={Share2} tone="warning" label={t('ov.stat.source')} value={topOf(charts.traffic_sources) || '—'} text={t('ov.stat.sourceSub')} />
      </motion.div>

      <motion.div variants={fadeUp} initial="hidden" animate="show">
        <Card className="mt-6 p-5 sm:p-6">
          <SectionTitle>{t('ov.chart')}</SectionTitle>
          {loading ? (
            <Skeleton className="h-[240px] w-full" />
          ) : period === 'today' ? (
            <div className="flex h-[240px] flex-col items-center justify-center text-center">
              <Activity className="mb-3 size-8 text-accent" aria-hidden />
              <p className="text-5xl font-bold text-fg tabular-nums">{formatNumber(data?.summary?.total_clicks ?? 0, lang)}</p>
              <p className="mt-2 text-sm text-muted">{t('ov.todayNote')}</p>
            </div>
          ) : (
            <AreaChart data={series} />
          )}
        </Card>
      </motion.div>

      <motion.div variants={stagger(0.06, 0.1)} initial="hidden" animate="show" className="mt-6 grid gap-6 md:grid-cols-2">
        {[
          ['ov.sources', charts.traffic_sources],
          ['ov.devices', charts.devices],
          ['ov.browsers', charts.browsers],
          ['ov.os', charts.operating_systems],
        ].map(([k, obj]) => (
          <motion.div key={k} variants={fadeUp}>
            <Card className="h-full p-5 sm:p-6">
              <SectionTitle>{t(k)}</SectionTitle>
              {loading ? <Skeleton className="h-32 w-full" /> : <BarList items={toItems(obj)} />}
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <Card className="mt-6 overflow-hidden">
        <div className="p-5 pb-0 sm:p-6 sm:pb-0">
          <SectionTitle
            action={
              <Link to="/app/links" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
                {t('ov.allLinks')}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {t('ov.topLinks')}
          </SectionTitle>
        </div>
        <ul>
          {top.map((l, i) => (
            <motion.li key={l.short_code} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
              <Link to={`/app/links/${encodeURIComponent(l.short_code)}`} className="flex items-center gap-4 border-t border-line px-5 py-3.5 transition-colors hover:bg-surface-2 sm:px-6">
                <LinkAvatar text={l.name || l.short_code} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-fg">{l.name || `/${l.short_code}`}</p>
                  <p className="truncate font-mono text-xs text-dim">/{l.short_code}</p>
                </div>
                <StatusBadge status={l.status} />
                <div className="w-20 text-right">
                  <p className="font-bold text-fg tabular-nums">{formatNumber(l.clicks, lang)}</p>
                  <p className="text-xs text-dim">{t('common.clicks')}</p>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
      </Card>
    </>
  );
}
