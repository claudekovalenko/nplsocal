import { isShared, supabase } from './supabaseClient';
import { uid } from './pushStore';

/**
 * Prayer hours: people commit to pray for one hour during the push.
 * Table: npl_prayer_slots (supabase/2026-12-04_prayer_slots.sql).
 *
 * The page only ever reads counts. A commitment keeps its id and a private
 * token on this phone, which is all it takes to cancel it again. With no
 * database configured (local builds and the test runs) commitments stay on
 * the device.
 */
export interface PrayerHour {
  id: string;
  token: string;
  eventId: string;
  /** YYYY-MM-DD, Pacific. */
  day: string;
  /** 0–23, Pacific. */
  hour: number;
  name: string;
  /** Sent by email because the database had no prayer table yet. */
  via?: 'email';
}

/** Same as the CHECK constraint in the schema. */
export const PRAYER_NAME_MAX = 60;

const MINE = 'npl:prayer-hours';
const slotKey = (day: string, hour: number) => `${day}#${hour}`;

export function myHours(eventId: string): PrayerHour[] {
  try {
    const all: PrayerHour[] = JSON.parse(localStorage.getItem(MINE) ?? '[]');
    return all.filter((h) => h.eventId === eventId);
  } catch {
    return [];
  }
}
function saveMine(list: PrayerHour[]) {
  try {
    localStorage.setItem(MINE, JSON.stringify(list));
  } catch {}
}
const allMine = (): PrayerHour[] => {
  try {
    return JSON.parse(localStorage.getItem(MINE) ?? '[]');
  } catch {
    return [];
  }
};

/** How many people hold each hour, keyed "YYYY-MM-DD#H". */
export async function fetchPrayerCounts(eventId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (!isShared) {
    for (const h of myHours(eventId)) out[slotKey(h.day, h.hour)] = (out[slotKey(h.day, h.hour)] ?? 0) + 1;
    return out;
  }
  const { data, error } = await supabase().rpc('npl_prayer_counts', { p_event_id: eventId });
  if (error) throw error;
  for (const r of (data ?? []) as { day: string; hour: number; people: number }[]) out[slotKey(r.day, r.hour)] = Number(r.people);
  return out;
}

export const countFor = (counts: Record<string, number>, day: string, hour: number) => counts[slotKey(day, hour)] ?? 0;

const token = () => uid() + uid() + uid();

export async function commitHour(
  eventId: string,
  day: string,
  hour: number,
  name: string,
  via?: 'email',
): Promise<PrayerHour> {
  const h: PrayerHour = { id: uid(), token: token(), eventId, day, hour, name: name.trim().slice(0, PRAYER_NAME_MAX), via };
  if (isShared && !via) {
    const { error } = await supabase()
      .from('npl_prayer_slots')
      .insert({ id: h.id, token: h.token, event_id: eventId, day, hour, name: h.name });
    if (error) throw error;
  }
  saveMine([...allMine(), h]);
  return h;
}

export async function cancelHour(h: PrayerHour): Promise<void> {
  if (isShared && !h.via) {
    const { error } = await supabase().rpc('npl_prayer_cancel', { p_id: h.id, p_token: h.token });
    if (error) throw error;
  }
  saveMine(allMine().filter((x) => x.id !== h.id));
}

/**
 * Until the database has the prayer table, a commitment goes out as an email
 * the person sends from their own phone. Same for taking one back.
 */
export function hourEmail(to: string, h: PrayerHour, label: string, cancel = false) {
  const subject = `${cancel ? 'Cancel prayer hour' : 'Prayer hour'}: ${label}, ${hourRange(h.hour)} · ${h.name}`;
  const body = cancel
    ? `Please take me off this prayer hour.\n\nName: ${h.name}\nDay: ${label}\nHour: ${hourRange(h.hour)} (Pacific)`
    : `I'm committing to pray for this hour of the push.\n\nName: ${h.name}\nDay: ${label}\nHour: ${hourRange(h.hour)} (Pacific)`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** "3pm", "12am". */
export function hourLabel(hour: number) {
  const h = hour % 12 || 12;
  return `${h}${hour < 12 ? 'am' : 'pm'}`;
}
export const hourRange = (hour: number) => `${hourLabel(hour)} – ${hourLabel((hour + 1) % 24)}`;

/** The push runs in winter, so Pacific is UTC−8 the whole time. */
const startUtc = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00-08:00`);
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** A one-hour calendar entry with a reminder 15 minutes before. */
export function hourIcs(h: PrayerHour, title: string, details: string) {
  const s = startUtc(h.day, h.hour);
  const e = new Date(s.getTime() + 3600_000);
  const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//No Place Left SoCal//Prayer hour//EN',
    'BEGIN:VEVENT',
    `UID:${h.id}@nplsocal-prayer`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(s)}`,
    `DTEND:${stamp(e)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(details)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT15M',
    `DESCRIPTION:${esc(title)} in 15 minutes`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
}

export function hourGoogleUrl(h: PrayerHour, title: string, details: string) {
  const s = startUtc(h.day, h.hour);
  const e = new Date(s.getTime() + 3600_000);
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${stamp(s)}/${stamp(e)}`, details, ctz: 'America/Los_Angeles' });
  return `https://calendar.google.com/calendar/render?${q}`;
}
