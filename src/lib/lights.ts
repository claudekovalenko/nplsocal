/**
 * The tracker counts lights: how each person a team talked with responded.
 * Red: not interested right now. Yellow: open, not ready yet. Green: wants to meet again.
 */
export const LIGHTS = [
  { key: 'red', label: 'Red light', plural: 'Red lights', hint: 'Not interested right now', dot: 'bg-red-500' },
  { key: 'yellow', label: 'Yellow light', plural: 'Yellow lights', hint: 'Open, not ready yet', dot: 'bg-yellow-400' },
  { key: 'green', label: 'Green light', plural: 'Green lights', hint: 'Wants to meet again', dot: 'bg-green-500' },
] as const;
