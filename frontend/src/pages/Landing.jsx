import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  ChevronDown,
  ExternalLink,
  FileDown,
  History,
  KeyRound,
  Link2,
  MousePointerClick,
  QrCode,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import { CopyButton } from '../components/bits';
import { AreaChart, BarList } from '../components/charts';
import { QrModal } from '../components/LinkModals';
import { Button, Card, cx } from '../components/ui';
import { API_URL, api, qrUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { hostOf, isValidUrl, normalizeUrl } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { EASE_OUT, SPRING, SPRING_SOFT } from '../lib/motion';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const RECENT_KEY = 'recentLinks';
const readRecent = () => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 5);
  } catch {
    return [];
  }
};
const saveRecent = (list) => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5)));
  } catch {
    /* bỏ qua */
  }
};

/* ------------------------------------------------------------ chữ xoay vòng */
function RotatingWord({ words }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [ticks, setTicks] = useState(0);
  const maxTicks = words.length * 2; // dừng sau 2 vòng để không chuyển động mãi (WCAG 2.2.2)

  useEffect(() => {
    if (reduce || ticks >= maxTicks) return undefined;
    const id = setTimeout(() => {
      setI((v) => (v + 1) % words.length);
      setTicks((n) => n + 1);
    }, 2400);
    return () => clearTimeout(id);
  }, [ticks, reduce, maxTicks, words.length]);

  return (
    <span className="relative inline-grid overflow-hidden align-bottom">
      {/* giữ chỗ bằng từ dài nhất để dòng không nhảy */}
      <span className="invisible col-start-1 row-start-1" aria-hidden>
        {words.reduce((a, b) => (b.length > a.length ? b : a), '')}
      </span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={words[i % words.length]}
          className="text-gradient col-start-1 row-start-1"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1, transition: { duration: 0.45, ease: EASE_OUT } }}
          exit={{ y: '-60%', opacity: 0, transition: { duration: 0.2 } }}
        >
          {words[i % words.length]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/* ------------------------------------------------------------ khung rút gọn */
function ShortenCard() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [url, setUrl] = useState('');
  const [alias, setAlias] = useState('');
  const [custom, setCustom] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [recent, setRecent] = useState(readRecent);
  const [qr, setQr] = useState(null);
  const input = useRef(null);

  const fail = (msg) => {
    setError(msg);
    setShake((s) => s + 1);
    input.current?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    const target = normalizeUrl(url);
    if (!target) return fail(t('home.err.empty'));
    if (!isValidUrl(target)) return fail(t('links.err.url'));
    if (custom && alias && !/^[A-Za-z0-9_-]{3,40}$/.test(alias)) return fail(t('links.err.alias'));
    setError('');
    setLoading(true);
    try {
      const data = await api('/api/shorten', { method: 'POST', body: { url: target, alias: custom && alias ? alias : null } });
      const item = { code: data.short_code, short: data.short_url, url: target, at: Date.now() };
      setResult(item);
      if (!user) {
        const next = [item, ...recent.filter((r) => r.code !== item.code)];
        setRecent(next.slice(0, 5));
        saveRecent(next);
      }
      setUrl('');
      setAlias('');
    } catch (err) {
      fail(err.message === 'network' ? t('error.network') : err.message);
    } finally {
      setLoading(false);
    }
  };

  const clearRecent = () => {
    setRecent([]);
    saveRecent([]);
  };

  return (
    <>
      <Card className="hero-card relative overflow-hidden p-5 shadow-pop sm:p-7">
        <div className="pointer-events-none absolute -top-24 -right-24 size-56 rounded-full bg-[var(--glow-1)] blur-3xl" aria-hidden />
        <div className="relative">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Link2 className="size-[18px]" aria-hidden />
            </span>
            <h2 className="text-lg font-bold text-fg">{t('home.card.title')}</h2>
          </div>

          <form onSubmit={submit} noValidate>
            <motion.div
              key={shake}
              animate={shake ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
              transition={{ duration: 0.35 }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <label className="sr-only" htmlFor="long-url">
                {t('home.card.label')}
              </label>
              <input
                ref={input}
                id="long-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={t('home.card.placeholder')}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                className={cx(
                  'h-12 w-full min-w-0 rounded-xl border bg-surface-2 px-4 text-[15px] text-fg placeholder:text-dim outline-none sm:flex-1',
                  'transition-[border-color,box-shadow] duration-150 focus:border-accent focus:ring-4 focus:ring-accent-soft',
                  error ? 'border-danger' : 'border-line-strong',
                )}
              />
              <Button type="submit" size="lg" loading={loading} iconRight={loading ? undefined : ArrowRight} className="sm:w-auto">
                {t('home.card.submit')}
              </Button>
            </motion.div>
            <AnimatePresence>
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-2 text-sm text-danger"
                  role="alert"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setCustom((c) => !c)}
              className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-accent"
              aria-expanded={custom}
            >
              <Wand2 className="size-4" aria-hidden />
              {t('home.card.custom')}
              <ChevronDown className={cx('size-4 transition-transform duration-200', custom && 'rotate-180')} aria-hidden />
            </button>
            <div className="collapse-grid" data-open={custom}>
              <div>
                <div className="relative mt-3 flex items-center">
                  <span className="pointer-events-none absolute left-4 font-mono text-sm text-dim">{API_URL.replace(/^https?:\/\//, '')}/</span>
                  <input
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="ten-cua-ban"
                    aria-label={t('links.f.alias')}
                    tabIndex={custom ? 0 : -1}
                    className="h-11 w-full rounded-xl border border-line-strong bg-surface-2 pr-4 font-mono text-sm text-fg outline-none placeholder:text-dim focus:border-accent focus:ring-4 focus:ring-accent-soft"
                    style={{ paddingLeft: `calc(1rem + ${API_URL.replace(/^https?:\/\//, '').length + 1}ch + 0.25rem)` }}
                  />
                </div>
              </div>
            </div>
          </form>

          <AnimatePresence initial={false}>
            {result && (
              <motion.div
                key={result.code}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto', transition: { duration: 0.35, ease: EASE_OUT } }}
                exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
                className="overflow-hidden"
              >
                <div className="mt-5 flex items-center gap-4 rounded-xl border border-line bg-surface-2 p-3.5">
                  <motion.button
                    type="button"
                    onClick={() => setQr(result.code)}
                    initial={{ scale: 0.5, rotate: -8, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1, transition: { ...SPRING_SOFT, delay: 0.12 } }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="shrink-0 rounded-lg border border-line bg-white p-1.5"
                    aria-label={t('links.qrTitle')}
                  >
                    <img src={qrUrl(result.code)} alt="" className="size-16" />
                  </motion.button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold tracking-wide text-dim uppercase">{t('home.card.yourLink')}</p>
                    <a href={result.short} target="_blank" rel="noreferrer" className="mt-0.5 block truncate font-mono text-[15px] font-semibold text-accent hover:underline" title={result.short}>
                      {result.short.replace(/^https?:\/\//, '')}
                    </a>
                    <p className="mt-0.5 truncate text-xs text-dim">→ {hostOf(result.url)}</p>
                  </div>
                  <CopyButton text={result.short} variant="primary" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-5 flex items-start gap-2 text-sm text-muted">
            {user ? (
              <>
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>
                  {t('home.card.saved')}{' '}
                  <Link to="/app/links" className="font-semibold text-accent hover:underline">
                    {t('home.card.toDashboard')}
                  </Link>
                </span>
              </>
            ) : (
              <>
                <BarChart3 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                <span>
                  {t('home.card.wantStats')}{' '}
                  <Link to="/register" className="font-semibold text-accent hover:underline">
                    {t('home.card.signup')}
                  </Link>
                </span>
              </>
            )}
          </div>
        </div>
      </Card>

      <AnimatePresence initial={false}>
        {!user && recent.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="hero-card mt-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold text-fg">
                <History className="size-4 text-dim" aria-hidden />
                {t('home.recent')}
              </p>
              <button type="button" onClick={clearRecent} className="flex items-center gap-1 text-xs font-medium text-dim hover:text-danger">
                <Trash2 className="size-3.5" aria-hidden />
                {t('home.recentClear')}
              </button>
            </div>
            <ul className="flex flex-col">
              <AnimatePresence initial={false}>
                {recent.map((r) => (
                  <motion.li
                    key={r.code}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={SPRING}
                    className="flex items-center gap-3 border-t border-line py-2 first:border-t-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-sm text-accent">{r.short.replace(/^https?:\/\//, '')}</p>
                      <p className="truncate text-xs text-dim">{hostOf(r.url)}</p>
                    </div>
                    <a href={r.short} target="_blank" rel="noreferrer" className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" aria-label={t('common.open')}>
                      <ExternalLink className="size-4" />
                    </a>
                    <CopyButton text={r.short} size="sm" label={false} variant="ghost" />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <QrModal code={qr} onClose={() => setQr(null)} />
    </>
  );
}

/* ------------------------------------------------------------ bản xem trước bảng điều khiển */
const SAMPLE_DAYS = [12, 18, 15, 26, 22, 31, 28, 40, 36, 44, 39, 52, 47, 58].map((v, i) => ({
  day: new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10),
  value: v,
}));

function DashboardPreview() {
  const { t } = useI18n();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  return (
    <div ref={ref} className="reveal relative">
      <div className="absolute -inset-4 rounded-[28px] bg-gradient-to-br from-[var(--glow-1)] to-[var(--glow-2)] blur-2xl" aria-hidden />
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fg">{t('home.preview.chartTitle')}</p>
            <p className="text-xs text-dim">{t('home.preview.sample')}</p>
          </div>
          <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">+38%</span>
        </div>
        <div className="mb-4 grid grid-cols-3 gap-3">
          {[
            [t('home.preview.clicks'), '548'],
            [t('home.preview.links'), '12'],
            [t('home.preview.top'), 'Facebook'],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="truncate text-xs text-dim">{k}</p>
              <p className="mt-1 truncate text-lg font-bold text-fg">{v}</p>
            </div>
          ))}
        </div>
        {inView ? <AreaChart data={SAMPLE_DAYS} height={190} /> : <div style={{ height: 190 }} />}
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <BarList
            items={[
              { label: 'Facebook', value: 212 },
              { label: 'Zalo', value: 141 },
              { label: 'Google', value: 96 },
              { label: 'TikTok', value: 63 },
            ]}
            limit={4}
          />
          <BarList
            items={[
              { label: t('home.preview.mobile'), value: 331 },
              { label: t('home.preview.desktop'), value: 167 },
              { label: t('home.preview.tablet'), value: 50 },
            ]}
            limit={3}
          />
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------ trang */
export default function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();
  const root = useRef(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Màn mở đầu: tiêu đề trượt lên từng dòng, rồi mô tả, nút, khung rút gọn
        const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.8 } });
        tl.from('.hero-badge', { autoAlpha: 0, y: 12, duration: 0.5 })
          .from('.hero-line > span', { yPercent: 110, stagger: 0.12, ease: 'power4.out', duration: 0.9 }, '-=0.2')
          .from('.hero-sub', { autoAlpha: 0, y: 16 }, '-=0.55')
          .from('.hero-cta > *', { autoAlpha: 0, y: 14, stagger: 0.08, duration: 0.6 }, '-=0.55')
          .from('.hero-meta > *', { autoAlpha: 0, y: 8, stagger: 0.06, duration: 0.5 }, '-=0.45')
          .from('.hero-card', { autoAlpha: 0, y: 36, scale: 0.97, stagger: 0.1, ease: 'back.out(1.4)', duration: 0.9 }, '-=0.9');

        // Hiện dần khi cuộn tới (gom theo lô)
        gsap.set('.reveal', { autoAlpha: 0, y: 32 });
        ScrollTrigger.batch('.reveal', {
          start: 'top 88%',
          once: true,
          onEnter: (els) => gsap.to(els, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 0.7, ease: 'power3.out', overwrite: true }),
        });

        // Đường nối 3 bước vẽ dần theo thanh cuộn
        gsap.fromTo(
          '.how-line',
          { scaleX: 0 },
          { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.how-steps', start: 'top 80%', end: 'bottom 60%', scrub: true } },
        );
      });
      document.fonts?.ready.then(() => ScrollTrigger.refresh());
      return () => mm.revert();
    },
    { scope: root },
  );

  const highlights = [
    { icon: Zap, title: t('home.hl.1.t'), text: t('home.hl.1.d') },
    { icon: QrCode, title: t('home.hl.2.t'), text: t('home.hl.2.d') },
    { icon: BarChart3, title: t('home.hl.3.t'), text: t('home.hl.3.d') },
    { icon: Users, title: t('home.hl.4.t'), text: t('home.hl.4.d') },
  ];
  const features = [
    { icon: Link2, title: t('home.f.1.t'), text: t('home.f.1.d') },
    { icon: MousePointerClick, title: t('home.f.2.t'), text: t('home.f.2.d') },
    { icon: QrCode, title: t('home.f.3.t'), text: t('home.f.3.d') },
    { icon: KeyRound, title: t('home.f.4.t'), text: t('home.f.4.d') },
    { icon: CalendarClock, title: t('home.f.5.t'), text: t('home.f.5.d') },
    { icon: Users, title: t('home.f.6.t'), text: t('home.f.6.d') },
    { icon: Tag, title: t('home.f.7.t'), text: t('home.f.7.d') },
    { icon: FileDown, title: t('home.f.8.t'), text: t('home.f.8.d') },
  ];
  const steps = [
    { icon: Link2, title: t('home.how.1.t'), text: t('home.how.1.d') },
    { icon: Share2, title: t('home.how.2.t'), text: t('home.how.2.d') },
    { icon: BarChart3, title: t('home.how.3.t'), text: t('home.how.3.d') },
  ];

  return (
    <div ref={root}>
      {/* ---------------- HERO ---------------- */}
      <section className="glow-bg relative -mt-16 overflow-hidden pt-16">
        <div className="grid-pattern pointer-events-none absolute inset-0" aria-hidden />
        <div className="drift pointer-events-none absolute top-24 -left-20 size-72 rounded-full bg-[var(--glow-1)] blur-3xl" aria-hidden />
        <div className="drift pointer-events-none absolute right-0 bottom-0 size-80 rounded-full bg-[var(--glow-2)] blur-3xl [animation-delay:-9s]" aria-hidden />

        {/* Điện thoại: tiêu đề -> khung rút gọn -> nút. Máy tính: chữ bên trái, khung rút gọn bên phải */}
        <div className="relative mx-auto grid max-w-6xl gap-x-14 gap-y-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-24">
          <div className="lg:self-end">
            <span className="hero-badge inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs font-semibold text-muted backdrop-blur">
              <Sparkles className="size-3.5 text-accent" aria-hidden />
              {t('home.badge')}
            </span>
            <h1 className="mt-6 text-[2.6rem] leading-[1.08] font-extrabold tracking-tight text-fg sm:text-6xl">
              <span className="hero-line split-line block">
                <span className="block">{t('home.title1')}</span>
              </span>
              <span className="hero-line split-line block">
                <span className="block">
                  <RotatingWord words={[t('home.rot1'), t('home.rot2'), t('home.rot3')]} />
                </span>
              </span>
            </h1>
            <p className="hero-sub mt-6 max-w-xl text-lg leading-relaxed text-muted">{t('home.subtitle')}</p>
          </div>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <ShortenCard />
          </div>
          <div className="lg:self-start">
            <div className="hero-cta flex flex-wrap gap-3">
              <Link to={user ? '/app' : '/register'}>
                <Button size="lg" iconRight={ArrowRight}>
                  {user ? t('nav.dashboard') : t('home.ctaPrimary')}
                </Button>
              </Link>
              <a href="#how">
                <Button size="lg" variant="secondary">
                  {t('home.ctaSecondary')}
                </Button>
              </a>
            </div>
            <ul className="hero-meta mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              {[t('home.meta1'), t('home.meta2'), t('home.meta3')].map((m) => (
                <li key={m} className="flex items-center gap-1.5">
                  <Check className="size-4 text-success" aria-hidden />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative border-t border-line bg-bg/40 backdrop-blur">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-4">
            {highlights.map(({ icon: Icon, title, text }) => (
              <div key={title} className="reveal flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-accent">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-fg">{title}</p>
                  <p className="mt-0.5 text-sm text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- TÍNH NĂNG ---------------- */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
        <div className="reveal mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-accent uppercase">{t('home.features.kicker')}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">{t('home.features.title')}</h2>
          <p className="mt-4 text-muted">{t('home.features.sub')}</p>
        </div>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="reveal group rounded-2xl border border-line bg-surface p-6 shadow-card transition-[transform,border-color] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:border-line-strong"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold text-fg">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- XEM TRƯỚC ---------------- */}
      <section className="border-y border-line bg-bg-soft">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div className="reveal">
            <p className="text-sm font-semibold tracking-wide text-accent uppercase">{t('home.preview.kicker')}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">{t('home.preview.title')}</h2>
            <p className="mt-4 text-muted">{t('home.preview.sub')}</p>
            <ul className="mt-6 flex flex-col gap-3">
              {[t('home.preview.p1'), t('home.preview.p2'), t('home.preview.p3')].map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-fg">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <DashboardPreview />
        </div>
      </section>

      {/* ---------------- CÁCH HOẠT ĐỘNG ---------------- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
        <div className="reveal mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-accent uppercase">{t('home.how.kicker')}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-fg sm:text-4xl">{t('home.how.title')}</h2>
        </div>
        <div className="how-steps relative mt-14 grid gap-8 md:grid-cols-3">
          <div className="absolute top-7 right-[16%] left-[16%] hidden h-px bg-line md:block" aria-hidden>
            <div className="how-line h-full origin-left bg-gradient-to-r from-[var(--accent)] to-[var(--teal)]" />
          </div>
          {steps.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="reveal relative flex flex-col items-center text-center">
              <span className="relative flex size-14 items-center justify-center rounded-2xl border border-line bg-surface text-accent shadow-card">
                <Icon className="size-6" aria-hidden />
                <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">{i + 1}</span>
              </span>
              <h3 className="mt-5 text-lg font-semibold text-fg">{title}</h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- KÊU GỌI ---------------- */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="reveal relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-[#5b4bd6] via-[#6d5ce8] to-[#0d9488] px-6 py-14 text-center shadow-pop sm:px-12">
          <div className="grid-pattern pointer-events-none absolute inset-0 opacity-30" aria-hidden />
          <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-4xl">{t('home.cta.title')}</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-white/85">{t('home.cta.sub')}</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to={user ? '/app' : '/register'}>
              <motion.span
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-[#3b2fb0] shadow-lg"
              >
                {user ? t('nav.dashboard') : t('home.ctaPrimary')}
                <ArrowRight className="size-4" aria-hidden />
              </motion.span>
            </Link>
            {!user && (
              <Link to="/login" className="inline-flex h-12 items-center rounded-xl border border-white/40 px-6 font-semibold text-white transition-colors hover:bg-white/10">
                {t('nav.login')}
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
