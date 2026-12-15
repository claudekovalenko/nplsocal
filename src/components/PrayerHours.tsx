import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, Check, X } from 'lucide-react';
import { followUp, push, PUSH_EVENT_ID } from '@/content/push';
import { dayLabel, todayPacific } from '@/lib/format';
import {
  cancelHour,
  commitHour,
  countFor,
  fetchPrayerCounts,
  hourGoogleUrl,
  hourIcs,
  hourEmail,
  hourRange,
  myHours,
  PRAYER_NAME_MAX,
  type PrayerHour,
} from '@/lib/prayerStore';

const NAME_KEY = 'npl:prayer-name';
const days = push.schedule.map((d) => d.date);
const calTitle = `Pray for the ${push.name}`;
const calDetails = ['Your hour of prayer for the push.', '', ...push.prayer.guide.map((g) => `• ${g}`)].join('\n');

/**
 * Prayer hours: pick a push day, tap an open hour, add a first name, commit.
 * Everyone sees how many people hold each hour (never who). Your own hours
 * stay on this phone with a way to add them to your calendar or cancel.
 */
export default function PrayerHours() {
  const today = todayPacific();
  const [day, setDay] = useState(days.includes(today) ? today : days[0]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<PrayerHour[]>(() => myHours(PUSH_EVENT_ID));
  const [picked, setPicked] = useState<number | null>(null);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState<PrayerHour | null>(null);
  /**
   * False until the database has the prayer table (supabase/RUN-ME-prayer-hours-and-places.sql).
   * Until then sign-ups still work: they go out by email instead.
   */
  const [open, setOpen] = useState(true);
  const byEmail = !open;

  const refresh = useCallback(async () => {
    try {
      setCounts(await fetchPrayerCounts(PUSH_EVENT_ID));
      setOpen(true);
    } catch (e) {
      // The database answered but has no prayer table yet: sign-ups wait.
      // No signal: keep what we have.
      if (navigator.onLine && (e as { code?: string })?.code) setOpen(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const t = window.setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000);
    return () => window.clearInterval(t);
  }, [refresh]);

  const held = useMemo(() => new Set(mine.map((h) => `${h.day}#${h.hour}`)), [mine]);
  const covered = (d: string) => push.prayer.hours.filter((h) => countFor(counts, d, h) > 0).length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (picked === null || !name.trim()) return;
    setBusy(true);
    setProblem(null);
    try {
      const h = await commitHour(PUSH_EVENT_ID, day, picked, name, byEmail ? 'email' : undefined);
      // No database yet: hand the sign-up to the phone's email app, written out.
      if (h.via) window.location.href = hourEmail(followUp.sendTo, h, dayLabel(h.day));
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {}
      setMine(myHours(PUSH_EVENT_ID));
      setJustAdded(h);
      setPicked(null);
      await refresh();
    } catch {
      setProblem('That did not go through. Check your signal and try again.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (h: PrayerHour) => {
    if (!confirm(`Cancel your hour on ${dayLabel(h.day)}, ${hourRange(h.hour)}?`)) return;
    try {
      await cancelHour(h);
      if (h.via) window.location.href = hourEmail(followUp.sendTo, h, dayLabel(h.day), true);
      setMine(myHours(PUSH_EVENT_ID));
      if (justAdded?.id === h.id) setJustAdded(null);
      await refresh();
    } catch {
      alert('That did not go through. Check your signal and try again.');
    }
  };

  const icsHref = (h: PrayerHour) => `data:text/calendar;charset=utf-8,${encodeURIComponent(hourIcs(h, calTitle, calDetails))}`;

  return (
    <div className="space-y-6">
      {mine.length > 0 && (
        <div className="card p-5">
          <div className="eyebrow">Your prayer hours</div>
          <ul className="mt-3 divide-y divide-line">
            {[...mine]
              .sort((a, b) => (a.day + String(a.hour).padStart(2, '0')).localeCompare(b.day + String(b.hour).padStart(2, '0')))
              .map((h) => (
                <li key={h.id} data-mine className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    {dayLabel(h.day)} · <span className="tabular-nums">{hourRange(h.hour)}</span>
                    {justAdded?.id === h.id && (
                      <span className="ml-2 text-sm text-accent">
                        {h.via ? 'Now press send in your email to confirm it.' : 'Committed. Thank you!'}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap gap-2">
                    <a href={icsHref(h)} download={`prayer-hour-${h.day}-${h.hour}.ics`} className="btn-ghost h-9 px-3">
                      <CalendarPlus className="h-4 w-4" /> Calendar
                    </a>
                    <a href={hourGoogleUrl(h, calTitle, calDetails)} target="_blank" rel="noreferrer" className="btn-ghost h-9 px-3">
                      Google
                    </a>
                    <button type="button" onClick={() => cancel(h)} className="btn-ghost h-9 px-3 text-muted">
                      <X className="h-4 w-4" /> Cancel
                    </button>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}

      <div className="card p-5 md:p-6">
        <div role="tablist" aria-label="Push day" className="flex flex-wrap gap-2">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === day}
              onClick={() => {
                setDay(d);
                setPicked(null);
              }}
              className={d === day ? 'pill-active' : 'pill'}
            >
              {dayLabel(d)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          {covered(day)} of {push.prayer.hours.length} hours covered on {dayLabel(day)}. Times are Pacific.
        </p>

        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {push.prayer.hours.map((h) => {
            const n = countFor(counts, day, h);
            const isMine = held.has(`${day}#${h}`);
            const isPicked = picked === h;
            const full = n >= push.prayer.goal;
            return (
              <li key={h}>
                <button
                  type="button"
                  data-hour={h}
                  aria-pressed={isPicked}
                  disabled={isMine}
                  onClick={() => {
                    setPicked(isPicked ? null : h);
                    setProblem(null);
                  }}
                  className={`flex w-full flex-col items-start rounded-lg border px-3 py-2 text-left transition active:scale-[0.97] ${
                    isPicked
                      ? 'border-fg bg-fg text-bg'
                      : isMine
                        ? 'border-accent/60 bg-accent/10'
                        : n === 0
                          ? 'border-line hover:border-line-strong'
                          : 'border-line bg-fg/5 hover:border-line-strong'
                  }`}
                >
                  <span className="text-sm font-medium tabular-nums">{hourRange(h)}</span>
                  <span className={`text-xs ${isPicked ? 'opacity-80' : isMine ? 'text-accent' : full ? 'text-muted' : 'text-faint'}`}>
                    {isMine ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3" /> You{n > 1 ? ` + ${n - 1}` : ''}
                      </span>
                    ) : n === 0 ? (
                      'Open'
                    ) : (
                      `${n} praying`
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {picked !== null && (
          <form onSubmit={submit} className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="block flex-1">
              <span className="eyebrow">
                {dayLabel(day)}, {hourRange(picked)} · your first name
              </span>
              <input
                className="field mt-2"
                value={name}
                required
                maxLength={PRAYER_NAME_MAX}
                autoComplete="given-name"
                onChange={(e) => setName(e.target.value)}
                placeholder="First name"
              />
            </label>
            <button type="submit" className="btn-primary min-w-40" disabled={busy || !name.trim()}>
              {busy ? 'Saving…' : 'Commit to this hour'}
            </button>
            {byEmail && (
              <p className="text-xs text-faint sm:basis-full">
                Opens your email to {followUp.sendTo} with your hour written out. Press send there to confirm.
              </p>
            )}
          </form>
        )}
        {problem && (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {problem}
          </p>
        )}
        <p className="mt-4 text-xs text-faint">
          {byEmail
            ? 'Only the organizers see names.'
            : 'Only the organizers see names. Everyone else sees how many people are praying each hour.'}
        </p>
      </div>

      <details className="group card p-5">
        <summary className="cursor-pointer list-none text-sm font-medium">What to pray during your hour</summary>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
          {push.prayer.guide.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
