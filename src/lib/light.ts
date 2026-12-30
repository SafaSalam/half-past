export type RGB = [number, number, number];
/** How the room is lit at a given hour. */
export interface Light {
  /** Where the sun stands: -1 is low on the left, 1 is low on the right. */
  side: number;
  /** Height of the sun, 0 to 1. */
  height: number;
  sun: RGB; sunPower: number;
  room: RGB; roomPower: number;
  lamp: number;
}

export const isDark = (t: number) => t >= 19;
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

// hour, sun colour, sun power, room colour, room power, lamp power
const KEYS: [number, string, number, string, number, number][] = [
  [6, '#ffb48a', 2.2, '#e6dfe6', 0.75, 0],
  [8.5, '#ffd9ae', 4.2, '#eef0f2', 0.95, 0],
  [12.5, '#fff4e2', 4.8, '#f3f7f8', 1.1, 0],
  [16.5, '#ffd193', 4.4, '#f4ecdf', 0.95, 0],
  [18.75, '#ff9d5c', 3.4, '#ecd9d2', 0.72, 0],
  // At seven the lamp takes over from the window.
  [19, '#8fa0d8', 0.1, '#6c789c', 0.1, 1],
  [24, '#7f90cc', 0.08, '#66709a', 0.1, 0.9],
];

export function lightAt(t: number): Light {
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const blend = (x: string, y: string) => { const p = rgb(x), q = rgb(y); return p.map((v, k) => mix(v, q[k], f)) as RGB; };
  const day = Math.min(1, Math.max(0, (t - 6) / 13));
  return {
    side: day * 2 - 1, height: Math.sin(Math.PI * Math.min(0.96, Math.max(0.06, day))),
    sun: blend(a[1], b[1]), sunPower: mix(a[2], b[2], f), room: blend(a[3], b[3]), roomPower: mix(a[4], b[4], f), lamp: mix(a[5], b[5], f),
  };
}
