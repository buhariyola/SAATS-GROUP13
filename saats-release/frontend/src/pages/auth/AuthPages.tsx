import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { api, errorMessage, TOKEN_KEY } from '@/lib/api';
import { HOME, type Role } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/states';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[#0b1224] via-indigo-950 to-slate-900 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-white shadow-2xl backdrop-blur"
      >
        <div className="mb-6">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 font-bold">S</div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-indigo-200/80">{subtitle}</p>
        </div>
        {children}
        <p className="mt-6 text-center text-xs text-indigo-200/70">
          <Link to="/about" className="hover:text-white">About SAATS</Link> · Group 13 · Northwest University Kano
        </p>
      </motion.div>
    </div>
  );
}

const onDark = 'bg-white/10 text-white ring-white/10 placeholder:text-indigo-200/50 focus:ring-emerald-400 dark:bg-white/10 dark:ring-white/10';
const submitDark = 'w-full justify-center py-2.5';

/** Only same-site paths are accepted after sign-in, which blocks redirects to other domains. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null);

export function Login() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const login = useMutation({
    mutationFn: async () => (await api.post('/auth/login', { email, password })).data,
    onSuccess: (d) => {
      localStorage.setItem(TOKEN_KEY, d.token);
      nav(safeNext(params.get('next')) ?? HOME[d.user.role as Role], { replace: true });
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate();
  };

  return (
    <AuthShell title="Welcome back" subtitle="Student Academic Accountability & Transparency">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={onDark} />
        </Field>
        <Field label="Password">
          <Input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={onDark} />
        </Field>
        {login.isError && <p role="alert" className="text-sm text-rose-300">{errorMessage(login.error, 'Login failed')}</p>}
        <Button type="submit" disabled={login.isPending} className={submitDark}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <div className="mt-5 flex justify-between text-sm text-indigo-200">
        <Link to="/register" className="hover:text-white">Create student account</Link>
        <Link to="/forgot-password" className="hover:text-white">Forgot password?</Link>
      </div>
    </AuthShell>
  );
}

export function Register() {
  const nav = useNavigate();
  const depts = useQuery({ queryKey: ['departments'], queryFn: async () => (await api.get('/departments')).data });
  const [form, setForm] = useState({ fullName: '', email: '', password: '', matricNo: '', level: '100', departmentId: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const reg = useMutation({
    mutationFn: async () =>
      (
        await api.post('/auth/register', {
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          matricNo: form.matricNo,
          level: Number(form.level),
          departmentId: Number(form.departmentId),
        })
      ).data,
    onSuccess: (d) => {
      localStorage.setItem(TOKEN_KEY, d.token);
      toast.success('Account created');
      nav('/dashboard', { replace: true });
    },
    onError: (e) => toast.error(errorMessage(e, 'Registration failed')),
  });

  return (
    <AuthShell title="Create your account" subtitle="Students only. Staff accounts are issued by the department.">
      <form onSubmit={(e) => { e.preventDefault(); reg.mutate(); }} className="space-y-4">
        <Field label="Full name"><Input required minLength={2} value={form.fullName} onChange={set('fullName')} className={onDark} /></Field>
        <Field label="Email"><Input required type="email" value={form.email} onChange={set('email')} className={onDark} /></Field>
        <Field label="Matric number"><Input required value={form.matricNo} onChange={set('matricNo')} placeholder="UG22CSC1043" className={onDark} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Level">
            <Select value={form.level} onChange={set('level')} className={onDark}>
              {[100, 200, 300, 400, 500, 600, 700].map((l) => <option key={l} value={l} className="text-slate-900">{l}</option>)}
            </Select>
          </Field>
          <Field label="Department">
            <Select required value={form.departmentId} onChange={set('departmentId')} className={onDark}>
              <option value="" className="text-slate-900">Select…</option>
              {(depts.data ?? []).map((d: any) => <option key={d.id} value={d.id} className="text-slate-900">{d.name}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Password (min 8 characters)"><Input required type="password" minLength={8} value={form.password} onChange={set('password')} className={onDark} /></Field>
        <Button type="submit" disabled={reg.isPending} className={submitDark}>{reg.isPending ? 'Creating…' : 'Create account'}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-indigo-200"><Link to="/login" className="hover:text-white">Already registered? Sign in</Link></p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const send = useMutation({
    mutationFn: async () => (await api.post('/auth/forgot-password', { email })).data,
    onSuccess: () => setSent(true),
    onError: (e) => toast.error(errorMessage(e, 'Could not send reset link')),
  });
  return (
    <AuthShell title="Reset password" subtitle="We will email you a link valid for 30 minutes.">
      {sent ? (
        <p className="rounded-xl bg-emerald-500/15 p-4 text-sm text-emerald-200">If that email exists, a reset link is on its way. Check your inbox.</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send.mutate(); }} className="space-y-4">
          <Field label="Email"><Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={onDark} /></Field>
          <Button type="submit" disabled={send.isPending} className={submitDark}>{send.isPending ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
      <p className="mt-5 text-center text-sm text-indigo-200"><Link to="/login" className="hover:text-white">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const token = params.get('token') ?? '';
  const reset = useMutation({
    mutationFn: async () => (await api.post('/auth/reset-password', { token, password })).data,
    onSuccess: () => {
      toast.success('Password updated. Please sign in.');
      nav('/login', { replace: true });
    },
    onError: (e) => toast.error(errorMessage(e, 'Reset failed')),
  });
  const mismatch = confirm.length > 0 && confirm !== password;
  return (
    <AuthShell title="Choose a new password" subtitle="Use at least 8 characters.">
      {!token ? (
        <ErrorState message="This reset link is missing its token. Request a new one." />
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (!mismatch) reset.mutate(); }} className="space-y-4">
          <Field label="New password"><Input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className={onDark} /></Field>
          <Field label="Confirm password"><Input required type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={onDark} /></Field>
          {mismatch && <p className="text-sm text-rose-300">Passwords do not match.</p>}
          <Button type="submit" disabled={reset.isPending || mismatch} className={submitDark}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}
