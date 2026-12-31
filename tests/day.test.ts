import { describe, expect, it } from 'vitest';
import { ACTS, END, journey } from '../src/lib/day';
import { GLASS_ML, MENU, volume } from '../src/lib/drinks';

describe('the drink that follows the page', () => {
  it('offers one drink from each menu', () => {
    expect(ACTS.map((a) => a.phase)).toEqual(['morning', 'midday', 'afternoon', 'night']);
    for (const a of ACTS) expect(MENU[a.phase].items.map((i) => i.name.toLowerCase())).toContain(a.words.join(' ').toLowerCase());
  });
  it('never overfills a glass', () => { for (const a of ACTS) expect(volume(a.show) + (a.show.ice ? 60 : 0)).toBeLessThanOrEqual(GLASS_ML); });
  it('starts whole in the middle, moves aside, then bursts open in the middle', () => {
    expect(journey(0, true)).toMatchObject({ x: 0, open: 0, hero: 1 });
    expect(journey(1.4, true)).toMatchObject({ open: 0, hero: 0 }); expect(journey(1.4, true).x).toBeGreaterThan(0.4);
    expect(journey(3.5, true).x).toBeCloseTo(0); expect(journey(3.5, true).open).toBe(1);
  });
  it('leaves with the page at the end', () => { expect(journey(END, true).y).toBeGreaterThan(1.5); });
  it('stays centred on a narrow screen', () => { for (let t = 0; t < END; t += 0.1) expect(journey(t, false).x).toBe(0); });
});
