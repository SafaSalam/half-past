import type { Phase } from './time';
import type { Recipe } from './drinks';

export type Piece = 'bean' | 'ice' | 'chocolate' | 'cinnamon';
export interface Act {
  phase: Phase;
  /** The two words either side of the glass. */
  words: [string, string];
  /** What the glass holds on screen: the menu's proportions in a fuller pour. */
  show: Recipe;
  /** Colour of the name printed on the glass. */
  print: string;
  top: 'foam' | 'ice' | 'cream';
  sauce?: string;
  pieces: Piece[];
  inside: [string, string][];
  /** What it looks like spilled, and the text colour that reads on it. */
  spilled: [string, string];
}

/** One signature drink for each menu of the day. */
export const ACTS: Act[] = [
  {
    phase: 'morning', words: ['Flat', 'white'], spilled: ['#d19d72', '#2b120b'], print: '#fff6e8', top: 'foam', pieces: ['bean'],
    show: { pours: [['espresso', 120], ['milk', 235]], ice: false },
    inside: [['A thin layer of foam', 'Steamed until it pours like paint.'], ['Whole beans', 'Ground for each cup, never before.'], ['Two shots', 'Pulled first, so the milk goes through them.']],
  },
  {
    phase: 'midday', words: ['Iced', 'latte'], spilled: ['#4a2919', '#fff1dc'], print: '#2b120b', top: 'ice', pieces: ['ice', 'bean'],
    show: { pours: [['milk', 190], ['espresso', 90]], ice: true },
    inside: [['Large ice', 'Big cubes melt slowly, so it stays strong.'], ['Whole beans', 'Ground for each cup, never before.'], ['Cold milk first', 'The shots go in last and sink through it.']],
  },
  {
    phase: 'afternoon', words: ['Dark', 'mocha'], spilled: ['#43190f', '#fff1dc'], print: '#fff6e8', top: 'cream', sauce: '#32120c', pieces: ['chocolate', 'bean'],
    show: { pours: [['chocolate', 90], ['espresso', 90], ['milk', 160]], ice: false },
    inside: [['Whipped cream', 'Added by hand, if you want it.'], ['Dark chocolate', 'Melted into the glass before anything else.'], ['Two shots', 'Poured over the chocolate while it’s warm.']],
  },
  {
    phase: 'night', words: ['Golden', 'milk'], spilled: ['#f2ac22', '#2b120b'], print: '#2b120b', top: 'cream', sauce: '#d98200', pieces: ['cinnamon'],
    show: { pours: [['turmeric', 90], ['milk', 250]], ice: false },
    inside: [['Whipped cream', 'Added by hand, if you want it.'], ['Cinnamon', 'Warmed in the milk, then taken out.'], ['Turmeric and ginger', 'No coffee, so it’s kind to a late night.']],
  },
];

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Lengths of the three scenes, in screens. The page's CSS uses the same numbers. */
export const STORY = 1, INSIDE = 2.6, RELEASE = 3.6, END = 4.6;

/**
 * Where the drink is for a scroll position in screens. x and y are shares of half the screen from its centre;
 * open runs from 0 (whole) to 1 (burst apart); hero fades the floating pieces of the first scene.
 */
export function journey(t: number, wide: boolean) {
  const aside = smooth(0.35, 1, t), back = smooth(2.05, 2.65, t), open = smooth(2.65, 3.3, t);
  const mix = (a: number, b: number, c: number) => (a + (b - a) * aside) + (c - b) * back;
  return {
    x: wide ? mix(0, 0.52, 0) : 0,
    y: (wide ? mix(0.05, 0, -0.42) : mix(-0.06, -0.42, -0.02)),
    size: wide ? mix(0.9, 0.98, 0.7) : mix(1, 0.86, 0.64),
    turn: (aside + back) * Math.PI * 2,
    open, hero: 1 - smooth(0.1, 0.7, t),
  };
}

export type Stop = 'menu' | 'make' | 'place' | 'art' | 'visit';
/** When each later section arrives and lets go, in screens. */
export type Stops = Record<Stop, [number, number]>;
const ORDER: Stop[] = ['menu', 'make', 'place', 'art', 'visit'];
type Spot = { x: number; y: number; size: number };
const WIDE: Record<Stop, Spot> = {
  menu: { x: 0.6, y: -0.04, size: 0.95 }, make: { x: -0.46, y: 0, size: 1.2 }, place: { x: 0, y: -0.42, size: 0.5 },
  art: { x: 0, y: 0.6, size: 0.52 }, visit: { x: 0.34, y: 0.4, size: 0.72 },
};
const TALL: Record<Stop, Spot> = {
  menu: { x: 0.52, y: 0.6, size: 0.42 }, make: { x: 0, y: 0.42, size: 0.72 }, place: { x: 0, y: -0.42, size: 0.52 },
  art: { x: 0.68, y: -0.16, size: 0.44 }, visit: { x: 0.36, y: 0.5, size: 0.62 },
};

/** The whole route: the opening scenes, then a place beside, in or over every section that follows. */
export function travel(t: number, stops: Stops, wide: boolean, cut: number) {
  const j = journey(t, wide), near = { menu: 0, make: 0, place: 0, art: 0, visit: 0 };
  let { x, y, size, turn } = j, left = RELEASE;
  for (const name of ORDER) {
    const [from, to] = stops[name], k = smooth(left, Math.max(left + 0.01, from), t), p = (wide ? WIDE : TALL)[name];
    const px = name === 'place' ? cut * 2 - 1 : p.x;
    // On a phone there is no room beside the list, so the glass scrolls off with the heading
    const py = p.y + (name === 'menu' && !wide ? Math.max(0, t - from) * 2 : 0);
    x += (px - x) * k; y += (py - y) * k; size += (p.size - size) * k; turn += k * Math.PI * 2;
    for (const n of ORDER) near[n] *= 1 - k;
    near[name] = k; left = to;
  }
  const spill = clamp((t - stops.visit[0]) / Math.max(0.01, stops.visit[1] - stops.visit[0]), 0, 1);
  return { x, y, size, turn, open: j.open * (1 - smooth(RELEASE, stops.menu[0] - 0.15, t)), hero: j.hero, near, spill };
}

/** The last act: how far the glass has tipped, how hard it pours, and how high the liquid stands (0 to 1). */
export const tipping = (s: number, wide: boolean) => ({
  tilt: smooth(0.04, 0.55, s) * 1.9, flow: smooth(0.13, 0.22, s) * (1 - smooth(0.56, 0.68, s)),
  level: smooth(0.16, 0.8, s) * (wide ? 0.67 : 0.8), fall: smooth(0.12, 0.36, s),
});
