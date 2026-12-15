import { Navigate, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { BarChart3, QrCode, Users } from 'lucide-react';
import { Logo, LangToggle, ThemeToggle } from '../components/bits';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { EASE_OUT } from '../lib/motion';
import AnimatedOutlet from './AnimatedOutlet';

export default function AuthLayout() {
  const { user } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  if (user && location.pathname !== '/forgot') return <Navigate to="/app" replace />;

  const points = [
    { icon: BarChart3, text: t('auth.point1') },
    { icon: QrCode, text: t('auth.point2') },
    { icon: Users, text: t('auth.point3') },
  ];

  return (
    <div className="glow-bg relative flex min-h-screen">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <aside className="relative hidden w-[44%] max-w-xl flex-col justify-between border-r border-line p-10 lg:flex">
        <Logo />
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE_OUT }}>
          <h2 className="text-3xl leading-tight font-bold tracking-tight text-fg">
            {t('auth.sideTitle1')} <span className="text-gradient">{t('auth.sideTitle2')}</span>
          </h2>
          <ul className="mt-8 flex flex-col gap-4">
            {points.map(({ icon: Icon, text }, i) => (
              <motion.li
                key={text}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.15 + i * 0.08 }}
                className="flex items-center gap-3 text-muted"
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                {text}
              </motion.li>
            ))}
          </ul>
        </motion.div>
        <p className="text-sm text-dim">{t('footer.note')}</p>
      </aside>

      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <span className="lg:invisible">
            <Logo />
          </span>
          <div className="flex items-center gap-1">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 pb-12">
          <AnimatedOutlet className="w-full max-w-md" />
        </div>
      </div>
    </div>
  );
}
