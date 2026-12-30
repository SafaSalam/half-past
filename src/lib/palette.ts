export type RGB = [number, number, number];
export interface Mood {
  top: RGB; bottom: RGB; sun: RGB;
  /** Direct light, fill light, and how brightly the lamps burn (0 to 1). */
  key: number; fill: number; lamps: number;
}

export const INK_DARK = '#240a1f';
export const INK_LIGHT = '#fff6e6';

export const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;

const K: [number, string, string, string, number, number, number][] = [
  // hour, sky top, sky bottom, sun, key, fill, lamps
  [6, '#f59c8f', '#ffd2a8', '#ffb38a', 1.6, 0.55, 0.6],
  [7.5, '#ffa58c', '#ffe4b0', '#ffd0a0', 2.3, 0.7, 0.35],
  [8.25, '#c4c4ec', '#ffeacb', '#ffe6bd', 2.6, 0.75, 0.2],
  [9, '#7cc8e8', '#d6eef0', '#fff0cf', 2.8, 0.8, 0.1],
  [13, '#56b6e8', '#bfe6f2', '#ffffff', 3.2, 0.9, 0],
  [16.5, '#f2b04a', '#ffdf9a', '#ffd58a', 2.9, 0.75, 0.1],
  [18.75, '#ee7a55', '#f9b25e', '#ff9350', 2.3, 0.55, 0.5],
  // At seven the light drops and the lamps come on, in one step.
  [19, '#5a2560', '#a8345a', '#ff8f78', 1.2, 0.4, 0.9],
  [20.5, '#2a1c55', '#5a2d6b', '#cfd0ff', 0.9, 0.32, 1],
  [22, '#14123a', '#2c2460', '#c3ccff', 0.8, 0.28, 1],
  [24, '#0e0d2c', '#1f1b4c', '#b9c4ff', 0.7, 0.25, 1],
];

const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const mixRGB = (a: string, b: string, f: number): RGB => {
  const x = hex(a), y = hex(b);
  return [mix(x[0], y[0], f), mix(x[1], y[1], f), mix(x[2], y[2], f)];
};

export function moodAt(t: number): Mood {
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1];
  const f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  return {
    top: mixRGB(a[1], b[1], f), bottom: mixRGB(a[2], b[2], f), sun: mixRGB(a[3], b[3], f),
    key: mix(a[4], b[4], f), fill: mix(a[5], b[5], f), lamps: mix(a[6], b[6], f),
  };
}

export function luminance(c: RGB): number {
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Whichever ink reads better against both ends of the sky. */
export function inkFor(m: Mood): string {
  const worst = (h: string) => Math.min(contrast(hex(h), m.top), contrast(hex(h), m.bottom));
  return worst(INK_DARK) >= worst(INK_LIGHT) ? INK_DARK : INK_LIGHT;
}
