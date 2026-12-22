import type { Event } from './types';
import { push } from './push';
import { hubs } from './hubs';
import { site } from './site';

/**
 * Sample events — replace with real dates from the LA and OC hubs.
 * Network-tier events are the big ones everyone should know about.
 */
export const events: Event[] = [
  // ── Network: for everyone ──────────────────────────────────────
  {
    id: 'la-metro-gospel-push-2027',
    title: 'L.A. Metro Gospel Push 2027',
    type: 'push',
    tier: 'network',
    hub: 'la',
    // Runs over New Year: arrival and kick-off dinner Dec 30 at 6pm, through
    // dinner and celebration on Jan 2 (schedule from lapush2027.com).
    start: '2026-12-30T18:00:00-08:00',
    end: '2027-01-02T21:00:00-08:00',
    location: 'Buena Park and nearby cities',
    // Teams go out across the metro; everyone checks in here.
    venue: 'Neighbors and Nations',
    description: 'There is no better way to start a new year than with the people of God out sharing the only hope for the world. Free; please register.',
    registerUrl: '#',
    host: push.hosts.names.join(', '),
    // One link, kept in push.ts, so the hub page and this card always agree.
    signalUrl: push.signalUrl,
  },
  {
    // The id is shared with the standalone sign-up page, which writes to the
    // same roster. Changing it here splits the list in two.
    id: 'great-commission-training-2027',
    title: 'Great Commission Training',
    type: 'training',
    tier: 'network',
    hub: 'socal',
    // Saturday, Jan 23 2027, 9am to 2pm.
    start: '2027-01-23T09:00:00-08:00',
    end: '2027-01-23T14:00:00-08:00',
    // Swap in a venue from venues.ts once it is set, and the address follows.
    location: 'Location to be announced',
    description: 'You are invited to a day of training in the Great Commission: making disciples who make disciples.',
    registerUrl: '#',
  },
  {
    id: 'oc-mid-level-2027',
    title: 'Orange County Mid-Level',
    type: 'training',
    tier: 'network',
    hub: 'oc',
    // Friday and Saturday, Feb 19–20 2027.
    start: '2027-02-19T09:00:00-08:00',
    end: '2027-02-20T17:00:00-08:00',
    location: 'Orange County',
    description: 'Two-day intensive for practitioners past the 4 Fields, taking a stream toward generations.',
    registerUrl: '#',
  },

  // ── Hub: open to a hub ─────────────────────────────────────────
  {
    id: 'socal-prayer-oct',
    title: 'SoCal Prayer Night',
    type: 'prayer',
    tier: 'hub',
    hub: 'socal',
    start: '2026-10-14T20:00:00-07:00',
    end: '2026-10-14T21:00:00-07:00',
    location: 'Zoom',
    description: 'Both hubs together, praying for laborers and for the lost.',
    online: true,
    registerUrl: '#',
  },
  {
    id: 'oc-411-oct',
    title: '411 Training',
    type: 'training',
    tier: 'hub',
    hub: 'oc',
    start: '2026-10-03T09:00:00-07:00',
    end: '2026-10-03T12:00:00-07:00',
    location: 'Host home — sent on registration',
    city: 'Santa Ana',
    description: 'Your first step. Leave with a 100 List, a testimony, and a gospel tool.',
    registerUrl: '#',
  },
  {
    id: 'la-ioi-oct',
    title: 'Iron on Iron',
    type: 'gathering',
    tier: 'hub',
    hub: 'la',
    start: '2026-10-08T19:00:00-07:00',
    end: '2026-10-08T21:00:00-07:00',
    location: 'Shared with practitioners',
    city: 'Los Angeles',
    description: 'Bring your generational map and church circles.',
  },
  {
    id: 'la-4f-nov',
    title: '4 Fields Training',
    type: 'training',
    tier: 'hub',
    hub: 'la',
    start: '2026-11-06T09:00:00-08:00',
    end: '2026-11-07T17:00:00-08:00',
    location: 'Host church — details on registration',
    city: 'Pasadena',
    description: 'Two days, all Four Fields.',
    registerUrl: '#',
  },
  {
    id: 'oc-walk-nov',
    title: 'Prayer Walk',
    type: 'outreach',
    tier: 'hub',
    hub: 'oc',
    start: '2026-11-14T10:00:00-08:00',
    end: '2026-11-14T12:00:00-08:00',
    location: 'Asian Garden Mall',
    city: 'Westminster',
    description: 'Little Saigon, then lunch.',
  },
  {
    id: 'oc-ioi-nov',
    title: 'Iron on Iron',
    type: 'gathering',
    tier: 'hub',
    hub: 'oc',
    start: '2026-11-19T19:00:00-08:00',
    end: '2026-11-19T21:00:00-08:00',
    location: 'Shared with practitioners',
    city: 'Irvine',
    description: 'Bring your generational map and church circles.',
  },

  // ── Group: contained ───────────────────────────────────────────
  {
    id: 'sa-leaders-oct',
    title: 'Santa Ana leaders huddle',
    type: 'gathering',
    tier: 'group',
    hub: 'oc',
    start: '2026-10-21T19:00:00-07:00',
    end: '2026-10-21T20:30:00-07:00',
    location: 'Host home',
    city: 'Santa Ana',
    audience: 'Santa Ana group leaders',
    description: 'Monthly check-in for leaders of Santa Ana groups.',
  },
  {
    id: 'sgv-3thirds-oct',
    title: 'SGV 3/3rds group',
    type: 'gathering',
    tier: 'group',
    hub: 'la',
    start: '2026-10-16T19:00:00-07:00',
    end: '2026-10-16T20:30:00-07:00',
    location: 'Host home',
    city: 'El Monte',
    audience: 'SGV practitioners',
    description: 'Weekly 3/3rds. Newcomers by invitation.',
  },
];

export const upcomingEvents = (now = new Date()) =>
  events.filter((e) => new Date(e.end ?? e.start) >= now).sort((a, b) => +new Date(a.start) - +new Date(b.start));

export const featuredEvents = (now = new Date()) => upcomingEvents(now).filter((e) => e.tier === 'network');

/** Who is putting it on: the named host, or the hub it belongs to. */
export const hostFor = (e: Event) =>
  e.host ?? (e.hub === 'socal' ? site.name : (hubs.find((h) => h.id === e.hub)?.name ?? site.name));
