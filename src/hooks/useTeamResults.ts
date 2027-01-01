import { useEffect, useState } from 'react';
import { apiGet, hasApi } from '@/lib/nplApi';
import { teams } from '@/content/push';

/** One team's numbers. Sums only: no names, no phone numbers, no streets. */
export interface TeamResult {
  gospelShared: number;
  prayers: number;
  red: number;
  yellow: number;
  green: number;
  followups: number;
  reports: number;
}

type Row = { day: string; lead: string; gospel_shared: number } & Record<'prayers' | 'red' | 'yellow' | 'green' | 'followups' | 'reports', number>;

const sum = (rows: Row[]): TeamResult => {
  const of = (k: Exclude<keyof Row, 'day' | 'lead'>) => rows.reduce((a, r) => a + (Number(r[k]) || 0), 0);
  return {
    gospelShared: of('gospel_shared'),
    prayers: of('prayers'),
    red: of('red'),
    yellow: of('yellow'),
    green: of('green'),
    followups: of('followups'),
    reports: of('reports'),
  };
};

const EVERY_MS = 30_000;
const cacheKey = (id: string) => `npl:teams:${id}`;
const readCache = (id: string): Row[] | null => {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(id)) ?? 'null');
  } catch {
    return null;
  }
};

/**
 * What each team turned in, for one day or the whole push. Only asks while the
 * results are on screen. The last numbers stay on the phone for dead zones.
 */
export function useTeamResults(eventId: string, active: boolean, day: string | null) {
  const [rows, setRows] = useState<Row[] | null>(() => readCache(eventId));
  const [failed, setFailed] = useState(!hasApi);

  useEffect(() => {
    if (!active || !hasApi) return;
    let stopped = false;
    const load = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const next = await apiGet<Row[]>(`teams?event=${encodeURIComponent(eventId)}`);
        if (stopped) return;
        setRows(next);
        setFailed(false);
        try {
          localStorage.setItem(cacheKey(eventId), JSON.stringify(next));
        } catch {}
      } catch {
        if (!stopped) setFailed(true);
      }
    };
    load();
    const timer = window.setInterval(load, EVERY_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [active, eventId]);

  const shown = (rows ?? []).filter((r) => !day || r.day === day);
  const leads = new Set(teams.map((t) => t.lead));
  return {
    /** In the same order as the teams. */
    results: teams.map((t) => sum(shown.filter((r) => r.lead === t.lead))),
    /** Reports sent without choosing a team. */
    noTeam: sum(shown.filter((r) => !leads.has(r.lead))),
    loading: rows === null && !failed,
    failed,
    empty: rows === null,
  };
}
