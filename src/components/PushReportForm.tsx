import { useState, type FormEvent } from 'react';
import { CheckCircle2, CloudOff, Mail, Minus, Plus, UserPlus } from 'lucide-react';
import { dayLabel, isoDay } from '@/lib/format';
import { emptyReport, submitReport, uid, type PushReport } from '@/lib/pushStore';
import { emptyPerson, followUpMessage, saveFollowUp, type FollowUpPerson } from '@/lib/followUpStore';
import { LIMITS } from '@/lib/limits';
import { followUp, teams, teamLabel } from '@/content/push';
import { EXTRAS, LIGHTS } from '@/lib/lights';

const COUNTERS = [...LIGHTS.map((l) => ({ key: l.key, label: l.plural, hint: l.hint, dot: l.dot })), ...EXTRAS.map((e) => ({ ...e, dot: '' }))];

/** Your name and area, kept on this phone so the next report is already filled in. */
const WHO = 'npl:reporter';
function remembered(): Partial<PushReport> {
  try {
    const w = JSON.parse(localStorage.getItem(WHO) ?? '{}');
    return { reporter: String(w.reporter ?? ''), area: String(w.area ?? '') };
  } catch {
    return {};
  }
}

/**
 * Everything a team turns in, in one form with one Send: the lights, how often
 * the gospel was shared, prayers, and anyone who wants a follow-up. Short on
 * purpose, so it can be filled in standing on a sidewalk.
 *
 * Follow-ups are saved to the tracker (which only ever shows how many) and also
 * open as an email, because that is how the follow-up team gets the numbers.
 */
export default function PushReportForm({
  eventId,
  eventFor,
  days,
  onSent,
}: {
  eventId: string;
  /** Picks the event from the chosen day (the tracker files push days under the push). */
  eventFor?: (day: string) => string;
  days: string[];
  /** Called after a report goes out, so live totals can refresh at once. */
  onSent?: () => void;
}) {
  // Pacific, not UTC: reports come in after 4pm, when UTC is already tomorrow.
  const today = isoDay(new Date().toISOString());
  const [form, setForm] = useState<PushReport>(() => ({
    ...emptyReport(eventId, days.includes(today) ? today : days[0]),
    ...remembered(),
  }));
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'queued'>('idle');
  const [people, setPeople] = useState<FollowUpPerson[]>([emptyPerson()]);
  const [mailto, setMailto] = useState('');
  const [error, setError] = useState('');
  const [otherDay, setOtherDay] = useState(form.day !== today);

  const set = <K extends keyof PushReport>(k: K, v: PushReport[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setNum = (k: keyof PushReport, n: number) => set(k, Math.min(LIMITS.count, Math.max(0, Math.round(n) || 0)) as never);

  const setPerson = (i: number, p: Partial<FollowUpPerson>) =>
    setPeople((all) => all.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = people.filter((p) => p.phone.trim());
    const counted = COUNTERS.some((c) => form[c.key] > 0);
    if (!counted && !found.length) {
      setError('Count something or add a follow-up before sending.');
      return;
    }
    setError('');
    setState('sending');
    try {
      localStorage.setItem(WHO, JSON.stringify({ reporter: form.reporter.trim(), area: form.area.trim() }));
    } catch {}
    const event = eventFor ? eventFor(form.day) : form.eventId;
    // The email opens before anything is awaited, while the tap still counts as one.
    const mail = found.length ? followUpMessage(found, form.reporter).mailto : '';
    setMailto(mail);
    if (mail) window.location.href = mail;
    const sent = await Promise.all([
      ...(counted ? [submitReport({ ...form, eventId: event })] : []),
      ...found.map((p) =>
        saveFollowUp({
          id: uid(),
          event_id: event,
          day: form.day,
          name: p.name.trim(),
          phone: p.phone.trim(),
          found_by: form.reporter.trim(),
          team: form.area,
        }),
      ),
    ]);
    const queued = sent.some((r) => r.queued);
    setState(queued ? 'queued' : 'sent');
    onSent?.();
  };

  if (state === 'sent' || state === 'queued') {
    return (
      <div className="card p-8 text-center">
        {state === 'sent' ? (
          <CheckCircle2 className="mx-auto h-8 w-8 text-accent" strokeWidth={1.5} />
        ) : (
          <CloudOff className="mx-auto h-8 w-8 text-muted" strokeWidth={1.5} />
        )}
        <h3 className="mt-4 text-2xl">{state === 'sent' ? 'Report received.' : 'Saved on your phone.'}</h3>
        <p className="mt-2 text-sm text-muted">
          {state === 'sent'
            ? 'It is counted in the live totals.'
            : 'It could not be sent right now. It will send by itself the next time you open this page.'}
        </p>
        {mailto && (
          <p className="mx-auto mt-4 max-w-md text-sm text-muted">
            Your email app opened with the follow-up written out to {followUp.sendTo}. Press send there too.{' '}
            <a href={mailto} className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-fg">
              <Mail className="h-3.5 w-3.5" /> Open it again
            </a>
          </p>
        )}
        <button
          className="btn-secondary mt-6"
          onClick={() => {
            setForm({ ...emptyReport(eventId, form.day), ...remembered() });
            setPeople([emptyPerson()]);
            setMailto('');
            setState('idle');
          }}
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-6 p-5 md:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="eyebrow">Your name</span>
          <input required className="field mt-2" value={form.reporter} onChange={(e) => set('reporter', e.target.value)} maxLength={LIMITS.reporter} autoComplete="given-name" />
        </label>
        {!teams.length && (
          <label className="block">
            <span className="eyebrow">Team or area</span>
            <input className="field mt-2" value={form.area} onChange={(e) => set('area', e.target.value)} maxLength={LIMITS.area} />
          </label>
        )}
      </div>

      {teams.length > 0 && (
        <fieldset>
          <legend className="eyebrow">Your team</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {teams.map((t, i) => {
              const label = teamLabel(t);
              const on = form.area === label;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set('area', on ? '' : label)}
                  className={`min-h-10 rounded-full border px-3.5 text-sm transition ${on ? 'border-fg bg-fg text-bg' : 'border-line-strong text-muted hover:text-fg'}`}
                >
                  <span className="tabular-nums opacity-60">{i + 1}</span> {t.lead}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="eyebrow">Today's numbers</legend>
        <div className="mt-2 grid gap-2">
          {COUNTERS.map((c) => {
            const v = form[c.key];
            return (
              <div key={c.key} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                <label htmlFor={`count-${c.key}`} className="flex min-w-0 flex-1 items-center gap-3">
                  {c.dot && <span className={`h-4 w-4 shrink-0 rounded-full ${c.dot}`} aria-hidden />}
                  <span>
                    <span className="block text-sm">{c.label}</span>
                    <span className="block text-[11px] leading-tight text-faint">{c.hint}</span>
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`One fewer: ${c.label}`}
                  onClick={() => setNum(c.key, v - 1)}
                  disabled={v <= 0}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-strong text-muted transition hover:text-fg disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  id={`count-${c.key}`}
                  type="number"
                  min={0}
                  max={LIMITS.count}
                  inputMode="numeric"
                  className="w-14 bg-transparent text-center text-xl tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  value={v}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setNum(c.key, Number(e.target.value))}
                />
                <button
                  type="button"
                  aria-label={`One more: ${c.label}`}
                  onClick={() => setNum(c.key, v + 1)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-fg text-bg transition hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="eyebrow">
          Anyone want a follow-up? <span className="normal-case tracking-normal text-faint">(optional)</span>
        </legend>
        <div className="mt-2 space-y-2">
          {people.map((p, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-2">
              <input
                className="field"
                aria-label="Their name"
                placeholder="Their name"
                autoComplete="off"
                maxLength={LIMITS.name}
                value={p.name}
                onChange={(e) => setPerson(i, { name: e.target.value })}
              />
              <input
                type="tel"
                inputMode="tel"
                className="field"
                aria-label="Their phone number"
                placeholder="Their phone number"
                autoComplete="off"
                pattern=".*[0-9]{3}.*"
                title="A phone number"
                required={!!p.name.trim()}
                maxLength={LIMITS.phone}
                value={p.phone}
                onChange={(e) => setPerson(i, { phone: e.target.value })}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-xs text-faint">Only people who said yes to a call or text. Never shown on the site.</p>
          {people.length < LIMITS.people && (
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-fg"
              onClick={() => setPeople((all) => [...all, emptyPerson()])}
            >
              <UserPlus className="h-4 w-4" /> Add another person
            </button>
          )}
        </div>
      </fieldset>

      <div className="text-sm text-muted">
        {otherDay ? (
          <label className="flex flex-wrap items-center gap-3">
            <span>For</span>
            <select className="field w-auto" value={form.day} onChange={(e) => set('day', e.target.value)}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>
            For today, {dayLabel(form.day)}.{' '}
            <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => setOtherDay(true)}>
              Different day
            </button>
          </p>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <button type="submit" className="btn-primary min-w-40" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send'}
      </button>
    </form>
  );
}
