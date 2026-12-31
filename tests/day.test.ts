import { describe, expect, it } from 'vitest';
import { ACTS, END, journey, tipping, travel, type Stops } from '../src/lib/day';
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
  it('stays centred on a narrow screen', () => { for (let t = 0; t < END; t += 0.1) expect(journey(t, false).x).toBe(0); });
  const stops: Stops = { menu: [4.6, 5.2], make: [6.2, 6.2], place: [7.2, 7.8], art: [8.8, 8.8], visit: [9.8, 11] };
  it('visits every section and closes up again on the way', () => {
    for (const n of ['menu', 'make', 'place', 'art', 'visit'] as const) { const p = travel(stops[n][0], stops, true, 0.5); expect(p.near[n]).toBeCloseTo(1); expect(p.open).toBe(0); }
    expect(travel(7.5, stops, true, 0.9).x).toBeCloseTo(0.8);
  });
  it('moves without jumps', () => {
    for (let t = 0; t < 11; t += 0.02) { const a = travel(t, stops, true, 0.5), b = travel(t + 0.02, stops, true, 0.5); expect(Math.abs(b.x - a.x) + Math.abs(b.y - a.y)).toBeLessThan(0.12); }
  });
  it('spills only at the very end', () => {
    expect(travel(9.8, stops, true, 0.5).spill).toBe(0); expect(travel(11, stops, true, 0.5).spill).toBe(1);
    expect(tipping(0, true)).toEqual({ tilt: 0, flow: 0, level: 0, fall: 0 }); expect(tipping(1, true).level).toBeCloseTo(0.67); expect(tipping(1, true).flow).toBe(0);
  });
});
