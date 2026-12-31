import type { Phase } from './time';

export const POURS = {
  chocolate: { label: 'Chocolate', color: '#3a1712', step: 15, per: 0.5 },
  turmeric: { label: 'Turmeric', color: '#e39a1c', step: 15, per: 0.4 },
  orange: { label: 'Orange juice', color: '#ff9418', step: 30, per: 0.3 },
  tonic: { label: 'Tonic', color: '#dcebe6', step: 30, per: 0.2 },
  water: { label: 'Water', color: '#8a5230', step: 30, per: 0 },
  milk: { label: 'Milk', color: '#f3dfc3', step: 30, per: 0.2 },
  espresso: { label: 'Espresso', color: '#3a2014', step: 30, per: 0.6 },
  foam: { label: 'Foam', color: '#fffaf0', step: 20, per: 0.1 },
} as const;
export type Pour = keyof typeof POURS;
/** Millilitres of each pour, listed from the bottom of the glass up. */
export type Recipe = { pours: [Pour, number][]; ice: boolean };
export type MenuItem = { id: string; name: string; note: string } & ({ recipe: Recipe } | { price: number });

export const GLASS_ML = 360;
const ICE_ML = 60;

const drink = (id: string, name: string, note: string, ice: boolean, ...pours: [Pour, number][]): MenuItem =>
  ({ id, name, note, recipe: { pours, ice } });
const food = (id: string, name: string, note: string, price: number): MenuItem => ({ id, name, note, price });

export const MENU: Record<Phase, { title: string; until: string; items: MenuItem[] }> = {
  morning: {
    title: 'Morning', until: 'Served until eleven', items: [
      drink('flat-white', 'Flat white', 'Two shots, steamed milk, a thin layer of foam', false, ['espresso', 60], ['milk', 120], ['foam', 20]),
      drink('cortado', 'Cortado', 'Equal parts espresso and milk', false, ['espresso', 60], ['milk', 60]),
      drink('long-black', 'Long black', 'Two shots over hot water', false, ['water', 150], ['espresso', 60]),
      food('bun', 'Cardamom bun', 'Baked here every morning', 3.9),
    ],
  },
  midday: {
    title: 'Midday', until: 'Served eleven until three', items: [
      drink('iced-latte', 'Iced latte', 'Two shots poured over cold milk', true, ['milk', 180], ['espresso', 60]),
      drink('espresso-tonic', 'Espresso tonic', 'Two shots over tonic and ice', true, ['tonic', 180], ['espresso', 60]),
      drink('sunrise', 'Orange espresso', 'Two shots over fresh orange juice', true, ['orange', 150], ['espresso', 60]),
      food('toastie', 'Cheddar toastie', 'Sourdough, pickled onion, mustard', 7.5),
    ],
  },
  afternoon: {
    title: 'Afternoon', until: 'Served three until seven', items: [
      drink('cappuccino', 'Cappuccino', 'Equal parts espresso, milk and foam', false, ['espresso', 60], ['milk', 60], ['foam', 60]),
      drink('mocha', 'Dark mocha', 'Two shots, dark chocolate, steamed milk', false, ['chocolate', 30], ['espresso', 60], ['milk', 150], ['foam', 20]),
      drink('latte', 'Latte', 'Two shots and plenty of steamed milk', false, ['espresso', 60], ['milk', 210], ['foam', 20]),
      food('honey-cake', 'Burnt honey cake', 'Eight thin layers with soured cream', 6.2),
    ],
  },
  night: {
    title: 'Night', until: 'Served seven until eleven, shots are decaf', items: [
      drink('hot-chocolate', 'Hot chocolate', 'Dark chocolate and steamed milk', false, ['chocolate', 60], ['milk', 180], ['foam', 40]),
      drink('golden-milk', 'Golden milk', 'Turmeric, ginger, black pepper', false, ['turmeric', 30], ['milk', 210], ['foam', 20]),
      drink('macchiato', 'Decaf macchiato', 'Two shots marked with foam', false, ['espresso', 60], ['foam', 20]),
      food('olive-cake', 'Olive oil cake', 'With lemon and sea salt', 5.8),
    ],
  },
};

export const volume = (r: Recipe) => r.pours.reduce((n, [, ml]) => n + ml, 0);
export const room = (r: Recipe) => GLASS_ML - volume(r) - (r.ice ? ICE_ML : 0);
export const amount = (r: Recipe, p: Pour) => r.pours.find(([q]) => q === p)?.[1] ?? 0;

/** Add or take away one step. A new pour goes on top, under any foam. Refuses to overflow the glass. */
export function adjust(r: Recipe, p: Pour, dir: 1 | -1): Recipe {
  const { step } = POURS[p];
  if (dir > 0 && room(r) < step) return r;
  const next = Math.max(0, amount(r, p) + dir * step);
  let pours = r.pours.map(([q, ml]): [Pour, number] => [q, q === p ? next : ml]).filter(([, ml]) => ml > 0);
  if (dir > 0 && !amount(r, p)) {
    const foam = p !== 'foam' && pours.at(-1)?.[0] === 'foam' ? pours.length - 1 : pours.length;
    pours = [...pours.slice(0, foam), [p, next], ...pours.slice(foam)];
  }
  return { ...r, pours };
}

export function toggleIce(r: Recipe): Recipe {
  return !r.ice && room(r) < ICE_ML ? r : { ...r, ice: !r.ice };
}

export function priceOf(r: Recipe): number {
  if (!r.pours.length) return 0;
  const sum = r.pours.reduce((n, [p, ml]) => n + (ml / POURS[p].step) * POURS[p].per, 1.9);
  return Math.round((sum + (r.ice ? 0.3 : 0)) * 10) / 10;
}
export const itemPrice = (i: MenuItem) => ('recipe' in i ? priceOf(i.recipe) : i.price);
export const money = (n: number) => `$${n.toFixed(2)}`;

/** Say what is in the glass, in the words a barista would use. */
export function nameDrink(r: Recipe): string {
  const ml = (p: Pour) => amount(r, p);
  const total = volume(r);
  if (!total) return r.ice ? 'A glass of ice' : 'An empty glass';
  const same = Object.values(MENU).flatMap((m) => m.items)
    .find((i) => 'recipe' in i && JSON.stringify(i.recipe) === JSON.stringify(r));
  if (same) return same.name;
  const iced = (s: string) => (r.ice ? `Iced ${s}` : s[0].toUpperCase() + s.slice(1));
  const odd = r.pours.filter(([p]) => ['orange', 'tonic', 'turmeric', 'chocolate'].includes(p)).length;
  if (odd > 1) return r.ice ? 'Your own iced blend' : 'Your own blend';
  const shots = ml('espresso') / 30;
  if (!shots) {
    if (ml('chocolate')) return iced(ml('milk') ? 'chocolate milk' : 'chocolate');
    if (ml('turmeric')) return iced('golden milk');
    if (ml('orange')) return iced('orange juice');
    if (ml('tonic')) return iced('tonic');
    if (ml('milk')) return iced(ml('foam') ? 'steamed milk' : 'milk');
    return ml('water') ? iced('water') : 'A glass of foam';
  }
  if (ml('chocolate')) return iced('mocha');
  if (ml('tonic')) return iced('espresso tonic');
  if (ml('orange')) return iced('orange espresso');
  if (ml('turmeric')) return iced('golden latte');
  const milk = ml('milk'), foam = ml('foam');
  if (!milk && !foam) return ml('water') ? iced('long black') : iced(shots > 2 ? `${shots}-shot espresso` : shots === 2 ? 'double espresso' : 'espresso');
  if (!milk) return iced('macchiato');
  if (foam >= milk * 0.6) return iced('cappuccino');
  const ratio = milk / ml('espresso');
  return iced(ratio <= 1.2 ? 'cortado' : ratio <= 2.2 ? 'flat white' : 'latte');
}
