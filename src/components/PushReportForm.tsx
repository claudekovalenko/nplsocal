import { useState, type FormEvent } from 'react';
import { CheckCircle2, CloudOff, Minus, Plus } from 'lucide-react';
import { dayLabel, isoDay } from '@/lib/format';
import { emptyReport, submitReport, type PushReport } from '@/lib/pushStore';
import { LIMITS } from '@/lib/limits';
import { teams, teamLabel } from '@/content/push';

const COUNTS: { key: keyof PushReport; label: string; hint: string }[] = [
  { key: 'conversations', label: 'Conversations', hint: 'Spiritual conversations started' },
  { key: 'gospelShared', label: 'Gospel shared', hint: 'Heard the whole gospel' },
  { key: 'responded', label: 'Responded', hint: 'Repented and believed' },
  { key: 'baptized', label: 'Baptized', hint: '' },
  { key: 'groupsStarted', label: 'Groups started', hint: '' },
];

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
 * End-of-day report from a team in the field. Short on purpose: five numbers
 * and two optional boxes, so it can be filled in standing on a sidewalk.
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
  const [otherDay, setOtherDay] = useState(form.day !== today);

  const set = <K extends keyof PushReport>(k: K, v: PushReport[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setNum = (k: keyof PushReport, n: number) => set(k, Math.min(LIMITS.count, Math.max(0, Math.round(n) || 0)) as never);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    try {
      localStorage.setItem(WHO, JSON.stringify({ reporter: form.reporter.trim(), area: form.area.trim() }));
    } catch {}
    const { queued } = await submitReport({ ...form, eventId: eventFor ? eventFor(form.day) : form.eventId });
    setState(queued ? 'queued' : 'sent');
    if (!queued) onSent?.();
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
            : 'No signal right now. It will send by itself the next time you report.'}
        </p>
        <button
          className="btn-secondary mt-6"
          onClick={() => {
            setForm({ ...emptyReport(eventId, form.day), ...remembered() });
            setState('idle');
          }}
        >
          Report another day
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
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {COUNTS.map((c) => {
            const v = form[c.key] as number;
            return (
              <div key={String(c.key)} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
                <label htmlFor={`count-${String(c.key)}`} className="min-w-0 flex-1">
                  <span className="block text-sm">{c.label}</span>
                  {c.hint && <span className="block text-[11px] leading-tight text-faint">{c.hint}</span>}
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
                  id={`count-${String(c.key)}`}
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

      <details className="group" open={!!(form.story || form.prayer)}>
        <summary className="cursor-pointer list-none text-sm text-muted hover:text-fg">
          <span className="underline underline-offset-2">Add a story or prayer request</span> (optional)
        </summary>
        <div className="mt-4 space-y-5">
          <label className="block">
            <span className="eyebrow">A story worth telling</span>
            <textarea
              rows={3}
              className="field mt-2"
              maxLength={LIMITS.story}
              value={form.story}
              onChange={(e) => set('story', e.target.value)}
              placeholder="Who did you meet? What happened?"
            />
          </label>
          <label className="block">
            <span className="eyebrow">Anything to pray for</span>
            <textarea rows={2} className="field mt-2" maxLength={LIMITS.prayer} value={form.prayer} onChange={(e) => set('prayer', e.target.value)} />
          </label>
        </div>
      </details>

      <button type="submit" className="btn-primary min-w-40" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Send report'}
      </button>
    </form>
  );
}
