import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, Unlink } from 'lucide-react';
import { Button } from '../components/ui';
import { useI18n } from '../lib/i18n';
import { SPRING_SOFT } from '../lib/motion';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <motion.div
        initial={{ scale: 0.6, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={SPRING_SOFT}
        className="flex size-20 items-center justify-center rounded-3xl bg-accent-soft text-accent"
      >
        <Unlink className="size-10" aria-hidden />
      </motion.div>
      <p className="mt-6 font-mono text-sm font-semibold text-accent">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">{t('nf.title')}</h1>
      <p className="mt-2 max-w-md text-muted">{t('nf.text')}</p>
      <Link to="/" className="mt-8">
        <Button icon={ArrowLeft}>{t('nf.back')}</Button>
      </Link>
    </div>
  );
}
