import { motion } from 'motion/react';
import { Segmented, cx } from '../../components/ui';
import { useCountUp } from '../../lib/useCountUp';
import { formatNumber } from '../../lib/format';
import { useI18n } from '../../lib/i18n';
import { fadeUp } from '../../lib/motion';
import { PERIODS } from '../../lib/hooks';

export function StatTile({ icon: Icon, label, value, text, tone = 'accent', hero = false }) {
  const { lang } = useI18n();
  const isNumber = typeof value === 'number';
  const shown = useCountUp(isNumber ? value : 0);
  const tones = {
    accent: 'bg-accent-soft text-accent',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    teal: 'bg-[color-mix(in_oklab,var(--teal)_14%,transparent)] text-teal',
  };
  return (
    <motion.div variants={fadeUp} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className={cx('flex size-9 items-center justify-center rounded-xl', tones[tone])}>
            <Icon className="size-[18px]" aria-hidden />
          </span>
        )}
      </div>
      <p
        className={cx('mt-3 truncate font-bold tracking-tight text-fg tabular-nums', isNumber ? (hero ? 'text-4xl' : 'text-3xl') : 'text-xl sm:text-2xl')}
        title={isNumber ? undefined : value || ''}
      >
        {isNumber ? formatNumber(shown, lang) : value || '—'}
      </p>
      {text && <p className="mt-1 truncate text-xs text-dim">{text}</p>}
    </motion.div>
  );
}

export function PeriodPicker({ value, onChange, id = 'period' }) {
  const { t } = useI18n();
  return <Segmented id={id} value={value} onChange={onChange} options={PERIODS.map((p) => ({ value: p, label: t(`period.${p}`) }))} />;
}

export function LinkAvatar({ text, className }) {
  const ch = (text || '?').replace(/^\//, '').charAt(0).toUpperCase();
  return (
    <span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft font-bold text-accent', className)} aria-hidden>
      {ch}
    </span>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="font-semibold text-fg">{children}</h2>
      {action}
    </div>
  );
}
