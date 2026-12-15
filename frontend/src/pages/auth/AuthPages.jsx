import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, RotateCw, ShieldCheck } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n';
import { EASE_OUT } from '../../lib/motion';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthCard({ title, subtitle, children, footer }) {
  return (
    <Card className="p-6 shadow-pop sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-fg">{title}</h1>
      {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">{footer}</div>}
    </Card>
  );
}

function PasswordInput({ label, value, onChange, error, autoComplete, hint }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        label={label}
        icon={Lock}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        error={error}
        hint={hint}
        autoComplete={autoComplete}
        inputClassName="pr-11"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-[30px] right-1.5 flex size-8 items-center justify-center rounded-lg text-dim hover:text-fg"
        aria-label={show ? t('auth.hidePw') : t('auth.showPw')}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const errText = (err, t) => (err.message === 'network' ? t('error.network') : err.message);

export function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') || '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = t('auth.err.email');
    if (!password) errs.password = t('auth.err.password');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      const u = await login(email, password);
      toast.success(t('auth.welcome'), u?.email);
      const next = params.get('next');
      navigate(next && next.startsWith('/app') ? next : '/app', { replace: true });
    } catch (err) {
      setErrors({ form: errText(err, t) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title={t('auth.login.title')}
      subtitle={t('auth.login.sub')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-semibold text-accent hover:underline">
            {t('auth.register.link')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={errors.form} />
        <Input label={t('auth.email')} icon={Mail} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} placeholder="ban@example.com" />
        <PasswordInput label={t('auth.password')} value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} autoComplete="current-password" />
        <div className="-mt-1 flex justify-end">
          <Link to="/forgot" className="text-sm font-semibold text-accent hover:underline">
            {t('auth.forgot.link')}
          </Link>
        </div>
        <Button type="submit" size="lg" loading={loading} iconRight={ArrowRight}>
          {t('auth.login.btn')}
        </Button>
      </form>
    </AuthCard>
  );
}

function FormError({ message }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto', transition: { duration: 0.25, ease: EASE_OUT } }}
          exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
          className="overflow-hidden"
          role="alert"
        >
          <div className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{message}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function strength(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 3);
}

function StrengthBar({ password }) {
  const { t } = useI18n();
  if (!password) return null;
  const s = strength(password);
  const labels = [t('auth.pw.weak'), t('auth.pw.weak'), t('auth.pw.ok'), t('auth.pw.strong')];
  const colors = ['bg-danger', 'bg-danger', 'bg-warning', 'bg-success'];
  return (
    <div className="-mt-2 flex items-center gap-3">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
            <motion.div className={`h-full ${colors[s]}`} initial={{ width: 0 }} animate={{ width: i < Math.max(s, 1) ? '100%' : '0%' }} transition={{ duration: 0.3 }} />
          </div>
        ))}
      </div>
      <span className="text-xs text-dim">{labels[s]}</span>
    </div>
  );
}

export function Register() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('auth.err.email');
    if (form.password.length < 6) errs.password = t('auth.err.pwShort');
    if (form.confirm !== form.password) errs.confirm = t('auth.err.mismatch');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await api('/api/auth/register', { method: 'POST', body: { email: form.email.trim(), password: form.password }, auth: false });
      toast.success(t('auth.register.done'), t('auth.register.doneSub'));
      navigate(`/login?email=${encodeURIComponent(form.email.trim())}`);
    } catch (err) {
      setErrors({ form: errText(err, t) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title={t('auth.register.title')}
      subtitle={t('auth.register.sub')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t('auth.login.link')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={errors.form} />
        <Input label={t('auth.email')} icon={Mail} type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="ban@example.com" />
        <PasswordInput label={t('auth.password')} value={form.password} onChange={set('password')} error={errors.password} autoComplete="new-password" />
        <StrengthBar password={form.password} />
        <PasswordInput label={t('auth.confirm')} value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
        <Button type="submit" size="lg" loading={loading} iconRight={ArrowRight}>
          {t('auth.register.btn')}
        </Button>
      </form>
    </AuthCard>
  );
}

export function Forgot() {
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const id = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);

  const requestCode = async (e) => {
    e?.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return setErrors({ email: t('auth.err.email') });
    setErrors({});
    setLoading(true);
    try {
      const data = await api('/api/auth/forgot', { method: 'POST', body: { email: email.trim() }, auth: false });
      if (data.otp) setOtp(data.otp); // chỉ có khi backend bật chế độ dev SEND_RESET_LINK_IN_RESPONSE
      setStep('reset');
      setCountdown(60);
      toast.info(t('auth.forgot.sent'), data.message);
    } catch (err) {
      setErrors({ form: errText(err, t) });
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\d{6}$/.test(otp)) errs.otp = t('auth.err.otp');
    if (pw.length < 6) errs.pw = t('auth.err.pwShort');
    if (confirm !== pw) errs.confirm = t('auth.err.mismatch');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    try {
      await api('/api/auth/reset', { method: 'POST', body: { email: email.trim(), otp, new_password: pw }, auth: false });
      toast.success(t('auth.reset.done'));
      navigate(`/login?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setErrors({ form: errText(err, t) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title={step === 'email' ? t('auth.forgot.title') : t('auth.reset.title')}
      subtitle={step === 'email' ? t('auth.forgot.sub') : t('auth.reset.sub', { email })}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline">
          <ArrowLeft className="size-4" aria-hidden />
          {t('auth.backToLogin')}
        </Link>
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {step === 'email' ? (
          <motion.form
            key="email"
            onSubmit={requestCode}
            className="flex flex-col gap-4"
            noValidate
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            exit={{ opacity: 0, x: -16, transition: { duration: 0.15 } }}
          >
            <FormError message={errors.form} />
            <Input label={t('auth.email')} icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} placeholder="ban@example.com" autoComplete="email" />
            <Button type="submit" size="lg" loading={loading} iconRight={ArrowRight}>
              {t('auth.forgot.btn')}
            </Button>
          </motion.form>
        ) : (
          <motion.form
            key="reset"
            onSubmit={reset}
            className="flex flex-col gap-4"
            noValidate
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
            exit={{ opacity: 0, x: 16, transition: { duration: 0.15 } }}
          >
            <FormError message={errors.form} />
            <div className="flex items-end gap-2">
              <Input
                label={t('auth.otp')}
                icon={ShieldCheck}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                error={errors.otp}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                inputClassName="font-mono tracking-[0.4em]"
                className="flex-1"
              />
              <Button type="button" variant="secondary" icon={RotateCw} disabled={countdown > 0 || loading} onClick={requestCode} className={errors.otp ? 'mb-6' : ''}>
                {countdown > 0 ? `${countdown}s` : t('auth.resend')}
              </Button>
            </div>
            <PasswordInput label={t('auth.newPassword')} value={pw} onChange={(e) => setPw(e.target.value)} error={errors.pw} autoComplete="new-password" />
            <PasswordInput label={t('auth.confirm')} value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} autoComplete="new-password" />
            <Button type="submit" size="lg" loading={loading} icon={KeyRound}>
              {t('auth.reset.btn')}
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthCard>
  );
}
