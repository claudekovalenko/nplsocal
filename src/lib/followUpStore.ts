import { followUp } from '@/content/push';
import { dayLabel } from './format';
import { NPL_API, hasApi } from './nplApi';

/** One person a team met who wants a follow-up. The phone number is the point. */
export interface FollowUp {
  name: string;
  phone: string;
  wants: string[];
  notes: string;
}

/**
 * What a team sends from one stretch in the field: where they were, how many
 * red / yellow / green lights they found (optional), and the people to call back.
 */
export interface FieldLog {
  day: string;
  region: string;
  area: string;
  foundBy: string;
  red: number;
  yellow: number;
  green: number;
  people: FollowUp[];
}

export const emptyPerson = (): FollowUp => ({ name: '', phone: '', wants: [], notes: '' });

export const emptyLog = (day: string): FieldLog => ({
  day,
  region: '',
  area: '',
  foundBy: '',
  red: 0,
  yellow: 0,
  green: 0,
  people: [emptyPerson()],
});

/** A person card counts once anything is typed into it; untouched cards are dropped. */
export const isBlank = (p: FollowUp) => !p.name.trim() && !p.phone.trim() && !p.notes.trim() && !p.wants.length;

/**
 * The follow-up written out as an email. There is no database: the person in
 * the field sends this from their own email app, so it has to read well as
 * plain text on a phone.
 */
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

export function followUpMessage(log: FieldLog, now = new Date()) {
  const people = log.people.filter((p) => !isBlank(p));
  const where = [log.region, log.area].filter(Boolean).join(' — ');
  const subject = people.length
    ? `Push follow-up: ${people.length} ${people.length === 1 ? 'person' : 'people'} · ${log.region}`
    : `Push lights · ${log.region}`;

  const lines: string[] = [
    `Region: ${where}`,
    `Day: ${dayLabel(log.day)}`,
    `Signed up: ${signedUpAt(now)}`,
  ];
  if (log.foundBy.trim()) lines.push(`Found by: ${log.foundBy.trim()}`);
  if (log.red + log.yellow + log.green > 0) {
    lines.push(`Lights: ${log.red} red · ${log.yellow} yellow · ${log.green} green`);
  }
  people.forEach((p, i) => {
    lines.push('', `${i + 1}. ${p.phone.trim()}${p.name.trim() ? ` (${p.name.trim()})` : ''}`);
    if (p.wants.length) lines.push(`   Wants: ${p.wants.join(', ')}`);
    if (p.notes.trim()) lines.push(`   ${p.notes.trim()}`);
  });
  const body = lines.join('\n');

  return {
    subject,
    body,
    mailto: `mailto:${followUp.sendTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

/** One person from the quick follow-up on the Push page: just who and how to reach them. */
export interface QuickFollowUp {
  name: string;
  phone: string;
  note: string;
  foundBy: string;
}

export function quickFollowUpMessage(f: QuickFollowUp, now = new Date()) {
  const who = f.name.trim() || 'Someone';
  const subject = `Push follow-up: ${who}`;
  const lines = [`Name: ${f.name.trim() || '(not given)'}`, `Phone: ${f.phone.trim()}`];
  if (f.note.trim()) lines.push(`Note: ${f.note.trim()}`);
  if (f.foundBy.trim()) lines.push(`Found by: ${f.foundBy.trim()}`);
  lines.push(`Signed up: ${signedUpAt(now)}`);
  const body = lines.join('\n');
  return {
    subject,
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
