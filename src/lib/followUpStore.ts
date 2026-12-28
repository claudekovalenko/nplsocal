import { followUp } from '@/content/push';
import { NPL_API, hasApi } from './nplApi';

/** Someone a team met who wants a follow-up. The phone number is the point. */
export interface FollowUpPerson {
  name: string;
  phone: string;
}

export const emptyPerson = (): FollowUpPerson => ({ name: '', phone: '' });

/** When the follow-up was taken, in Pacific time, e.g. "Dec 31, 2026, 2:14 PM PT". */
export const signedUpAt = (now: Date) =>
  `${now.toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} PT`;

/** The follow-ups written out as one email to the follow-up team, plain enough to read on a phone. */
export function followUpMessage(people: FollowUpPerson[], foundBy: string, now = new Date()) {
  const subject =
    people.length === 1 ? `Push follow-up: ${people[0].name.trim() || 'Someone'}` : `Push follow-ups: ${people.length} people`;
  const lines = people.flatMap((p) => [`Name: ${p.name.trim() || '(not given)'}`, `Phone: ${p.phone.trim()}`, '']);
  if (foundBy.trim()) lines.push(`Found by: ${foundBy.trim()}`);
  lines.push(`Signed up: ${signedUpAt(now)}`);
  const body = lines.join('\n');
  return {
    body,
    mailto: `mailto:${followUp.sendTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

/**
 * Follow-ups also go to the tracker's database, so the tracker can count them.
 * The server keeps the name and number for the follow-up team and never sends
 * them back. Without signal (or before the server knows follow-ups) they wait
 * on the phone and go out the next time the page opens.
 */
export interface SavedFollowUp {
  id: string;
  event_id: string;
  day: string;
  name: string;
  phone: string;
  found_by: string;
  team: string;
}

const PENDING = 'npl:pending-followups';
const readPending = (): SavedFollowUp[] => {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? '[]');
  } catch {
    return [];
  }
};
const writePending = (rows: SavedFollowUp[]) => {
  try {
    if (rows.length) localStorage.setItem(PENDING, JSON.stringify(rows));
    else localStorage.removeItem(PENDING);
  } catch {}
};
export const pendingFollowUps = () => readPending().length;

/** true: saved (or refused as invalid, so not worth retrying); false: try again later. */
async function send(row: SavedFollowUp): Promise<boolean> {
  try {
    const res = await fetch(`${NPL_API}/followups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row),
    });
    return res.ok || res.status === 400 || res.status === 413;
  } catch {
    return false;
  }
}

let flushing: Promise<void> | null = null;
export function flushFollowUps(): Promise<void> {
  if (!hasApi) return Promise.resolve();
  flushing ??= (async () => {
    const done = new Set<string>();
    for (const r of readPending()) if (await send(r)) done.add(r.id);
    // Re-read, so anything queued while this ran stays queued.
    writePending(readPending().filter((r) => !done.has(r.id)));
  })().finally(() => (flushing = null));
  return flushing;
}

export async function saveFollowUp(row: SavedFollowUp): Promise<{ queued: boolean }> {
  if (hasApi && (await send(row))) {
    flushFollowUps();
    return { queued: false };
  }
  writePending([...readPending().filter((r) => r.id !== row.id), row]);
  return { queued: true };
}
