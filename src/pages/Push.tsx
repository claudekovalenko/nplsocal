import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, ClipboardList, CalendarDays, type LucideIcon } from 'lucide-react';
import { push, outreach, teams, rainPlaces, PUSH_EVENT_ID, type ScheduleBlock } from '@/content/push';

const PushMap = lazy(() => import('@/components/PushMap'));
import { events } from '@/content';
import { dayLabel, eventDays, formatRange } from '@/lib/format';
import { flushPending, pendingCount, sumTotals } from '@/lib/pushStore';
import { useLiveTotals, useAgo } from '@/hooks/useLiveTotals';
import { useLiveSpots } from '@/hooks/useLiveSpots';
import { useTeamResults } from '@/hooks/useTeamResults';
import { VenueAddress, venueName } from '@/components/EventCard';
import PushReportForm from '@/components/PushReportForm';
import { TOTALS } from '@/lib/lights';
import { flushFollowUps, pendingFollowUps } from '@/lib/followUpStore';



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
  const [list, setList] = useState<'teams' | 'rain' | 'results'>('teams');
  const [resultDay, setResultDay] = useState<string | null>(null);
  const team = useTeamResults(PUSH_EVENT_ID, list === 'results', resultDay);
  const { rows, status, updatedAt, refresh } = useLiveTotals(PUSH_EVENT_ID);
  const ago = useAgo(updatedAt);
  const all = sumTotals(rows);
  const pushDays = useMemo(() => (event ? eventDays(event.start, event.end) : push.schedule.map((d) => d.date)), [event]);
  const navigate = useNavigate();
  const ranked = team.results.map((r, i) => ({ r, n: i + 1, t: teams[i] })).sort((a, b) => b.r.gospelShared - a.r.gospelShared || b.r.prayers - a.r.prayers || a.n - b.n);
  const circles = useMemo(() => team.results.map((r) => (r.reports || r.followups ? r.gospelShared : null)), [JSON.stringify(team.results)]);

  /** A circle on the map opens that team in the list, and brings it into view. */
  const openTeam = (n: number) => {
    setFocus(n);
    requestAnimationFrame(() => document.getElementById(`result-${n}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };

  useEffect(() => {
    // Anything captured while offline goes out as soon as the page opens.
    Promise.allSettled([flushPending(), flushFollowUps()]).finally(() => setQueued(pendingCount() + pendingFollowUps()));
  }, []);

  // The forms moved to the tracker; old links to #report and #follow-up follow them.
  useEffect(() => {
    const h = location.hash.slice(1);
    if (h === 'report' || h === 'follow-up') navigate('/tracker', { replace: true });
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
          </div>

          {/* Old links to the map and the "In the field" section land here. */}
          <span id="map" className="block" />
          <span id="field" className="block" />
          <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <Suspense fallback={<div className="h-[min(72vh,640px)] rounded-xl border border-line" />}>
              <PushMap live={spots} focus={focus} teamList={false} results={list === 'results' ? circles : undefined} onTeam={openTeam} />
            </Suspense>

            {/* The teams, numbered like their pins. Tap one to pick it out on the map. */}
            <div className="min-w-0">
              <div role="group" aria-label="What to show" className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-line p-1">
                {(
                  [
                    ['teams', 'Teams'],
                    ['rain', 'If it rains'],
                    ['results', 'Results'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={list === key}
                    onClick={() => {
                      setList(key);
                      setFocus(null);
                    }}
                    className={`min-h-11 rounded-lg text-sm font-medium transition ${list === key ? 'bg-fg text-bg' : 'text-muted hover:text-fg'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted">
                {list === 'rain'
                  ? 'Some ideas for indoor places close by. Tap one for directions.'
                  : list === 'results'
                  ? 'What each team has turned in so far. Tap one for its totals.'
                  : `Everything runs out of ${outreach.base.name}. At 12pm each team heads out with its lead. Tap a team to see it on the map.`}
              </p>
              {list === 'rain' ? (
                <ul id="rain" className="mt-3 space-y-2">
                  {rainPlaces.map((m) => (
                    <li key={m.name}>
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(`${m.name}, ${m.city}, CA`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl border border-line px-3.5 py-3 transition hover:border-line-strong"
                      >
                        <span className="block font-medium leading-tight">{m.name}</span>
                        <span className="block text-sm text-muted">{m.city}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              ) : list === 'results' ? (
                <div id="results" className="mt-3">
                  <label className="flex items-center gap-3 text-sm">
                    <span className="text-muted">Show</span>
                    <select className="field w-auto" value={resultDay ?? ''} onChange={(e) => setResultDay(e.target.value || null)}>
                      <option value="">The whole push</option>
                      {pushDays.map((d) => (
                        <option key={d} value={d}>
                          {dayLabel(d)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {team.failed && (
                    <p className="mt-3 text-sm text-muted">
                      {team.empty ? 'The results could not load. They will show when you have signal.' : 'No signal right now. These are the last numbers this phone saw.'}
                    </p>
                  )}
                  <ol className="mt-3 space-y-2 lg:max-h-[calc(min(72vh,640px)_-_10.5rem)] lg:overflow-y-auto lg:pr-1">
                    {ranked.map(({ r, n, t }) => {
                      const on = focus === n;
                      const any = r.reports > 0 || r.followups > 0;
                      return (
                        <li key={t.lead} id={`result-${n}`} className="scroll-mb-24 scroll-mt-[calc(var(--header-h)_+_1rem)]">
                          <button
                            type="button"
                            aria-expanded={on}
                            onClick={() => setFocus(on ? null : n)}
                            className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${on ? 'border-fg/50 bg-fg/5' : 'border-line hover:border-line-strong'}`}
                          >
                            <span className="flex items-center justify-between gap-3">
                              <span className="min-w-0">
                                <span className="block font-medium leading-tight">{t.lead}</span>
                                <span className="block text-sm text-muted">{t.where}</span>
                              </span>
                              <span className="shrink-0 text-right">
                                {any ? (
                                  <>
                                    <span className="block text-lg leading-tight tabular-nums">{r.gospelShared}</span>
                                    <span className="block text-xs text-muted">shared</span>
                                  </>
                                ) : (
                                  <span className="text-xs text-muted">{team.loading ? 'Loading' : 'No reports'}</span>
                                )}
                              </span>
                            </span>
                            {on && any && (
                              <span className="mt-3 grid grid-cols-3 gap-y-3 border-t border-line pt-3 text-center">
                                {[...TOTALS.slice(3), ...TOTALS.slice(0, 3)].map((c) => (
                                  <span key={c.key}>
                                    <span className="block text-xl tabular-nums leading-tight">{r[c.key]}</span>
                                    <span className="flex items-center justify-center gap-1.5 text-xs text-muted">
                                      {c.dot && <span className={`h-2 w-2 rounded-full ${c.dot}`} />}
                                      {c.label}
                                    </span>
                                  </span>
                                ))}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  {team.noTeam.reports > 0 && (
                    <p className="mt-3 text-xs text-muted">
                      Not on the map: {team.noTeam.reports} {team.noTeam.reports === 1 ? 'report' : 'reports'} with no team, gospel shared{' '}
                      {team.noTeam.gospelShared}, prayers {team.noTeam.prayers}.
                    </p>
                  )}
                </div>
              ) : teams.length ? (
                <ol className="mt-3 space-y-2 lg:max-h-[calc(min(72vh,640px)_-_8rem)] lg:overflow-y-auto lg:pr-1">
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
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <BigButton href="#tracker" icon={ClipboardList} label="Report your day" hint="Numbers and follow-ups" primary />
            <BigButton href="#schedule" icon={CalendarDays} label="Calendar" hint="Four days" />
            {push.signalUrl && <BigButton href={push.signalUrl} icon={MessageCircle} label="Signal chat" hint="Join the group" />}
          </div>
        </div>
      </section>

      {queued > 0 && (
        <div className="container-x pt-6">
          <p className="card px-4 py-3 text-sm text-muted">
            {queued} {queued > 1 ? 'entries' : 'entry'} saved on this device, waiting for signal. They will send by themselves.
          </p>
        </div>
      )}

      {/* The calendar, short: one line a day. */}
      <section id="schedule" className="scroll-mt-[calc(var(--header-h)_+_1rem)] border-t border-line">
        <div className="container-x py-8 md:py-10">
          <h2 className="eyebrow">Calendar</h2>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {push.schedule.map((d) => (
              <li key={d.date} data-day={d.date} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <span className="font-medium">{dayLabel(d.date)}</span>
                <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                  {d.blocks.map((b: ScheduleBlock) => (
                    <span key={(b.time ?? '') + b.title} className={b.kind === 'celebrate' ? 'text-accent' : ''}>
                      {b.time && <span className="tabular-nums">{b.time} </span>}
                      {b.title}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The tracker: live totals, then one form for the numbers and any follow-ups. */}
      <Block id="tracker" eyebrow="Tracker" title="Track your day." lead="Your numbers and any follow-ups, in one go. The totals update live for everyone." wide>
        <dl className="grid grid-cols-3 gap-px sm:grid-cols-6 overflow-hidden rounded-xl border border-line bg-line">
          {TOTALS.map((t) => (
            <div key={t.key} className="bg-bg px-2 py-4 text-center">
              <dd className="flex items-center justify-center gap-2 text-2xl font-light tabular-nums tracking-tight md:text-3xl">
                {t.dot && <span className={`h-3 w-3 rounded-full ${t.dot}`} aria-hidden />}
                {all[t.key].toLocaleString('en-US')}
              </dd>
              <dt className="eyebrow mt-1 !tracking-[0.08em]">{t.label}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-faint">
          {status === 'live' ? `Live · updated ${ago} · ` : status === 'offline' ? `No signal · last updated ${ago || 'never'} · ` : ''}
          {all.reports ? `${all.reports} team report${all.reports === 1 ? '' : 's'} so far.` : 'Numbers appear as teams send their reports.'}
        </p>
        <div id="report" className="mt-6 max-w-xl">
          <PushReportForm
            eventId={PUSH_EVENT_ID}
            days={pushDays}
            onSent={() => {
              refresh();
              setQueued(pendingCount() + pendingFollowUps());
            }}
          />
        </div>
        <Link to="/tracker?tool=spot" className="mt-4 inline-block text-sm text-muted underline underline-offset-4 hover:text-fg">
          Add a place to the map in the full tracker
        </Link>
      </Block>
    </>
  );
}
