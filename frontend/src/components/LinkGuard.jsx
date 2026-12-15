// "Liên kết không bao giờ chết": trạng thái trang gốc và bản lưu trên Internet Archive.
import { useState } from 'react';
import { motion } from 'motion/react';
import { Archive, CircleAlert, CircleCheck, CircleHelp, ExternalLink, LifeBuoy, RefreshCw, ShieldCheck } from 'lucide-react';
import { notifyLinksChanged } from './LinkModals';
import { useToast } from './Toast';
import { Badge, Button, Card, cx } from './ui';
import { api } from '../lib/api';
import { formatDate, formatDateTime } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { fadeUp } from '../lib/motion';

/** Nhãn nhỏ trong danh sách: chỉ hiện khi trang gốc đã hỏng */
export function GuardBadge({ link }) {
  const { t } = useI18n();
  if (link.health !== 'broken') return null;
  return link.archive_url ? (
    <Badge tone="warning" className="gap-1">
      <LifeBuoy className="size-3" aria-hidden />
      {t('guard.badge.archive')}
    </Badge>
  ) : (
    <Badge tone="danger" className="gap-1">
      <CircleAlert className="size-3" aria-hidden />
      {t('guard.badge.broken')}
    </Badge>
  );
}

function stateOf(link) {
  if (link.health === 'broken') return link.archive_url ? 'rescued' : 'broken';
  if (link.health === 'ok') return 'ok';
  return link.health_checked_at ? 'unsure' : 'pending';
}

const LOOK = {
  ok: { icon: CircleCheck, box: 'bg-success-soft text-success' },
  rescued: { icon: LifeBuoy, box: 'bg-warning-soft text-warning' },
  broken: { icon: CircleAlert, box: 'bg-danger-soft text-danger' },
  unsure: { icon: CircleHelp, box: 'bg-surface-2 text-muted' },
  pending: { icon: CircleHelp, box: 'bg-surface-2 text-muted' },
};

/** Thẻ trên trang chi tiết liên kết */
export function GuardCard({ code, link, canEdit }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  if (!link) return null;
  const state = stateOf(link);
  const { icon: Icon, box } = LOOK[state];

  const check = async () => {
    setChecking(true);
    try {
      const d = await api(`/api/links/${encodeURIComponent(code)}/check`, { method: 'POST' });
      const s = stateOf(d);
      if (s === 'ok') toast.success(t('guard.checked.ok'), d.health_detail);
      else if (s === 'rescued') toast.warning(t('guard.checked.rescued'), d.health_detail);
      else if (s === 'broken') toast.error(t('guard.checked.broken'), d.health_detail);
      else toast.info(t('guard.checked.unsure'), d.health_detail);
      notifyLinksChanged();
    } catch (err) {
      toast.error(t('guard.checkFail'), err.message);
    } finally {
      setChecking(false);
    }
  };

  const since = link.broken_since ? formatDate(link.broken_since, lang) : '';
  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className="mt-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-xl', box)}>
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-dim uppercase">
                <ShieldCheck className="size-3.5" aria-hidden />
                {t('guard.title')}
              </p>
              <h2 className="mt-1 font-semibold text-fg">{t(`guard.state.${state}`, { date: since })}</h2>
              <p className="mt-1 text-sm text-muted">{t(`guard.text.${state}`)}</p>
              {link.health_checked_at && (
                <p className="mt-2 text-xs text-dim">
                  {t('guard.lastCheck', { date: formatDateTime(link.health_checked_at, lang) })}
                  {link.health_detail ? ` · ${link.health_detail}` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-line bg-surface-2/50 p-4 md:w-72">
            <div className="flex items-start gap-2.5">
              <Archive className="mt-0.5 size-4 shrink-0 text-dim" aria-hidden />
              <div className="min-w-0 text-sm">
                {link.archive_url ? (
                  <>
                    <p className="font-semibold text-fg">{t('guard.archive.has', { date: formatDate(link.archived_at, lang) })}</p>
                    <a href={link.archive_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-accent hover:underline">
                      {t('guard.archive.open')}
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-fg">{t('guard.archive.none')}</p>
                    <p className="mt-0.5 text-xs text-dim">{t('guard.archive.noneText')}</p>
                  </>
                )}
              </div>
            </div>
            {canEdit && (
              <Button variant="secondary" size="sm" icon={RefreshCw} loading={checking} onClick={check}>
                {t('guard.checkNow')}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
