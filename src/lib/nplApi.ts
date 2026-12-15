/**
 * The tracker's own small database: Cloudflare D1 behind a few endpoints on
 * the Kovalenko Creatives site (functions/api/npl in that repo). Reports,
 * places and prayer hours go here, not Supabase. Reads return totals, places
 * and counts only; names and stories are stored but never sent back.
 *
 * VITE_NPL_API overrides the address (or "off" to keep everything on the
 * device, as local builds without network do).
 */
const configured = import.meta.env.VITE_NPL_API as string | undefined;
export const NPL_API = (configured ?? 'https://kovalenko-creatives.pages.dev/api/npl').replace(/\/$/, '');
export const hasApi = configured !== 'off';

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${NPL_API}/${path}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`NPL API ${res.status}`);
  return res.json() as Promise<T>;
}

/** POST as JSON. Throws on network failure; returns false when the server refused the row. */
export async function apiPost(path: string, body: object): Promise<boolean> {
  const res = await fetch(`${NPL_API}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status >= 500) throw new Error(`NPL API ${res.status}`);
  return res.ok;
}
