import { useEffect, useState } from 'react';
import { Lock, LogOut } from 'lucide-react';
import { googleEnabled, returnError, roleLabel, signInWithGoogle } from '@/lib/auth';
import type { Auth } from '@/hooks/useAuth';

/**
 * The gate in front of anything holding other people's details. Google, or email
 * and password — no emailed link, because organizers open these pages on a phone
 * mid-event and a round trip through an inbox is where that falls down.
 */
export function SignIn({ auth, what }: { auth: Auth; what: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(returnError);
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    let live = true;
    googleEnabled().then((on) => live && setGoogle(on));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="card mt-8 max-w-md p-6">
      <h2 className="flex items-center gap-2 text-base">
        <Lock className="h-4 w-4 text-muted" /> Sign in
      </h2>
      <p className="mt-1.5 text-sm text-muted">{what}</p>
      {google && (
        <>
          <button
            type="button"
            className="btn-secondary mt-5 w-full"
            onClick={() => signInWithGoogle().catch((err) => setError((err as Error).message))}
          >
            <GoogleMark /> Continue with Google
          </button>
          <p className="mt-5 text-sm text-muted">Or use your email and password.</p>
        </>
      )}
      <form
        className="mt-5 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await auth.signIn(email, password);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span className="text-muted">Password</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </label>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button className="btn-primary mt-1" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.3 38 47 31.9 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Who you are and the way out, once signed in. */
export function SignedInBar({ auth, className = 'mt-8' }: { auth: Auth; className?: string }) {
  if (!auth.enabled || !auth.email) return null;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-y border-line py-3 text-xs text-faint ${className}`}
    >
      <span>
        {auth.email}
        {auth.role && <span className="ml-2 text-muted">{roleLabel[auth.role]}</span>}
      </span>
      <button onClick={auth.signOut} className="inline-flex items-center gap-1.5 transition hover:text-fg">
        <LogOut className="h-3.5 w-3.5" /> Sign out
      </button>
    </div>
  );
}

/** Signed in, but this screen is above their level. */
export function NoAccess({ auth, what }: { auth: Auth; what: string }) {
  return (
    <div className="card mt-8 max-w-md p-6">
      <h2 className="flex items-center gap-2 text-base">
        <Lock className="h-4 w-4 text-muted" /> Not your screen
      </h2>
      <p className="mt-1.5 text-sm text-muted">
        {auth.unlisted
          ? `${auth.email} is signed in but is not on the members list yet. Ask an admin to add it.`
          : `${what} is admin only. You are signed in as ${auth.email}.`}
      </p>
      <button onClick={auth.signOut} className="btn-secondary mt-5">
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );
}
