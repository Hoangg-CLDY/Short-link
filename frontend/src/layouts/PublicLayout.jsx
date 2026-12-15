import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, LayoutDashboard, Menu, X } from 'lucide-react';
import { Logo, LangToggle, ThemeToggle } from '../components/bits';
import { Button, cx } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { EASE_OUT } from '../lib/motion';
import AnimatedOutlet from './AnimatedOutlet';

export default function PublicLayout() {
  const { t } = useI18n();
  const { user } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Đóng menu mobile khi chuyển trang
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMenu(false);
  }

  const links = [
    { href: '/#features', label: t('nav.features') },
    { href: '/#how', label: t('nav.how') },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className={cx(
          'sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300',
          scrolled || menu ? 'border-b border-line bg-bg/80 backdrop-blur-xl' : 'border-b border-transparent',
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label={t('nav.main')}>
            {links.map((l) => (
              <a key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-fg">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <LangToggle />
            <ThemeToggle />
            <div className="ml-2 hidden items-center gap-2 sm:flex">
              {user ? (
                <Link to="/app">
                  <Button size="sm" icon={LayoutDashboard}>
                    {t('nav.dashboard')}
                  </Button>
                </Link>
              ) : (
                <>
                  <NavLink to="/login" className="rounded-lg px-3 py-1.5 text-sm font-semibold text-fg transition-colors hover:bg-surface-2">
                    {t('nav.login')}
                  </NavLink>
                  <Link to="/register">
                    <Button size="sm" iconRight={ArrowRight}>
                      {t('nav.start')}
                    </Button>
                  </Link>
                </>
              )}
            </div>
            <button
              type="button"
              className="ml-1 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg sm:hidden"
              onClick={() => setMenu((m) => !m)}
              aria-label={t('nav.menu')}
              aria-expanded={menu}
            >
              {menu ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menu && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
              className="border-t border-line px-4 pb-4 sm:hidden"
            >
              <div className="flex flex-col gap-1 pt-3">
                {links.map((l) => (
                  <a key={l.href} href={l.href} onClick={() => setMenu(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg">
                    {l.label}
                  </a>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {user ? (
                    <Link to="/app" className="col-span-2">
                      <Button className="w-full" icon={LayoutDashboard}>
                        {t('nav.dashboard')}
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link to="/login">
                        <Button variant="secondary" className="w-full">
                          {t('nav.login')}
                        </Button>
                      </Link>
                      <Link to="/register">
                        <Button className="w-full">{t('nav.start')}</Button>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <AnimatedOutlet />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-dim sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <Logo compact />
            <span>{t('footer.note')}</span>
          </div>
          <span>© {new Date().getFullYear()} SLinkTrack</span>
        </div>
      </footer>
    </div>
  );
}
