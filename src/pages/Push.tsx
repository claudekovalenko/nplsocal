import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, MapPin, ClipboardList, CalendarDays, UserPlus, type LucideIcon } from 'lucide-react';
import { push, outreach, teams, PUSH_EVENT_ID, type ScheduleDay } from '@/content/push';

const PushMap = lazy(() => import('@/components/PushMap'));
import { events } from '@/content';
import { dayLabel, eventDays, formatRange } from '@/lib/format';
import { flushPending, pendingCount, sumTotals } from '@/lib/pushStore';
import { useLiveTotals, useAgo } from '@/hooks/useLiveTotals';
import { useLiveSpots } from '@/hooks/useLiveSpots';
import { VenueAddress, venueName } from '@/components/EventCard';
import { AddToCalendar } from '@/components/EventActions';
import PushReportForm from '@/components/PushReportForm';



/** One day of the schedule as a card, so all four sit side by side. */
function DayCard({ day }: { day: ScheduleDay }) {
  return (
    <li data-day={day.date} className="card flex flex-col p-5">
      <div className="eyebrow">{dayLabel(day.date)}</div>
      {day.summary && <p className="mt-2 text-sm text-muted">{day.summary}</p>}
      {day.place && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted">
          <MapPin className="h-3.5 w-3.5" /> {day.place}
        </p>
      )}
      <ol className="mt-4 space-y-3">
        {day.blocks.map((b) => (
          <li key={(b.time ?? '') + b.title} className="border-l-2 border-line pl-3" style={b.kind === 'celebrate' ? { borderColor: 'var(--accent)' } : undefined}>
            {b.time && <span className="block text-xs tabular-nums text-faint">{b.time}</span>}
            <span className={b.kind === 'celebrate' ? 'text-accent' : ''}>{b.title}</span>
            {b.detail && <span className="mt-0.5 block text-sm text-muted">{b.detail}</span>}
          </li>
        ))}
      </ol>
    </li>
  );
}

/** Every section shares one shape: a heading column and a content column. */
function Block({
  id,
  eyebrow,
  title,
  lead,
  aside,
  children,
  wide = false,
  tint = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  /** Content runs full width under the heading instead of beside it. */
  wide?: boolean;
  tint?: boolean;
}) {
  const head = (
    <div>
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-3 text-3xl leading-tight md:text-4xl">{title}</h2>
      {lead && <p className="mt-3 max-w-md text-muted">{lead}</p>}
      {aside}
    </div>
  );
  return (
    <section id={id} className={`scroll-mt-[calc(var(--header-h)_+_1rem)] border-t border-line ${tint ? 'bg-elev' : ''}`}>
      <div className={`container-x py-14 md:py-20 ${wide ? '' : 'grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-14'}`}>
        {head}
        <div className={wide ? 'mt-10' : 'min-w-0'}>{children}</div>
      </div>
    </section>
  );
}

/** One of the big buttons at the top: the whole page, one tap each. */
function BigButton({ to, href, icon: Icon, label, hint, primary = false }: {
  to?: string;
  href?: string;
  icon: LucideIcon;
  label: string;
  hint: string;
  primary?: boolean;
}) {
  const cls = `flex min-h-[5.5rem] flex-col justify-between gap-3 rounded-2xl border p-4 transition ${
    primary ? 'border-transparent bg-fg text-bg hover:opacity-90' : 'border-line-strong bg-bg/60 hover:border-fg/40 hover:bg-fg/5'
  }`;
  const inner = (
    <>
      <Icon className="h-5 w-5" strokeWidth={1.75} />
      <span>
        <span className="block font-medium leading-tight">{label}</span>
        <span className={`mt-0.5 block text-xs ${primary ? 'opacity-70' : 'text-muted'}`}>{hint}</span>
      </span>
    </>
  );
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  return (
    <a href={href} className={cls} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
      {inner}
    </a>
  );
}

export default function Push() {
  const event = events.find((e) => e.id === PUSH_EVENT_ID);
  const [queued, setQueued] = useState(0);
  const { spots } = useLiveSpots([PUSH_EVENT_ID]);
  const [focus, setFocus] = useState<number | null>(null);
  const { rows, status, updatedAt, refresh } = useLiveTotals(PUSH_EVENT_ID);
  const ago = useAgo(updatedAt);
  const all = sumTotals(rows);
  const pushDays = useMemo(() => (event ? eventDays(event.start, event.end) : push.schedule.map((d) => d.date)), [event]);
  const navigate = useNavigate();

  useEffect(() => {
    // Anything captured while offline goes out as soon as the page opens.
    flushPending().finally(() => setQueued(pendingCount()));
  }, []);

  // The forms moved to the tracker; old links to #report and #follow-up follow them.
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h === 'report') navigate('/tracker', { replace: true });
    if (h === 'follow-up') navigate('/tracker?tool=follow-up', { replace: true });
  }, [navigate]);

  return (
    <>
      {/* The main section: the name, then the map of where every team goes. */}
      <section id="teams" className="relative -mt-[var(--header-h)] overflow-hidden scroll-mt-[calc(var(--header-h)_+_1rem)]">
        <div className="pointer-events-none absolute inset-0 aurora opacity-60" />
        <div className="container-x relative pb-10 pt-[calc(var(--header-h)_+_2rem)] md:pb-14 md:pt-[calc(var(--header-h)_+_3rem)]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">#NoPlaceLeft · Buena Park &amp; North OC</div>
              <h1 className="mt-3 text-4xl leading-[0.95] md:text-6xl">
                {push.name} <span className="text-gradient">{push.year}</span>
              </h1>
              <p className="mt-3 text-muted">
                {event ? formatRange(event.start, event.end) : 'Dec 30 – Jan 2'} · Check in at {event?.venue ?? outreach.base.name}
              </p>
              {event && <VenueAddress location={venueName(event)} className="mt-0.5" />}
            </div>
            <Link to={`/register/${PUSH_EVENT_ID}`} className="btn-primary min-w-36">
              Register
            </Link>
          </div>

          {/* Old links to the map and the "In the field" section land here. */}
          <span id="map" className="block" />
          <span id="field" className="block" />
          <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Suspense fallback={<div className="h-[min(72vh,640px)] rounded-xl border border-line" />}>
              <PushMap live={spots} focus={focus} teamList={false} />
            </Suspense>

            {/* The teams, numbered like their pins. Tap one to pick it out on the map. */}
            <div className="min-w-0">
              <p className="text-sm text-muted">
                Everything runs out of {outreach.base.name}. At 12pm each team heads out with its lead. Tap a team to see it on
                the map.
              </p>
              {teams.length ? (
                <ol className="mt-3 space-y-2 lg:max-h-[calc(min(72vh,640px)_-_3.5rem)] lg:overflow-y-auto lg:pr-1">
                  {teams.map((t, i) => {
                    const on = focus === i + 1;
                    return (
                      <li key={t.lead + t.where}>
                        <button
                          type="button"
                          aria-expanded={on}
                          onClick={() => setFocus(on ? null : i + 1)}
                          className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${on ? 'border-fg/50 bg-fg/5' : 'border-line hover:border-line-strong'}`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-[#0b1a2b]" style={{ background: '#ffd84d' }}>
                              {i + 1}
                            </span>
                            <span className="min-w-0">
                              <span className="block font-medium leading-tight">{t.lead}</span>
                              <span className="block text-sm text-muted">
                                {t.where}
                                {t.distance ? ` · ${t.distance}` : ''}
                              </span>
                            </span>
                          </span>
                          {on && (
                            <span className="mt-2 block space-y-2 pl-[2.1rem] text-sm text-muted">
                              {t.streets && <span className="block">{t.streets}</span>}
                              {t.stops?.map((st) => (
                                <span key={st.name} className="block border-l-2 border-line pl-2.5">
                                  {st.days?.length ? <span className="block text-xs text-faint">{st.days.map(dayLabel).join(' · ')}</span> : null}
                                  <span className="text-fg">{st.name}</span>
                                  {st.note && <span className="block">{st.note}</span>}
                                </span>
                              ))}
                              {t.note && <span className="block">{t.note}</span>}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                  Team leads and where each team is going will be posted here before the push.
                </p>
              )}
            </div>
          </div>

          {/* Everything else, one tap each. */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <BigButton to={`/register/${PUSH_EVENT_ID}`} icon={UserPlus} label="Register" hint="Free · helps us plan food" primary />
            <BigButton href="#tracker" icon={ClipboardList} label="Report your day" hint="Tap in your numbers" />
            <BigButton href="#schedule" icon={CalendarDays} label="Schedule" hint="Four days" />
            {push.signalUrl && <BigButton href={push.signalUrl} icon={MessageCircle} label="Signal chat" hint="Join the group" />}
          </div>
          {event && (
            <div className="mt-4">
              <AddToCalendar event={event} />
            </div>
          )}
        </div>
      </section>

      {queued > 0 && (
        <div className="container-x pt-6">
          <p className="card px-4 py-3 text-sm text-muted">
            {queued} report{queued > 1 ? 's' : ''} saved on this device, waiting for signal. They will send by themselves.
          </p>
        </div>
      )}

      {/* Schedule: all four days at once. */}
      <Block id="schedule" eyebrow="Calendar" title="Four days, start to finish." wide tint>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {push.schedule.map((d) => (
            <DayCard key={d.date} day={d} />
          ))}
        </ol>
      </Block>

      {/* The tracker, right here: live totals and the report form. */}
      <Block id="tracker" eyebrow="Tracker" title="Track your day." lead="Tap in your team's numbers and send. The totals update live for everyone." wide>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5">
          {(
            [
              ['Conversations', all.conversations],
              ['Heard the gospel', all.gospelShared],
              ['Responded', all.responded],
              ['Baptized', all.baptized],
              ['Groups started', all.groupsStarted],
            ] as const
          ).map(([label, n], i) => (
            <div key={label} className={`bg-bg px-2 py-4 text-center ${i === 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
              <dd className="text-2xl font-light tabular-nums tracking-tight md:text-3xl">{n.toLocaleString('en-US')}</dd>
              <dt className="eyebrow mt-1 !tracking-[0.12em]">{label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-faint">
          {status === 'live' ? `Live · updated ${ago} · ` : status === 'offline' ? `No signal · last updated ${ago || 'never'} · ` : ''}
          {all.reports ? `${all.reports} team report${all.reports === 1 ? '' : 's'} so far.` : 'Numbers appear as teams send their reports.'}
        </p>
        <div id="report" className="mt-6 max-w-3xl">
          <PushReportForm
            eventId={PUSH_EVENT_ID}
            days={pushDays}
            onSent={() => {
              refresh();
              setQueued(pendingCount());
            }}
          />
        </div>
        <Link to="/tracker?tool=spot" className="mt-4 inline-block text-sm text-muted underline underline-offset-4 hover:text-fg">
          Add a place to the map or log a follow-up in the full tracker
        </Link>
      </Block>
    </>
  );
}
