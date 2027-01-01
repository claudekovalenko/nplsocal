import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { outreach, followUp, teams, teamPins } from '@/content/push';
import { PROJ, UNPROJ } from '@/content/pray/plan';
import { SHAPES, MAP_LAND, MAP_CONTEXT, FULL_VIEW, bounds, type Shape } from '@/lib/pray';
import { dayLabel } from '@/lib/format';
import type { Spot } from '@/lib/spotsStore';

/**
 * Where the push goes: every outreach region coloured on the ZIP-code map of
 * LA and OC, the check-in base pinned, and the outreach spots as pins — the
 * fixed ones from push.ts and the ones teams add from the field, live.
 *
 * In "pick" mode it is a place to drop a pin: tap the map and the spot form
 * gets the coordinates and the region under them.
 */

// One colour per region, spread round the wheel so neighbours never match.
const HUES = ['#7aa7ff', '#4fd1c5', '#a78bfa', '#f28fb8', '#f6c453', '#5fd39a', '#f39a5b', '#8fb8ff', '#d98be6'];

export const pushRegions = followUp.regions.filter((r) => outreach.areas[r]);

/** Which push region each ZIP shape belongs to, if any (index into pushRegions). */
const REGION_OF = new Map<number, number>();
SHAPES.forEach((s) => {
  const i = pushRegions.findIndex((r) => outreach.areas[r].includes(s.r));
  if (i >= 0) REGION_OF.set(s.i, i);
});

const mid = (sh: Shape) => [(sh.b[0] + sh.b[2]) / 2, (sh.b[1] + sh.b[3]) / 2];

/** Each postal city at the middle of its ZIP areas, to name places on the close-up map. */
const CITIES = (() => {
  const by = new Map<string, number[][]>();
  for (const s of SHAPES) if (s.c) by.set(s.c, [...(by.get(s.c) ?? []), mid(s)]);
  return [...by].map(([name, ms]) => ({
    name,
    x: ms.reduce((a, m) => a + m[0], 0) / ms.length,
    y: ms.reduce((a, m) => a + m[1], 0) / ms.length,
  }));
})();

/** The push region under a point (nearest ZIP area), or "Other" outside them. */
export function regionAt(lat: number, lon: number): string {
  const [x, y] = PROJ([lat, lon]);
  let best: Shape | null = null;
  let bd = Infinity;
  for (const s of SHAPES) {
    const [mx, my] = mid(s);
    const d = (mx - x) ** 2 + (my - y) ** 2;
    if (d < bd) [bd, best] = [d, s];
  }
  const i = best ? REGION_OF.get(best.i) : undefined;
  // More than ~25 map units from any ZIP centre is the ocean or another county.
  return i === undefined || bd > 25 ** 2 ? 'Other' : pushRegions[i];
}

/** The middle of a push region, for a place added without a pin. Null for "Other". */
export function regionCenter(region: string): [number, number] | null {
  const i = (pushRegions as readonly string[]).indexOf(region);
  if (i < 0) return null;
  const list = SHAPES.filter((s) => REGION_OF.get(s.i) === i);
  if (!list.length) return null;
  const [x, y] = list.reduce((a, s) => [a[0] + mid(s)[0] / list.length, a[1] + mid(s)[1] / list.length], [0, 0]);
  return UNPROJ([x, y]);
}

interface Pin {
  key: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  days: string[];
  note?: string;
  fresh: boolean;
  /** Team number (1-based), for the push teams' own pins. */
  team?: number;
}

export default function PushMap({
  live = [],
  pick,
  focus = null,
  teamList = true,
  results,
  onTeam,
}: {
  /** Spots teams have added, from the database. */
  live?: Spot[];
  /** A team number (1-based) to pick out on the map; the others fade. */
  focus?: number | null;
  /** The numbered list of teams under the map. Off when the page shows its own. */
  teamList?: boolean;
  /** Results mode: gospel shared by each team, in team order; null for no reports yet. */
  results?: (number | null)[];
  /** A team's circle was tapped (1-based). */
  onTeam?: (n: number) => void;
  /** Pick mode: tapping the map reports a point instead of zooming to a region. */
  pick?: { point: [number, number] | null; onPick: (lat: number, lon: number) => void };
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // How wide the map really is on screen, so pins can be sized in pixels.
  const svgRef = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState(640);
  // Width over height of the map box: a phone is tall, a desktop wide.
  const [ratio, setRatio] = useState(1.6);
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      setPx(e.contentRect.width || 640);
      if (e.contentRect.height) setRatio(e.contentRect.width / e.contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A badge per region, on the ZIP area nearest the middle of the region (the
  // middle of the outline box can be water: the Westside wraps a bay).
  const labels = useMemo(
    () =>
      pushRegions.map((r, i) => {
        const list = SHAPES.filter((s) => REGION_OF.get(s.i) === i);
        const avg = list.map(mid).reduce((a, m) => [a[0] + m[0] / list.length, a[1] + m[1] / list.length], [0, 0]);
        const best = list.reduce((a, sh) => {
          const [x, y] = mid(sh);
          const [ax, ay] = mid(a);
          return (x - avg[0]) ** 2 + (y - avg[1]) ** 2 < (ax - avg[0]) ** 2 + (ay - avg[1]) ** 2 ? sh : a;
        }, list[0]);
        const [x, y] = mid(best);
        return { r, i, x, y };
      }),
    [],
  );

  // Fixed spots from push.ts and live ones from the field, as one list.
  const pins: Pin[] = useMemo(() => {
    const now = Date.now();
    return [
      ...outreach.spots.map((s) => ({
        key: `fixed-${s.name}`,
        name: s.name,
        region: s.region,
        lat: s.lat,
        lon: s.lon,
        days: s.days ?? [],
        note: s.note,
        fresh: false,
      })),
      ...teams.flatMap((t, ti) =>
        teamPins(t).map((p) => ({
          team: ti + 1,
          key: `team-${t.lead}-${p.name}`,
          name: p.name,
          region: t.region,
          lat: p.lat,
          lon: p.lon,
          days: p.days ?? [],
          note: `Team: ${t.lead}${p.note ? ` · ${p.note}` : ''}`,
          fresh: false,
        })),
      ),
      ...live.map((s) => ({
        key: s.id,
        name: s.place || 'Outreach spot',
        region: s.region,
        lat: s.lat,
        lon: s.lon,
        days: [s.day],
        // Added in the last two hours: it pulses, so new places catch the eye.
        fresh: !!s.createdAt && now - Date.parse(s.createdAt) < 2 * 3600_000,
      })),
    ];
  }, [live]);

  const [bx, by] = PROJ([outreach.base.lat, outreach.base.lon]);
  const zoomTo = pick ? null : picked;
  const teamXY = useMemo(() => teams.flatMap(teamPins).map((p) => PROJ([p.lat, p.lon])), []);
  const teamView = !pick && !zoomTo && teamXY.length > 0;
  // Centered on the church: the push is around Buena Park. The view reaches
  // the farthest team place within about 13 km; anything farther (a mall day
  // trip) sits on the edge of the map, pointing the way.
  const teamBox = useMemo(() => {
    if (!teamXY.length) return null;
    const kmPerUnit = (() => {
      const [x2, y2] = PROJ([outreach.base.lat + 0.1, outreach.base.lon]);
      return 11.1 / Math.hypot(x2 - bx, y2 - by);
    })();
    const near = teamXY.filter(([x, y]) => Math.hypot(x - bx, y - by) * kmPerUnit <= 13);
    const rx = Math.max(...near.map(([x]) => Math.abs(x - bx)), 20) + 12;
    const ry = Math.max(...near.map(([, y]) => Math.abs(y - by)), 20) + 12;
    // Fit the box's own shape, so a tall phone screen is filled, not letterboxed.
    const w = Math.max(rx * 2, ry * 2 * ratio);
    const h = w / ratio;
    return [bx - w / 2, by - h / 2, w, h];
  }, [teamXY, bx, by, ratio]);
  const viewBox = teamView && teamBox
    ? teamBox.join(' ')
    : zoomTo
    ? (() => {
        const list: Shape[] = SHAPES.filter((s) => pushRegions[REGION_OF.get(s.i) ?? -1] === zoomTo);
        const b = bounds(list);
        const pad = 30;
        const w = Math.max(b[2] - b[0], 160) + pad * 2;
        const h = Math.max(b[3] - b[1], 160) + pad * 2;
        return `${(b[0] + b[2]) / 2 - w / 2} ${(b[1] + b[3]) / 2 - h / 2} ${w} ${h}`;
      })()
    : FULL_VIEW.join(' ');
  // One "unit" is one screen pixel, at any zoom and on any screen: a pin is the
  // same size on a phone as on a desktop. (The map fits its box by width or
  // height, whichever is tighter; width is close enough for sizing pins.)
  const unit = Number(viewBox.split(' ')[2]) / px;

  // Results: one circle a team, bigger for more, nudged apart where they would
  // cover each other or the check-in (several teams work around the church).
  const bubbles = useMemo(() => {
    if (!results || !teamBox) return null;
    const [vx, vy, vw, vh] = teamBox;
    const u = vw / px;
    const small = px < 500;
    const list = teams.flatMap((t, i) => {
      const at = teamPins(t)[0];
      if (!at) return [];
      const [x, y] = PROJ([at.lat, at.lon]);
      const n = results[i] ?? null;
      return [{ n, team: i + 1, lead: t.lead, x, y, r: ((small ? 11 : 12) + (small ? 2.2 : 3.2) * Math.min(Math.sqrt(n ?? 0), 7)) * u }];
    });
    const base = { x: bx, y: by, r: 9 * u };
    for (let step = 0; step < 120; step++) {
      for (let i = 0; i < list.length; i++) {
        for (const b of [base, ...list.slice(i + 1)]) {
          const a = list[i];
          const dx = a.x - b.x || 0.01;
          const dy = a.y - b.y || 0.01;
          const d = Math.hypot(dx, dy);
          const push = a.r + b.r + 3 * u - d;
          if (push <= 0) continue;
          // The check-in stays put; two teams share the move.
          const k = b === base ? 1 : 0.5;
          a.x += (dx / d) * push * k;
          a.y += (dy / d) * push * k;
          if (b !== base) {
            b.x -= (dx / d) * push * k;
            b.y -= (dy / d) * push * k;
          }
        }
      }
      for (const a of list) {
        a.x = Math.min(Math.max(a.x, vx + a.r + 2 * u), vx + vw - a.r - 2 * u);
        a.y = Math.min(Math.max(a.y, vy + a.r + 2 * u), vy + vh - a.r - 2 * u);
      }
    }
    // Names go on the side with more room.
    return list.map((a) => {
      const near = [base, ...list.filter((b) => b !== a)].filter((b) => Math.abs(b.y - a.y) < b.r + 8 * u);
      const gap = (side: 1 | -1) =>
        Math.min(
          side > 0 ? vx + vw - a.x - a.r : a.x - a.r - vx,
          ...near.filter((b) => (b.x - a.x) * side > 0).map((b) => Math.abs(b.x - a.x) - a.r - b.r),
        );
      return { ...a, side: gap(1) >= gap(-1) ? (1 as const) : (-1 as const) };
    });
  }, [results, teamBox, px, bx, by]);

  const onMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pick) return;
    const svg = e.currentTarget;
    const m = svg.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const [lat, lon] = UNPROJ([pt.x, pt.y]);
    pick.onPick(lat, lon);
  };
  const pickXY = pick?.point ? PROJ(pick.point) : null;

  const map = (
    <div className={`praymap relative overflow-hidden rounded-xl border border-line ${pick ? 'cursor-crosshair' : ''}`}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        onClick={onMapClick}
        className={`block w-full transition-all duration-500 ${pick ? 'h-[min(52vh,420px)]' : 'h-[min(60vh,520px)] lg:h-[min(72vh,640px)]'}`}
        role="img"
        aria-label={
          pick
            ? 'Map of Los Angeles and Orange County: tap where your team went'
            : teamXY.length
              ? 'Map of Buena Park and the nearby cities showing the check-in and where each numbered team is going'
              : 'Map of Los Angeles and Orange County showing the push outreach regions, the check-in, and the places teams have been'
        }
      >
        {MAP_CONTEXT.map((d, i) => (
          <path key={`c${i}`} d={d} className="ctx" />
        ))}
        {MAP_LAND.map((d, i) => (
          <path key={`l${i}`} d={d} className="base" />
        ))}
        {SHAPES.map((s) => {
          const i = REGION_OF.get(s.i);
          const on = i !== undefined && (!zoomTo || pushRegions[i] === zoomTo);
          return (
            <path
              key={s.i}
              d={s.d}
              onClick={() => !pick && !bubbles && i !== undefined && setPicked(pushRegions[i] === picked ? null : pushRegions[i])}
              style={{
                // Places outside the push stay plain land.
                fill: i === undefined ? 'var(--land)' : HUES[i % HUES.length],
                fillOpacity: i === undefined ? 1 : teamView ? 0.14 : on ? (pick ? 0.22 : 0.38) : 0.1,
                stroke: 'var(--land-line)',
                strokeWidth: 0.4,
                vectorEffect: 'non-scaling-stroke',
                cursor: pick ? 'crosshair' : i === undefined ? 'default' : 'pointer',
                transition: 'fill-opacity .3s',
              }}
            >
              {!pick && <title>{i === undefined ? `${s.c || s.z}: not a push region` : `${pushRegions[i]} · ${s.c || s.z}`}</title>}
            </path>
          );
        })}
        {MAP_LAND.map((d, i) => (
          <path key={`o${i}`} d={d} className="cline" />
        ))}

        {!zoomTo &&
          !pick &&
          !teamView &&
          labels.map((l) => (
            <g key={l.r} transform={`translate(${l.x} ${l.y})`} className="pointer-events-none select-none">
              <circle r={9 * unit} style={{ fill: HUES[l.i % HUES.length], stroke: 'var(--bg)', strokeWidth: 1.5 * unit }} />
              <text y={3.6 * unit} textAnchor="middle" style={{ fontSize: 10 * unit, fontWeight: 700, fill: 'var(--bg)' }}>
                {l.i + 1}
              </text>
            </g>
          ))}

        {/* City names, so the close-up reads as Buena Park, Anaheim, Cypress… */}
        {teamView &&
          (() => {
            const [vx, vy, vw, vh] = viewBox.split(' ').map(Number);
            const placed: number[][] = [];
            return [...CITIES]
              .sort((a, b2) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b2.x - bx, b2.y - by))
              .filter((c) => c.x > vx + vw * 0.08 && c.x < vx + vw * 0.92 && c.y > vy + vh * 0.08 && c.y < vy + vh * 0.95)
              .filter((c) => {
                if (placed.some(([px2, py2]) => Math.abs(px2 - c.x) < 70 * unit && Math.abs(py2 - c.y) < 18 * unit)) return false;
                placed.push([c.x, c.y]);
                return true;
              })
              .map((c) => (
                <text
                  key={c.name}
                  x={c.x}
                  y={c.y}
                  textAnchor="middle"
                  className="pointer-events-none select-none fill-fg"
                  style={{ fontSize: 9.5 * unit, fontWeight: 600, letterSpacing: '0.08em', opacity: 0.5, textTransform: 'uppercase' }}
                >
                  {c.name}
                </text>
              ));
          })()}

        {/* Where teams have been */}
        {pins
          .filter((p) => (!zoomTo || p.region === zoomTo) && !bubbles)
          // The picked-out team draws last, on top of the others.
          .sort((a, b) => Number(!!focus && a.team === focus) - Number(!!focus && b.team === focus))
          .map((p) => {
            const [x, y] = PROJ([p.lat, p.lon]);
            if (p.team) {
              // Beyond the close-up: drawn on its edge, hollow, in the right direction.
              let [cx, cy] = [x, y];
              let off = false;
              if (teamView && teamBox) {
                const m = 10 * unit;
                const [vx, vy, vw, vh] = teamBox;
                const nx = Math.min(Math.max(x, vx + m), vx + vw - m);
                const ny = Math.min(Math.max(y, vy + m), vy + vh - m);
                off = nx !== x || ny !== y;
                [cx, cy] = [nx, ny];
              }
              return (
                <g
                  key={p.key}
                  transform={`translate(${cx} ${cy})`}
                  className="pointer-events-none transition-opacity duration-300"
                  style={{ opacity: focus && focus !== p.team ? 0.25 : 1 }}
                >
                  <circle
                    r={8 * unit}
                    style={{
                      fill: off ? 'var(--bg)' : 'var(--hit)',
                      stroke: off ? 'var(--hit)' : 'var(--bg)',
                      strokeWidth: 1.5,
                      strokeDasharray: off ? '2 2' : undefined,
                      vectorEffect: 'non-scaling-stroke',
                    }}
                  />
                  <text y={3.4 * unit} textAnchor="middle" style={{ fontSize: 9.5 * unit, fontWeight: 700, fill: off ? 'var(--hit)' : 'var(--bg)' }}>
                    {p.team}
                  </text>
                  <title>{`${p.name}${off ? ' (farther out)' : ''} · ${p.note ?? ''}`}</title>
                </g>
              );
            }
            return (
              <g key={p.key} transform={`translate(${x} ${y})`} className="pointer-events-none">
                {p.fresh && (
                  <circle r={9 * unit} className="pulse" style={{ fill: 'none', stroke: 'var(--hit)', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' }} />
                )}
                <circle r={4 * unit} style={{ fill: 'var(--hit)', stroke: 'var(--hit-line)', strokeWidth: 1.2, vectorEffect: 'non-scaling-stroke' }} />
                <title>{p.name}</title>
              </g>
            );
          })}

        {/* Check-in base */}
        <g transform={`translate(${bx} ${by})`} className="pointer-events-none">
          <circle r={12 * unit} style={{ fill: 'none', stroke: 'var(--hit-line)', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' }} className="pulse" />
          <rect
            x={-5.5 * unit}
            y={-5.5 * unit}
            width={11 * unit}
            height={11 * unit}
            rx={2 * unit}
            style={{ fill: 'var(--hit-line)', stroke: 'var(--hit)', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' }}
          />
          <title>{`Check-in: ${outreach.base.name}`}</title>
        </g>

        {/* What each team turned in */}
        {bubbles &&
          [...bubbles]
            .sort((a, b) => Number(a.team === focus) - Number(b.team === focus))
            .map((a) => {
              const on = a.team === focus;
              return (
                <g
                  key={a.team}
                  data-team={a.team}
                  transform={`translate(${a.x} ${a.y})`}
                  className="cursor-pointer"
                  onClick={() => onTeam?.(a.team)}
                >
                  <circle r={Math.max(a.r, 16 * unit)} fill="transparent" />
                  <circle
                    r={a.r}
                    style={{
                      fill: a.n === null ? 'var(--bg)' : 'var(--hit)',
                      stroke: on ? 'var(--fg)' : a.n === null ? 'var(--hit)' : 'var(--bg)',
                      strokeWidth: on ? 3 : 1.5,
                      strokeDasharray: a.n === null && !on ? '3 3' : undefined,
                      vectorEffect: 'non-scaling-stroke',
                    }}
                  />
                  {a.n !== null && (
                    <text y={4.6 * unit} textAnchor="middle" style={{ fontSize: 13 * unit, fontWeight: 700, fill: '#0b1a2b' }}>
                      {a.n}
                    </text>
                  )}
                  {(on || px >= 500) && (
                    <text
                      x={a.side * (a.r + 6 * unit)}
                      y={4 * unit}
                      textAnchor={a.side > 0 ? 'start' : 'end'}
                      className="fill-fg"
                      style={{ fontSize: 12 * unit, fontWeight: 600, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 * unit, strokeLinejoin: 'round' }}
                    >
                      {a.lead}
                    </text>
                  )}
                  <title>{a.n === null ? `${a.lead}: no reports yet` : `${a.lead}: gospel shared ${a.n}`}</title>
                </g>
              );
            })}

        {/* The pin being placed */}
        {pickXY && (
          <g transform={`translate(${pickXY[0]} ${pickXY[1]})`} className="pointer-events-none">
            <circle r={18 * unit} style={{ fill: 'var(--hit)', fillOpacity: 0.22 }} />
            <circle r={7 * unit} style={{ fill: 'var(--hit)', stroke: 'var(--hit-line)', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' }} />
          </g>
        )}
      </svg>
      <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1 rounded-lg border border-line bg-elev px-3 py-2 text-xs">
        <span className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-[3px] border-2" style={{ background: 'var(--hit-line)', borderColor: 'var(--hit)' }} />
          Check-in: {outreach.base.name}
        </span>
        {!pick && (
          <span className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-full border" style={{ background: 'var(--hit)', borderColor: 'var(--hit-line)' }} />
            {results ? 'Bigger circle: gospel shared more' : pins.length ? `${pins.length} place${pins.length === 1 ? '' : 's'} teams are going` : 'Places teams are going'}
          </span>
        )}
      </div>
      {zoomTo && (
        <button
          type="button"
          onClick={() => setPicked(null)}
          className="absolute bottom-3 right-3 rounded-full border border-line bg-elev px-3 py-1.5 text-xs font-semibold transition hover:border-accent hover:text-accent"
        >
          {teamXY.length ? 'Back to the teams' : 'Whole map'}
        </button>
      )}
    </div>
  );

  if (pick) return map;

  const here = picked ? pins.filter((p) => p.region === picked) : [];

  return (
    <div>
      {map}
      {teamList && teams.length > 0 && (
        <ol className="mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t, i) => (
            <li key={t.lead} className="flex items-baseline gap-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold text-[#0b1a2b]" style={{ background: '#ffd84d' }}>
                {i + 1}
              </span>
              <span>
                {t.lead} <span className="text-muted">· {t.where}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {/* Regions as a row of chips under the map: tap one to zoom to it. The
          push itself is all around Buena Park, so with teams set these stay away. */}
      <div className={`mt-3 flex flex-wrap gap-1.5 ${teams.length ? 'hidden' : ''}`}>
        {pushRegions.map((r, i) => {
          const n = pins.filter((p) => p.region === r).length;
          return (
            <button
              key={r}
              type="button"
              aria-pressed={picked === r}
              onClick={() => setPicked(picked === r ? null : r)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border pl-1 pr-3 text-xs transition ${
                picked === r ? 'border-fg bg-fg text-bg' : 'border-line text-muted hover:border-line-strong hover:text-fg'
              }`}
            >
              <span
                className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold text-bg"
                style={{ background: HUES[i % HUES.length] }}
              >
                {i + 1}
              </span>
              {r.replace(/ \(.*\)$/, '')}
              {n > 0 && <span className="tabular-nums opacity-70">· {n}</span>}
            </button>
          );
        })}
      </div>
      {picked && (
        <div className="mt-3 rounded-xl border border-line p-4 text-sm">
          {here.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {here.slice(0, 12).map((p) => (
                <li key={p.key} className="flex gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" />
                  <span>
                    {p.name}
                    {p.days.length ? <span className="text-muted"> · {p.days.map(dayLabel).join(', ')}</span> : null}
                    {p.note && <span className="block text-xs text-muted">{p.note}</span>}
                  </span>
                </li>
              ))}
              {here.length > 12 && <li className="text-xs text-muted">and {here.length - 12} more</li>}
            </ul>
          ) : (
            <p className="text-muted">No places pinned in {picked} yet.</p>
          )}
        </div>
      )}
      <p className="mt-3 text-xs text-faint">
        {results
          ? 'The number is how many times the gospel was shared. A dashed circle has no reports yet.'
          : teams.length
          ? 'Every team starts at the check-in in Buena Park. The numbers match the list of teams.'
          : pins.length
            ? 'Tap a region to zoom in and see each team.'
            : 'As teams add the places they go, they appear here for everyone.'}
      </p>
    </div>
  );
}
