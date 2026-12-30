import { describe, expect, it } from 'vitest';
import { adjust, amount, GLASS_ML, itemPrice, MENU, nameDrink, room, toggleIce, volume, type Recipe } from '../src/lib/drinks';
import { addLine, changeQty, count, total } from '../src/lib/order';

const empty: Recipe = { pours: [], ice: false };

describe('drinks', () => {
  it('fits every menu drink in the glass and prices it', () => {
    for (const i of Object.values(MENU).flatMap((m) => m.items)) {
      if ('recipe' in i) { expect(room(i.recipe)).toBeGreaterThanOrEqual(0); expect(nameDrink(i.recipe)).toBe(i.name); }
      expect(itemPrice(i)).toBeGreaterThan(2);
    }
  });
  it('never overflows', () => {
    let r = empty;
    for (let i = 0; i < 40; i++) r = adjust(r, 'milk', 1);
    expect(volume(r)).toBe(GLASS_ML);
    expect(toggleIce(r)).toBe(r);
  });
  it('slides new pours under the foam', () => {
    const r = adjust(adjust(adjust(empty, 'espresso', 1), 'foam', 1), 'milk', 1);
    expect(r.pours.map(([p]) => p)).toEqual(['espresso', 'milk', 'foam']);
    expect(amount(adjust(r, 'milk', -1), 'milk')).toBe(0);
  });
  it('names what you made', () => {
    expect(nameDrink(empty)).toBe('An empty glass');
    expect(nameDrink({ pours: [['espresso', 30], ['milk', 30]], ice: false })).toBe('Cortado');
    expect(nameDrink({ pours: [['orange', 30], ['tonic', 30]], ice: true })).toBe('Your own iced blend');
  });
});

describe('order', () => {
  it('merges, totals and removes', () => {
    let o = addLine(addLine([], 'Bun', 3.9), 'Bun', 3.9);
    expect(o).toHaveLength(1); expect(count(o)).toBe(2); expect(total(o)).toBe(7.8);
    o = changeQty(o, 0, -2); expect(o).toEqual([]);
  });
});
