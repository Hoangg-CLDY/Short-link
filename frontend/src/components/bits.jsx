import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Languages, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SPRING } from '../lib/motion';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { cx } from './ui';

export function Logo({ to = '/', compact = false, className }) {
  return (
    <Link to={to} className={cx('group inline-flex items-center gap-2.5', className)} aria-label="SLinkTrack">
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8b7cf6] to-[#2dd4bf] shadow-[0_6px_18px_-6px_#8b7cf6] transition-transform duration-300 group-hover:rotate-[-8deg]">
        <svg viewBox="0 0 64 64" className="size-6" aria-hidden>
          <path d="M27 37l10-10" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
          <path
            d="M30 22l3-3a8 8 0 0 1 12 12l-3 3M34 42l-3 3a8 8 0 0 1-12-12l3-3"
            fill="none"
            stroke="#fff"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-lg font-extrabold tracking-tight text-fg">
          SLink<span className="text-gradient">Track</span>
        </span>
      )}
    </Link>
  );
}

export function ThemeToggle({ className }) {
  const { resolved, toggle } = useTheme();
  const { t } = useI18n();
  const dark = resolved === 'dark';
  return (
    <motion.button
      type="button"
      onClick={toggle}
      whileTap={{ scale: 0.9 }}
      transition={SPRING}
      aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
      title={dark ? t('theme.toLight') : t('theme.toDark')}
      className={cx('relative flex size-9 items-center justify-center overflow-hidden rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg', className)}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? 'moon' : 'sun'}
          initial={{ y: -16, opacity: 0, rotate: -90 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: 16, opacity: 0, rotate: 90 }}
          transition={{ duration: 0.2 }}
        >
          {dark ? <Moon className="size-[18px]" aria-hidden /> : <Sun className="size-[18px]" aria-hidden />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

export function LangToggle({ className }) {
  const { lang, setLang, t } = useI18n();
  return (
    <motion.button
      type="button"
      onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
      whileTap={{ scale: 0.92 }}
      transition={SPRING}
      aria-label={t('lang.switch')}
      title={t('lang.switch')}
      className={cx('flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg', className)}
    >
      <Languages className="size-4" aria-hidden />
      {lang === 'vi' ? 'VI' : 'EN'}
    </motion.button>
  );
}

export function CopyButton({ text, className, label, size = 'md', variant = 'soft' }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const copy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  const Icon = copied ? Check : Copy;
  return (
    <motion.button
      type="button"
      onClick={copy}
      whileTap={{ scale: 0.92 }}
      transition={SPRING}
      aria-label={copied ? t('common.copied') : t('common.copy')}
      title={copied ? t('common.copied') : t('common.copy')}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 font-semibold transition-colors duration-150',
        size === 'sm' ? 'h-8 rounded-lg px-2 text-xs' : 'h-9 rounded-lg px-3 text-sm',
        variant === 'soft' && (copied ? 'bg-success-soft text-success' : 'bg-accent-soft text-accent hover:bg-primary hover:text-on-primary'),
        variant === 'primary' && (copied ? 'bg-success text-white' : 'bg-primary text-on-primary hover:bg-primary-hover'),
        variant === 'ghost' && (copied ? 'text-success' : 'text-muted hover:bg-surface-2 hover:text-fg'),
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={copied ? 'y' : 'n'}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="flex"
        >
          <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden />
        </motion.span>
      </AnimatePresence>
      {label !== false && <span>{copied ? t('common.copied') : label || t('common.copy')}</span>}
    </motion.button>
  );
}
