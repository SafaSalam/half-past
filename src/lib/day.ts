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
}

/** One signature drink for each menu of the day. */
export const ACTS: Act[] = [
  {
    phase: 'morning', words: ['Flat', 'white'], print: '#fff6e8', top: 'foam', pieces: ['bean'],
    show: { pours: [['espresso', 120], ['milk', 235]], ice: false },
    inside: [['A thin layer of foam', 'Steamed until it pours like paint.'], ['Whole beans', 'Ground for each cup, never before.'], ['Two shots', 'Pulled first, so the milk goes through them.']],
  },
  {
    phase: 'midday', words: ['Iced', 'latte'], print: '#2b120b', top: 'ice', pieces: ['ice', 'bean'],
    show: { pours: [['milk', 190], ['espresso', 90]], ice: true },
    inside: [['Large ice', 'Big cubes melt slowly, so it stays strong.'], ['Whole beans', 'Ground for each cup, never before.'], ['Cold milk first', 'The shots go in last and sink through it.']],
  },
  {
    phase: 'afternoon', words: ['Dark', 'mocha'], print: '#fff6e8', top: 'cream', sauce: '#32120c', pieces: ['chocolate', 'bean'],
    show: { pours: [['chocolate', 90], ['espresso', 90], ['milk', 160]], ice: false },
    inside: [['Whipped cream', 'Added by hand, if you want it.'], ['Dark chocolate', 'Melted into the glass before anything else.'], ['Two shots', 'Poured over the chocolate while it’s warm.']],
  },
  {
    phase: 'night', words: ['Golden', 'milk'], print: '#2b120b', top: 'cream', sauce: '#d98200', pieces: ['cinnamon'],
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
    y: (wide ? mix(0.05, 0, -0.42) : mix(-0.06, -0.42, -0.02)) + Math.max(0, t - RELEASE) * 2,
    size: wide ? mix(0.9, 0.98, 0.7) : mix(1, 0.86, 0.64),
    turn: (aside + back) * Math.PI * 2,
    open, hero: 1 - smooth(0.1, 0.7, t),
  };
}
