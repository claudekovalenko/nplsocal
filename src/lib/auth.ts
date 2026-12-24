import { isShared, supabase } from './supabaseClient';

/**
 * Who can see what.
 *
 *  - 'admin'  — everything: rosters, the tracker, push reports.
 *  - 'leads'  — the leads only: who registered, and who asked to hear more.
 *
 * Roles live in the `npl_members` table, keyed by email, and the database
 * enforces them in row-level security. The checks in this file exist so the
 * screen matches what the database will allow — they are not the security
 * boundary. Someone who edits their own browser gets a page with buttons on it
 * and nothing behind them.
 */
export type Role = 'admin' | 'leads';

export interface Session {
  email: string;
  /** null when the signed-in address is not on the members list. */
  role: Role | null;
}

/**
 * Sign-in only exists once a shared database is configured. Without one the app
 * keeps everything on the device, where there is nobody else's data to protect,
 * so every screen is open.
 */
export const authEnabled = isShared;

export async function currentSession(): Promise<Session | null> {
  if (!authEnabled) return null;
  const { data } = await supabase().auth.getUser();
  const email = data.user?.email;
  if (!email) return null;
  // The role comes from the database rather than the token, so revoking access
  // takes effect on the next page load instead of when a session expires.
  const { data: role, error } = await supabase().rpc('npl_role');
  if (error) return { email, role: null };
  return { email, role: (role as Role | null) ?? null };
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase().auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) {
    // A wrong password and an address with no account both say "Invalid login
    // credentials", and neither is worth spelling out to the person typing.
    if (/invalid login/i.test(error.message)) {
      throw new Error('That email and password do not match an account.');
    }
    // Anything else is a fault on our side, not theirs. Carry the status and
    // code through: "Database error querying schema" with no HTTP status told
    // us almost nothing, and the difference between a 400, a 422 and a 500 is
    // the difference between a disabled provider, a bad request and a broken
    // backend. Whoever reports this next should not have to guess.
    const { status, code } = error as { status?: number; code?: string };
    const detail = [status && `HTTP ${status}`, code && `code ${code}`].filter(Boolean).join(', ');
    throw new Error(detail ? `${error.message} (${detail})` : error.message);
  }
}

/**
 * Whether Google is switched on in the Supabase dashboard. Asked at run time so
 * the button appears by itself once it is, and nobody is offered a dead end
 * before then.
 */
export async function googleEnabled(): Promise<boolean> {
  if (!authEnabled) return false;
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string },
    });
    return res.ok && (await res.json())?.external?.google === true;
  } catch {
    return false;
  }
}

/**
 * Leaves for Google and comes back to the same page. Access is still decided
 * by `npl_members`: a Google account whose email is not on it sees nothing.
 */
export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname,
      // People often have a personal and a church account on one phone.
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

/**
 * Why a trip to Google failed, if it did. Read once as the app loads, because
 * the details arrive in the address and do not stay there.
 */
export const returnError: string | null = (() => {
  if (typeof window === 'undefined') return null;
  const read = (s: string) => new URLSearchParams(s.slice(1)).get('error_description');
  return read(window.location.hash) ?? read(window.location.search);
})();

export interface Member {
  email: string;
  role: Role;
  name: string;
}

/** Everyone who can sign in to something. */
export async function listMembers(): Promise<Member[]> {
  const { data, error } = await supabase().from('npl_members').select('email, role, name').order('role').order('email');
  if (error) throw error;
  return data as Member[];
}

export async function signOut(): Promise<void> {
  if (!authEnabled) return;
  await supabase().auth.signOut();
}

/** Fires on sign-in, sign-out and token refresh. Returns an unsubscribe. */
export function onAuthChange(cb: () => void): () => void {
  if (!authEnabled) return () => {};
  const { data } = supabase().auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  leads: 'Leads',
};
