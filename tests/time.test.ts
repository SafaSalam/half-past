import { describe, expect, it } from 'vitest';
import { digital, phaseAt, snapTime, speakTime, startingTime } from '../src/lib/time';
import { isDark, lightAt } from '../src/lib/light';

describe('time', () => {
  it.each([[7.5, 'half past seven'], [12, 'noon'], [11.75, 'quarter to noon'], [12.25, 'quarter past noon'], [23.75, 'quarter to midnight'], [24, 'midnight'], [15, 'three o’clock']])(
    'says %d as %s', (t, s) => expect(speakTime(t)).toBe(s));
  it('writes digital time', () => {
    expect(digital(12)).toBe('12:00 pm');
    expect(digital(24)).toBe('12:00 am');
    expect(digital(19.25)).toBe('7:15 pm');
  });
  it('stays inside the day', () => { expect(snapTime(3)).toBe(6); expect(snapTime(99)).toBe(24); });
  it('changes menu on the hour', () => { expect(phaseAt(10.75)).toBe('morning'); expect(phaseAt(11)).toBe('midday'); expect(phaseAt(19)).toBe('night'); });
  it('starts at opening time when shut', () => {
    expect(startingTime(new Date(2026, 0, 1, 3))).toBe(7.5);
    expect(startingTime(new Date(2026, 0, 1, 22, 58))).toBe(7.5);
    expect(startingTime(new Date(2026, 0, 1, 14, 32))).toBe(14.5);
  });
});

describe('light', () => {
  it('moves the sun from left to right and swaps to the lamp at seven', () => {
    expect(lightAt(7).side).toBeLessThan(lightAt(12).side);
    expect(lightAt(12).side).toBeLessThan(lightAt(18).side);
    expect(lightAt(12.5).height).toBeGreaterThan(lightAt(8).height);
    expect(lightAt(18.75).lamp).toBe(0);
    expect(lightAt(19).lamp).toBe(1);
    expect([isDark(18.75), isDark(19)]).toEqual([false, true]);
  });
});
