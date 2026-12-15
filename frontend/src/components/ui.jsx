/* eslint-disable react-refresh/only-export-components -- file component kèm vài hàm/hằng dùng chung */
import { forwardRef, useId } from 'react';
import { motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { SPRING } from '../lib/motion';
import { useI18n } from '../lib/i18n';

const cx = (...c) => c.filter(Boolean).join(' ');
export { cx };

const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover shadow-[0_6px_20px_-6px_var(--primary)]',
  secondary: 'bg-surface text-fg border border-line-strong hover:bg-surface-2',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
  danger: 'bg-danger text-white hover:opacity-90',
  'danger-soft': 'bg-danger-soft text-danger hover:bg-danger hover:text-white',
};
const SIZES = {
  sm: 'h-8 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-xl',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, icon: Icon, iconRight: IconRight, className, children, disabled, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={disabled || loading ? undefined : { scale: 0.96 }}
      transition={SPRING}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-colors duration-150 select-none',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon && <Icon className="size-4" aria-hidden />}
      {children}
      {IconRight && !loading && <IconRight className="size-4" aria-hidden />}
    </motion.button>
  );
});

export function IconButton({ icon: Icon, label, className, variant = 'ghost', ...props }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      transition={SPRING}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-9 items-center justify-center rounded-lg transition-colors duration-150 disabled:opacity-40',
        variant === 'ghost' && 'text-muted hover:bg-surface-2 hover:text-fg',
        variant === 'danger' && 'text-muted hover:bg-danger-soft hover:text-danger',
        className,
      )}
      {...props}
    >
      <Icon className="size-[18px]" aria-hidden />
    </motion.button>
  );
}

export function Field({ label, hint, error, children, id, className }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
        </label>
      )}
      {children}
      {error ? <p className="text-xs text-danger">{error}</p> : hint && <p className="text-xs text-dim">{hint}</p>}
    </div>
  );
}

const inputCls =
  'w-full rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-fg placeholder:text-dim ' +
  'transition-[border-color,box-shadow] duration-150 outline-none focus:border-accent focus:ring-4 focus:ring-accent-soft ' +
  'disabled:opacity-60';

export const Input = forwardRef(function Input({ label, hint, error, icon: Icon, className, inputClassName, prefix, ...props }, ref) {
  const autoId = useId();
  const id = props.id || autoId;
  return (
    <Field label={label} hint={hint} error={error} id={id} className={className}>
      <div className="relative flex items-center">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 size-4 text-dim" aria-hidden />}
        {prefix && (
          <span className="pointer-events-none absolute left-3.5 font-mono text-sm text-dim" aria-hidden>
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          className={cx(inputCls, 'h-11', Icon && 'pl-10', error && 'border-danger', inputClassName)}
          style={prefix ? { paddingLeft: `calc(0.875rem + ${prefix.length}ch + 0.25rem)` } : undefined}
          {...props}
        />
      </div>
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, hint, className, children, ...props }, ref) {
  const autoId = useId();
  const id = props.id || autoId;
  return (
    <Field label={label} hint={hint} id={id} className={className}>
      <select ref={ref} id={id} className={cx(inputCls, 'h-11 cursor-pointer pr-8')} {...props}>
        {children}
      </select>
    </Field>
  );
});

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface shadow-card', className)} {...props}>
      {children}
    </div>
  );
}

const BADGES = {
  neutral: 'bg-surface-2 text-muted',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};
export function Badge({ tone = 'neutral', className, children, dot }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', BADGES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useI18n();
  const map = { active: ['success', t('status.active')], paused: ['warning', t('status.paused')], expired: ['danger', t('status.expired')] };
  const [tone, label] = map[status] || ['neutral', status];
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}

export function Spinner({ className }) {
  return <Loader2 className={cx('size-5 animate-spin text-accent', className)} aria-hidden />;
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-lg bg-surface-2', className)} />;
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && (
        <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Icon className="size-7" aria-hidden />
        </div>
      )}
      <p className="text-base font-semibold text-fg">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Nút chọn dạng viên thuốc, viên được chọn trượt qua (layoutId) */
export function Segmented({ options, value, onChange, id, size = 'md' }) {
  return (
    <div role="tablist" className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative rounded-lg font-semibold transition-colors duration-150',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              active ? 'text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={SPRING}
                className="absolute inset-0 rounded-lg border border-line bg-surface shadow-card"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
