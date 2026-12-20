import type { RegionId } from './pray/plan';

/**
 * The L.A. Metro Gospel Push — the network's central event.
 *
 * Everything on the /push page reads from here. The wording, schedule, hosts,
 * lodging note and FAQ come from lapush2027.com, so keep the two in step.
 */

export interface ScheduleBlock {
  /** As people say it, e.g. "9:00am". Leave out for a block that just follows the one before. Blocks are shown in the order written. */
  time?: string;
  title: string;
  detail?: string;
  /** Where it happens, when it differs from the day's base location. */
  place?: string;
  kind: 'gather' | 'train' | 'field' | 'meal' | 'pray' | 'debrief' | 'rest' | 'celebrate';
}

export interface ScheduleDay {
  /** YYYY-MM-DD, Pacific. Must match a day of the event's date range. */
  date: string;
  title: string;
  summary?: string;
  place?: string;
  blocks: ScheduleBlock[];
}

export const PUSH_EVENT_ID = 'la-metro-gospel-push-2027';

/**
 * Reports filed on any day outside the push. The tracker is open all year:
 * a report dated during the push counts toward the push, any other day toward
 * the network's ongoing work.
 */
export const FIELD_EVENT_ID = 'npl-field';

export const push = {
  eventId: PUSH_EVENT_ID,
  name: 'L.A. Metro Gospel Push',
  year: '2027',
  tagline: 'There is no better way to start a new year than with the people of God out sharing the only hope for the world!',

  /** Paste the Signal group invite link here to switch the button on. */
  signalUrl: '',
  /** Optional: a printed or downloadable field guide. */
  guideUrl: '',

  schedule: [
    {
      date: '2026-12-30',
      title: 'December 30',
      blocks: [
        { time: '6:00pm', title: 'Dinner', kind: 'meal' },
        { title: 'Worship', kind: 'gather' },
        { title: 'Vision', kind: 'gather' },
        { time: '9:00pm', title: 'End', kind: 'rest' },
      ],
    },
    {
      date: '2026-12-31',
      title: 'December 31',
      blocks: [
        { time: '9:00am', title: 'Worship', kind: 'gather' },
        { title: 'Group time', kind: 'train' },
        { time: '12:00pm', title: 'Go!', kind: 'field' },
      ],
    },
    {
      date: '2027-01-01',
      title: 'January 1',
      blocks: [
        { time: '9:00am', title: 'Worship', kind: 'gather' },
        { title: 'Group time', kind: 'train' },
        { time: '12:00pm', title: 'Go!', kind: 'field' },
      ],
    },
    {
      date: '2027-01-02',
      title: 'January 2',
      blocks: [
        { time: '9:00am', title: 'Worship', kind: 'gather' },
        { title: 'Group time', kind: 'train' },
        { time: '12:00pm', title: 'Go!', kind: 'field' },
        { time: '6:00pm', title: 'Dinner and celebration', kind: 'celebrate' },
      ],
    },
  ] satisfies ScheduleDay[],

  /** What is a PUSH? */
  what: {
    lead: 'A PUSH is a group of laborers assembling in a place to find where God is at work in the city.',
    focus: [
      {
        letter: 'P',
        word: 'Prayer',
        text: 'Scheduled and guided times of prayer will be given beforehand to hear from God and ask Him for what He told us to ask for: His reign and rule on Earth as it is in Heaven!',
      },
      {
        letter: 'U',
        word: 'Unity',
        text: 'We will come together as a team to be trained, go, make disciples, eat together and celebrate together!',
      },
      {
        letter: 'S',
        word: 'Share',
        text: 'We will sow the seed of the word by sharing stories and the gospel to find where God is at work.',
      },
      {
        letter: 'H',
        word: 'Houses of Peace',
        text: 'As we follow Jesus’ strategy from Luke 10, we will be looking for “houses of peace” (families, networks, communities) that welcome the messenger, message, and mission.',
      },
    ],
  },

  hosts: {
    lead: 'Local church planters in the region, represented by multiple churches and organizations, including:',
    names: ['Neighbors and Nations Church', 'e3 Partners', 'NoPlaceLeft'],
    more: 'And more.',
  },

  /**
   * Prayer hours: people take a one-hour slot on a push day and commit to pray
   * then, so prayer covers the whole push around the clock. The days are the
   * schedule's days; `hours` lists which hours of each day are offered (0–23,
   * Pacific). `goal` is how many people each hour hopes for.
   */
  prayer: {
    title: 'Cover the push in prayer.',
    lead: 'Take one hour during the push to pray for the teams and the city, from wherever you are. Pick a day and an hour, add your first name, and commit.',
    hours: Array.from({ length: 24 }, (_, i) => i),
    goal: 2,
    guide: [
      'Thank God for the people of Los Angeles and Orange County.',
      'Ask the Lord of the harvest to send out workers (Luke 10:2).',
      'Pray for the teams in the field: boldness, clarity and protection.',
      'Ask God to lead the teams to houses of peace.',
      'Pray for the people who heard the gospel to follow Jesus.',
    ],
  },

  stay: [
    'There are hotels and Airbnbs within a 3-mile radius of Neighbors and Nations (6575 Crescent Ave, Buena Park, CA 90620).',
    'Or stay with a friend!',
  ],

  faq: [
    { q: 'Is there a cost?', a: "No! It's a free event, but we need you to register." },
    { q: 'Can I bring my kids?', a: "Yes, but there won't be childcare." },
    {
      q: 'Can I come to only part of it?',
      a: 'Yes, but the training is progressive, so you will miss key parts of what you need if you are unsure how to engage with the gospel and follow up.',
    },
    { q: 'Can I bring whoever?', a: 'Yes, but please register so we can plan for food.' },
    {
      q: 'Will rides be provided?',
      a: "No, we won't be providing rides. Please plan your own way to Neighbors and Nations and around the city each day, or carpool with your team.",
    },
  ],
} as const;

export const blockKindLabel: Record<ScheduleBlock['kind'], string> = {
  gather: 'Gather',
  train: 'Training',
  field: 'In the field',
  meal: 'Meal',
  pray: 'Prayer',
  debrief: 'Debrief',
  rest: 'Rest',
  celebrate: 'Celebration',
};

/**
 * Follow-ups from the field. A team logs the people who want to keep going —
 * a phone number first — plus, if they kept count, how many red, yellow and
 * green lights they found, and the region they were in. There is no database:
 * Send opens an email to `sendTo` with everything written out.
 *
 * This first version is for the L.A. push. Edit the regions to match how the
 * teams are actually sent out; "Other" stays last as a catch-all.
 */
export const followUp = {
  /** Where follow-ups go. Send opens the phone's email app addressed here. */
  sendTo: 'la@nplsocal.net',
  regions: [
    'Central & Downtown LA',
    'Westside & South Bay',
    'San Fernando Valley',
    'San Gabriel Valley',
    'South LA & Gateway Cities',
    'Long Beach',
    'Antelope & Santa Clarita Valleys',
    'North OC (Buena Park, Fullerton, Anaheim)',
    'Central & West OC',
    'Other',
  ],
  wants: ['Bible study', 'Learn to share the gospel', 'Prayer', 'Join a group', 'Something else'],
  lights: [
    { key: 'red', label: 'Red lights', hint: 'Not interested right now' },
    { key: 'yellow', label: 'Yellow lights', hint: 'Open, curious, not ready yet' },
    { key: 'green', label: 'Green lights', hint: 'Wants to meet again' },
  ],
} as const;

export type LightKey = (typeof followUp.lights)[number]['key'];

/**
 * Where teams go out, for the map on the Push page.
 *
 * `areas` ties each region above to the ZIP-code regions of the Pray map
 * (src/content/pray/plan.ts), so the map can colour exactly those ZIP codes.
 *
 * `spots` are specific outreach locations: a park, a street, a shopping
 * center. Each appears as a pin in its region. Empty until the hosts settle
 * them; add one object per place, e.g.
 *   { name: 'MacArthur Park', region: 'Central & Downtown LA', lat: 34.0594, lon: -118.2774,
 *     days: ['2026-12-31'], note: 'Meet at the boathouse' }
 */
export interface OutreachSpot {
  name: string;
  /** One of followUp.regions. */
  region: string;
  lat: number;
  lon: number;
  /** YYYY-MM-DD push days this spot is used. Leave out for every day. */
  days?: string[];
  note?: string;
}

export const outreach: {
  areas: Record<string, RegionId[]>;
  base: { name: string; address: string; lat: number; lon: number };
  spots: OutreachSpot[];
} = {
  areas: {
    'Central & Downtown LA': ['central'],
    'Westside & South Bay': ['west'],
    'San Fernando Valley': ['sfv'],
    'San Gabriel Valley': ['sgv'],
    'South LA & Gateway Cities': ['south'],
    'Long Beach': ['lb'],
    'Antelope & Santa Clarita Valleys': ['av'],
    'North OC (Buena Park, Fullerton, Anaheim)': ['noc'],
    'Central & West OC': ['coc', 'woc'],
  },
  // Where every team checks in and is sent out from.
  base: { name: 'Neighbors and Nations', address: '6575 Crescent Ave, Buena Park, CA 90620', lat: 33.8491, lon: -118.0197 },
  spots: [],
};

/**
 * The teams for the push: who leads each one and where they are going. Shown
 * on the Push page as a list and, when a team has coordinates, as a pin on the
 * map. Reports in the tracker can be filed under a team with one tap.
 *
 * Add one object per team, e.g.
 *   { lead: 'Jordan', region: 'Long Beach', where: 'Downtown Long Beach, Pine Ave',
 *     days: ['2026-12-31', '2027-01-01'], lat: 33.7701, lon: -118.1937 }
 */
export interface PushTeam {
  /** The team lead, as people know them. */
  lead: string;
  /** One of followUp.regions. */
  region: string;
  /** Where the team goes: a neighborhood, street, park or campus. */
  where: string;
  /** YYYY-MM-DD push days. Leave out for every day. */
  days?: string[];
  /** Optional: puts a pin on the map. */
  lat?: number;
  lon?: number;
  note?: string;
}

export const teams: PushTeam[] = [];

/** How a team is named in the tracker and on the map. */
export const teamLabel = (t: PushTeam) => `${t.lead} · ${t.where}`;
