import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Globe, LayoutDashboard, Link2, LogOut, Menu, Plus, ShieldCheck, User, Users, X } from 'lucide-react';
import { Logo, LangToggle, ThemeToggle } from '../components/bits';
import { Button, cx } from '../components/ui';
import { CreateLinkModal } from '../components/LinkModals';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { EASE_IN, EASE_OUT, SPRING } from '../lib/motion';
import { WorkspaceProvider, useWorkspace } from '../lib/workspace';
import AnimatedOutlet from './AnimatedOutlet';

function NavItems({ onNavigate }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const location = useLocation();
  const items = [
    { to: '/app', label: t('app.nav.overview'), icon: LayoutDashboard, end: true },
    { to: '/app/links', label: t('app.nav.links'), icon: Link2 },
    { to: '/app/workspaces', label: t('app.nav.workspaces'), icon: Users },
    ...(user?.role === 'admin' ? [{ to: '/app/admin', label: t('app.nav.admin'), icon: ShieldCheck }] : []),
  ];
  const isActive = (it) => (it.end ? location.pathname === it.to : location.pathname.startsWith(it.to));
  return (
    <nav className="flex flex-col gap-1" aria-label={t('nav.main')}>
      {items.map((it) => {
        const active = isActive(it);
        return (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            onClick={onNavigate}
            className={cx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors', active ? 'text-fg' : 'text-muted hover:text-fg')}
          >
            {active && <motion.span layoutId="nav-pill" transition={SPRING} className="absolute inset-0 rounded-xl border border-line bg-surface-2" />}
            <it.icon className={cx('relative size-[18px]', active && 'text-accent')} aria-hidden />
            <span className="relative">{it.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

function UserCard() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const initial = (user?.email || '?')[0].toUpperCase();
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8b7cf6] to-[#2dd4bf] text-sm font-bold text-white">
        {initial}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg" title={user?.email}>
          {user?.email}
        </p>
        <p className="text-xs text-dim">{user?.role === 'admin' ? t('role.admin') : t('role.member')}</p>
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={logout}
        className="flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
        aria-label={t('nav.logout')}
        title={t('nav.logout')}
      >
        <LogOut className="size-4" />
      </motion.button>
    </div>
  );
}

function WorkspaceSwitcher() {
  const { t } = useI18n();
  const { workspaces, currentId, select } = useWorkspace();
  const Icon = currentId ? Users : User;
  return (
    <label className="relative flex h-9 items-center gap-2 rounded-xl border border-line bg-surface pr-8 pl-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong">
      <Icon className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="sr-only">{t('ws.switch')}</span>
      <select
        value={currentId ?? ''}
        onChange={(e) => select(e.target.value ? Number(e.target.value) : null)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="">{t('ws.personal')}</option>
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
      <span className="max-w-[10rem] truncate">{currentId ? workspaces.find((w) => w.id === currentId)?.name : t('ws.personal')}</span>
      <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-dim" aria-hidden />
    </label>
  );
}

function Shell() {
  const { t } = useI18n();
  const { canEdit } = useWorkspace();
  const [drawer, setDrawer] = useState(false);
  const [create, setCreate] = useState(false);

  useEffect(() => {
    const open = () => setCreate(true);
    window.addEventListener('links:create', open);
    return () => window.removeEventListener('links:create', open);
  }, []);

  return (
    <div className="min-h-screen bg-bg">
      {/* Thanh bên (máy tính) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-bg-soft px-4 py-5 lg:flex">
        <Logo to="/app" className="px-2" />
        <div className="mt-8 flex-1">
          <NavItems />
        </div>
        <Link to="/" className="mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-muted transition-colors hover:text-fg">
          <Globe className="size-4" aria-hidden />
          {t('app.nav.home')}
        </Link>
        <UserCard />
      </aside>

      {/* Ngăn kéo (mobile) */}
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
              exit={{ x: '-100%', transition: { duration: 0.2, ease: EASE_IN } }}
              className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-line bg-bg-soft px-4 py-5"
            >
              <div className="flex items-center justify-between">
                <Logo to="/app" className="px-2" />
                <button type="button" onClick={() => setDrawer(false)} className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2" aria-label={t('common.close')}>
                  <X className="size-5" />
                </button>
              </div>
              <div className="mt-8 flex-1">
                <NavItems onNavigate={() => setDrawer(false)} />
              </div>
              <UserCard />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
          <button type="button" onClick={() => setDrawer(true)} className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg lg:hidden" aria-label={t('nav.menu')}>
            <Menu className="size-5" />
          </button>
          <WorkspaceSwitcher />
          <div className="ml-auto flex items-center gap-1">
            <LangToggle />
            <ThemeToggle />
            {canEdit && (
              <Button size="sm" icon={Plus} onClick={() => setCreate(true)} className="ml-2">
                <span className="hidden sm:inline">{t('links.create')}</span>
              </Button>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <AnimatedOutlet />
        </main>
      </div>

      <CreateLinkModal open={create} onClose={() => setCreate(false)} />
    </div>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return (
    <WorkspaceProvider>
      <Shell />
    </WorkspaceProvider>
  );
}
