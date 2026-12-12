import { useState, type FormEvent } from 'react';
import { Layout } from '../Layout.tsx';
import { Link, Navigate, useNavigate, useSearch } from '../router.tsx';
import { supabase, isConfigured } from '../supabase.ts';
import { useAuth } from '../auth.tsx';
import { Button, Notice, TextInput } from '../ui.tsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeNext(raw: string | null): string {
  // Only same-site paths are allowed, otherwise this would be an open redirect.
  return raw && /^\/[a-zA-Z0-9\-_/]*$/.test(raw) && !raw.startsWith('//') ? raw : '/dashboard';
}


function GoogleSignInButton({ redirectTo, onError }: { redirectTo: string; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    onError('');
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}${redirectTo}` },
      });
      if (err) throw err;
    } catch {
      setBusy(false);
      onError('Could not start Google sign-in. Please try again.');
    }
  };

  return (
    <Button type="button" variant="secondary" busy={busy} disabled={!isConfigured} onClick={signIn}>
      Continue with Google
    </Button>
  );
}

function ConfigWarning() {
  return isConfigured ? null : <Notice tone="warn">Supabase is not configured for this build (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing), so accounts cannot work yet.</Notice>;
}

export function Login() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const next = safeNext(useSearch().get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (user) return <Navigate to={next} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email)) return setError('Enter a valid email address.');
    if (!password) return setError('Enter your password.');
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) return setError(/confirm/i.test(err.message) ? 'Please confirm your email first (check your inbox).' : 'Email or password is incorrect.');
    navigate(next, { replace: true });
  };

  return (
    <Layout>
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Welcome back</h1>
        <ConfigWarning />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <GoogleSignInButton redirectTo={next} onError={setError} />
        <p className="auth-divider">or continue with email</p>
        <TextInput label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" busy={busy}>Log in</Button>
        <p className="auth-links"><Link to="/reset-password">Forgot password?</Link> · <Link to="/signup">Create account</Link></p>
      </form>
    </Layout>
  );
}

export function Signup() {
  const { user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (user) return <Navigate to="/dashboard" />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email)) return setError('Enter a valid email address.');
    if (password.length < 10) return setError('Use a password with at least 10 characters.');
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim().slice(0, 60) }, emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    setBusy(false);
    if (err) return setError(/registered|exists/i.test(err.message) ? 'That email already has an account. Try logging in.' : 'Could not create the account. Please try again.');
    if (!data.session) setSent(true); // email confirmation required
  };

  return (
    <Layout>
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Create your account</h1>
        <ConfigWarning />
        {sent ? <Notice tone="ok">Almost there! We sent a confirmation link to {email}. Open it, then log in.</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <GoogleSignInButton redirectTo="/dashboard" onError={setError} />
        <p className="auth-divider">or sign up with email</p>
        <TextInput label="Your name (optional)" autoComplete="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <TextInput label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextInput label="Password" type="password" autoComplete="new-password" hint="At least 10 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="fineprint">By continuing you agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy notice</Link>.</p>
        <Button type="submit" busy={busy}>Sign up</Button>
        <p className="auth-links">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </Layout>
  );
}

/** Handles both steps: asking for the email, and (after the email link) choosing a new password. */
export function ResetPassword() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const recovery = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash + window.location.search);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const request = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email)) return setError('Enter a valid email address.');
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    // Same message whether or not the account exists, so emails cannot be probed.
    setDone('If that email has an account, a reset link is on its way.');
  };
  const update = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError('Use a password with at least 10 characters.');
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError('Could not update the password. The link may have expired; request a new one.');
    navigate('/dashboard', { replace: true });
  };

  return (
    <Layout>
      {recovery && user ? (
        <form className="card auth-card" onSubmit={update} noValidate>
          <h1>Choose a new password</h1>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <TextInput label="New password" type="password" autoComplete="new-password" hint="At least 10 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" busy={busy}>Save password</Button>
        </form>
      ) : (
        <form className="card auth-card" onSubmit={request} noValidate>
          <h1>Reset your password</h1>
          {done ? <Notice tone="ok">{done}</Notice> : null}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <TextInput label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" busy={busy}>Send reset link</Button>
          <p className="auth-links"><Link to="/login">Back to log in</Link></p>
        </form>
      )}
    </Layout>
  );
}
