/** Hours run 6 to 24, where 24 is midnight. */
export const DAY_START = 6;
export const DAY_END = 24;
export const OPENS = 7;
export const CLOSES = 23;

export type Phase = 'morning' | 'midday' | 'afternoon' | 'night';

const WORDS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];

export const clampTime = (t: number) => Math.min(DAY_END, Math.max(DAY_START, t));
export const snapTime = (t: number) => clampTime(Math.round(t * 4) / 4);
export const isOpen = (t: number) => t >= OPENS && t < CLOSES;

export function phaseAt(t: number): Phase {
  if (t < 11) return 'morning';
  if (t < 15) return 'midday';
  if (t < 19) return 'afternoon';
  return 'night';
}

function hourWord(h: number): string {
  if (h === 12) return 'noon';
  if (h === 24) return 'midnight';
  return WORDS[h % 12];
}

/** 7.5 becomes "half past seven". */
export function speakTime(t: number): string {
  const s = snapTime(t);
  const h = Math.floor(s);
  const q = (s - h) * 4;
  if (q === 0) return h % 12 === 0 ? hourWord(h) : `${WORDS[h % 12]} o’clock`;
  if (q === 1) return `quarter past ${hourWord(h)}`;
  if (q === 2) return `half past ${hourWord(h)}`;
  return `quarter to ${hourWord(h + 1)}`;
}

export function digital(t: number): string {
  const s = snapTime(t);
  const h = Math.floor(s) % 24;
  const m = Math.round((s % 1) * 60);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Start at the visitor's own time, or at half past seven if the café would be shut. */
export function startingTime(now: Date): number {
  const t = snapTime(now.getHours() + now.getMinutes() / 60);
  return isOpen(now.getHours()) && isOpen(t) ? t : 7.5;
}
