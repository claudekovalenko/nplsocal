/**
 * The tracker counts lights: how each person a team talked with responded.
 * Red: not interested right now. Yellow: open, not ready yet. Green: wants to meet again.
 */
export const LIGHTS = [
  { key: 'red', label: 'Red light', plural: 'Red lights', hint: 'Not interested right now', dot: 'bg-red-500' },
  { key: 'yellow', label: 'Yellow light', plural: 'Yellow lights', hint: 'Open, not ready yet', dot: 'bg-yellow-400' },
  { key: 'green', label: 'Green light', plural: 'Green lights', hint: 'Wants to meet again', dot: 'bg-green-500' },
] as const;

/** The other things a team counts, next to the lights. */
export const EXTRAS = [
  { key: 'gospelShared', label: 'Gospel shared', hint: 'Times you shared the gospel' },
  { key: 'prayers', label: 'Prayers', hint: 'People you prayed with' },
] as const;

/** Every live total, in the order the tracker shows them. */
export const TOTALS = [
  { key: 'red', label: 'Red', dot: 'bg-red-500' },
  { key: 'yellow', label: 'Yellow', dot: 'bg-yellow-400' },
  { key: 'green', label: 'Green', dot: 'bg-green-500' },
  { key: 'gospelShared', label: 'Gospel shared', dot: '' },
  { key: 'prayers', label: 'Prayers', dot: '' },
  { key: 'followups', label: 'Follow-ups', dot: '' },
] as const;
