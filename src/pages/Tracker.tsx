import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CloudOff, RefreshCw } from 'lucide-react';
import { push, PUSH_EVENT_ID, FIELD_EVENT_ID } from '@/content/push';
import { events } from '@/content';
import { addDays, dayLabel, eventDays, todayPacific, weekStart } from '@/lib/format';
import { flushPending, pendingCount, sumTotals, type DayTotals } from '@/lib/pushStore';
import { useLiveTotals, useAgo, type LiveStatus } from '@/hooks/useLiveTotals';
import { useOnline } from '@/hooks/useOnline';
import PushReportForm from '@/components/PushReportForm';
import QuickFollowUp from '@/components/QuickFollowUp';
import { LIGHTS } from '@/lib/lights';
import { flushFollowUps } from '@/lib/followUpStore';
import SpotForm from '@/components/SpotForm';
import { flushSpots, pendingSpots } from '@/lib/spotsStore';


type View = 'week' | 'push' | 'all';
type Tool = 'report' | 'follow-up' | 'spot';
interface Row extends DayTotals {
  label: string;
  highlight?: boolean;
}

const empty = (day: string): DayTotals => ({ day, conversations: 0, gospelShared: 0, responded: 0, baptized: 0, groupsStarted: 0, red: 0, yellow: 0, green: 0, followups: 0, reports: 0 });
const add = (a: DayTotals, b: DayTotals): DayTotals => ({
  day: a.day,
  conversations: a.conversations + b.conversations,
  gospelShared: a.gospelShared + b.gospelShared,
  responded: a.responded + b.responded,
  baptized: a.baptized + b.baptized,
  groupsStarted: a.groupsStarted + b.groupsStarted,
  red: a.red + b.red,
  yellow: a.yellow + b.yellow,
  green: a.green + b.green,
  followups: a.followups + b.followups,
  reports: a.reports + b.reports,
});
const shortDate = (day: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));

/** A number that briefly lights up when it goes up, so a live change is noticed. */
function LiveNumber({ value, className = '' }: { value: number; className?: string }) {
  const prev = useRef(value);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (value > prev.current) {
      setFlash(true);
      const t = window.setTimeout(() => setFlash(false), 1600);
      prev.current = value;
      return () => window.clearTimeout(t);
    }
    prev.current = value;
  }, [value]);
  return (
    <span className={`tabular-nums transition-colors duration-700 ${flash ? 'text-accent' : ''} ${className}`}>
      {value.toLocaleString('en-US')}
    </span>
  );
}

function StatusPill({ status, ago, onRefresh }: { status: LiveStatus; ago: string; onRefresh: () => void }) {
  const text =
    status === 'live'
      ? `Live · updated ${ago}`
      : status === 'offline'
        ? `No signal · last updated ${ago || 'never'}`
        : status === 'connecting'
          ? 'Connecting…'
          : 'Not connected to the shared database';
  return (
    <button
      type="button"
      onClick={onRefresh}
      title="Refresh now"
      className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition hover:border-line-strong hover:text-fg"
    >
      {status === 'live' ? (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
        </span>
      ) : status === 'offline' ? (
        <CloudOff className="h-3.5 w-3.5" />
      ) : (
        <RefreshCw className="h-3.5 w-3.5" />
      )}
      {text}
    </button>
  );
}

/** The rows for a view: one per day (this week, the push) or one per week (all time). */
function rowsFor(view: View, byDay: Map<string, DayTotals>, today: string, pushDays: string[]): Row[] {
  if (view === 'week') {
    const start = weekStart(today);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => ({
      ...(byDay.get(d) ?? empty(d)),
      label: dayLabel(d),
      highlight: d === today,
    }));
  }
  if (view === 'push') {
    return pushDays.map((d) => ({ ...(byDay.get(d) ?? empty(d)), label: dayLabel(d), highlight: d === today }));
  }
  const weeks = new Map<string, DayTotals>();
  for (const [d, r] of byDay) {
    const w = weekStart(d);
    weeks.set(w, add(weeks.get(w) ?? empty(w), r));
  }
  const thisWeek = weekStart(today);
  return [...weeks.keys()]
    .sort()
    .reverse()
    .map((w) => ({ ...weeks.get(w)!, label: `Week of ${shortDate(w)}`, highlight: w === thisWeek }));
}

/**
 * The tracker: a section of its own, open any day of the year. Teams turn in
 * what happened in the field, the follow-ups they found, and everyone sees the
 * numbers move live. Reports dated during the push count toward the push; any
 * other day counts toward the network's ongoing work.
 */
export default function Tracker() {
  const pushEvent = events.find((e) => e.id === PUSH_EVENT_ID);
  const pushDays = useMemo(() => (pushEvent ? eventDays(pushEvent.start, pushEvent.end) : push.schedule.map((d) => d.date)), [pushEvent]);
  const today = todayPacific();
  const duringPush = pushDays.includes(today);
  const { rows, updatedAt, status, refresh } = useLiveTotals([PUSH_EVENT_ID, FIELD_EVENT_ID]);
  const ago = useAgo(updatedAt);
  const online = useOnline();
  const [params, setParams] = useSearchParams();
  const tool: Tool = params.get('tool') === 'follow-up' ? 'follow-up' : params.get('tool') === 'spot' ? 'spot' : 'report';
  const view: View = duringPush ? 'push' : 'all';
  const [queued, setQueued] = useState(pendingCount() + pendingSpots());

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v === null) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  // Anything saved without signal goes out as soon as there is some.
  useEffect(() => {
    const send = () =>
      Promise.allSettled([flushPending(), flushSpots(), flushFollowUps()]).finally(() => setQueued(pendingCount() + pendingSpots()));
    send();
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, []);

  // Both events added together, one total per calendar day.
  const byDay = useMemo(() => {
    const m = new Map<string, DayTotals>();
    for (const r of rows) m.set(r.day, add(m.get(r.day) ?? empty(r.day), r));
    return m;
  }, [rows]);
  const list = rowsFor(view, byDay, today, pushDays);
  const all = sumTotals(list);

  // The days a report can be for: the push while it runs, otherwise the past week.
  const reportDays = duringPush ? pushDays : Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const eventFor = (day: string) => (pushDays.includes(day) ? PUSH_EVENT_ID : FIELD_EVENT_ID);

  const caption = view === 'push' ? `${push.name} ${push.year}` : 'Every report so far';

  return (
    <div className="container-x max-w-4xl py-8 md:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">#NoPlaceLeft · LA &amp; OC</div>
          <h1 className="mt-2 text-4xl md:text-5xl">Tracker</h1>
          <p className="mt-2 max-w-lg text-muted">Count your red, yellow and green lights and send. The totals update live for everyone.</p>
        </div>
        <StatusPill status={online ? status : 'offline'} ago={ago} onRefresh={refresh} />
      </div>

      {/* The numbers: the push while it runs, every report otherwise. */}
      <p className="mt-8 text-xs text-faint">{caption}</p>
      <dl className="mt-2 grid grid-cols-2 gap-px sm:grid-cols-4 overflow-hidden rounded-xl border border-line bg-line">
        {LIGHTS.map((l) => (
          <div key={l.key} className="bg-bg px-2 py-5 text-center">
            <dd className="flex items-center justify-center gap-2">
              <span className={`h-3 w-3 rounded-full ${l.dot}`} aria-hidden />
              <LiveNumber value={all[l.key]} className="text-3xl font-light tracking-tight md:text-4xl" />
            </dd>
            <dt className="eyebrow mt-1 !tracking-[0.12em]">{l.plural}</dt>
          </div>
        ))}
        <div className="bg-bg px-2 py-5 text-center">
          <dd>
            <LiveNumber value={all.followups} className="text-3xl font-light tracking-tight md:text-4xl" />
          </dd>
          <dt className="eyebrow mt-1 !tracking-[0.12em]">Follow-ups</dt>
        </div>
      </dl>
      <p className="mt-2 text-xs text-faint">
        {all.reports
          ? `From ${all.reports} team report${all.reports === 1 ? '' : 's'}.`
          : 'No reports yet. Numbers appear as teams send theirs.'}
      </p>

      {queued > 0 && (
        <p className="mt-6 flex items-center gap-2 rounded-xl border border-line bg-elev px-4 py-3 text-sm text-muted">
          <CloudOff className="h-4 w-4 shrink-0" />
          {queued} {queued > 1 ? 'entries' : 'entry'} saved on this phone, waiting to send. They go by themselves.
        </p>
      )}

      {/* The two forms, one at a time */}
      <div className="mt-12">
        <div role="tablist" aria-label="Team tools" className="inline-flex max-w-full overflow-x-auto rounded-full border border-line-strong p-1 [scrollbar-width:none]">
          {(
            [
              ['report', 'Report your day'],
              ['spot', 'Add a place'],
              ['follow-up', 'Log a follow-up'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tool === id}
              onClick={() => setParam('tool', id === 'report' ? null : id)}
              className={`h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition sm:px-4 ${tool === id ? 'bg-fg text-bg' : 'text-muted hover:text-fg'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tool === 'report' ? (
          <div id="report" role="tabpanel" className="mt-6">
            <p className="max-w-xl text-sm text-muted">
              Works with no signal: the report waits on your phone and sends itself later.
            </p>
            <div className="mt-6">
              <PushReportForm
                eventId={FIELD_EVENT_ID}
                eventFor={eventFor}
                days={reportDays}
                onSent={() => {
                  refresh();
                  setQueued(pendingCount());
                }}
              />
            </div>
          </div>
        ) : tool === 'spot' ? (
          <div id="spot" role="tabpanel" className="mt-6">
            <p className="max-w-xl text-sm text-muted">
              Where did your team go? Tap the region and it shows on the push map. No names, just the place.
            </p>
            <div className="mt-6">
              <SpotForm days={reportDays} eventFor={eventFor} />
            </div>
          </div>
        ) : (
          <div id="follow-up" role="tabpanel" className="mt-6">
            <p className="max-w-xl text-sm text-muted">
              Met someone who wants a follow-up? Add their name and phone number. Send opens your email, ready to go to the
              follow-up team.
            </p>
            <div className="mt-6">
              <QuickFollowUp eventFor={eventFor} />
            </div>
          </div>
        )}
      </div>

      {!duringPush && (
        <Link to="/push" className="card card-hover mt-12 flex items-center justify-between gap-4 p-5">
          <span>
            <span className="block font-medium">{push.name} {push.year}</span>
            <span className="mt-0.5 block text-sm text-muted">Dec 30 – Jan 2. Everything about the push.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted" />
        </Link>
      )}
    </div>
  );
}
