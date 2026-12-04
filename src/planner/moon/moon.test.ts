import * as Astronomy from 'astronomy-engine';
import { moonSeparation } from '../astro';
import type { Site } from '../astro';
import { tonightsNight } from '../plan';
import {
  MOON_NIGHT_WARN_PERCENT,
  MOON_NIGHT_WARN_UP_SHARE,
  MOON_TARGET_WARN_PERCENT,
  MOON_TARGET_WARN_SEPARATION_DEG,
  moonNightVerdict,
  moonOnNight,
  moonTargetVerdict,
} from './index';

/*
 * Reference values: US Naval Observatory, Astronomical Applications API, read 2026-12-04.
 *   https://aa.usno.navy.mil/api/rstt/oneday?date=2026-11-16&coords=33.45,-112.07&tz=-7  (one call per date)
 *   https://aa.usno.navy.mil/api/moon/phases/date?date=2026-11-01&nump=8
 * Times below are Phoenix civil time (MST, UTC-7). USNO gives whole minutes; rise and set must be within 2 minutes.
 * USNO's illuminated percent is one value per day, so a midnight value is checked against the mean of the two days
 * either side, within 3 points.
 */
const PHOENIX: Site = { latitude: 33.45, longitude: -112.07 };
const ZONE = 'America/Phoenix';
const on = (date: string, targets: { id: string; raHours: number; decDeg: number }[] = []) =>
  moonOnNight({ site: PHOENIX, date, timeZone: ZONE, targets });
/** A November 2026 Phoenix civil time as an instant; day 17 hour 0 is the midnight that ends the 16th. */
const mst = (day: number, hour: number, minute: number): number => Date.UTC(2026, 10, day, hour + 7, minute);
const minutesOff = (got: Date | null, want: number): number => Math.abs((got as Date).getTime() - want) / 60000;

describe('moonrise and moonset inside the night (USNO)', () => {
  it('2026-11-16: sets 23:44, and the rise at 12:49 that day is not reported', () => {
    const m = on('2026-11-16');
    expect(minutesOff(m.set, mst(16, 23, 44))).toBeLessThanOrEqual(2);
    expect(m.rise).toBeNull();
  });

  it('2026-11-17: sets 00:42 after midnight', () => {
    const m = on('2026-11-17');
    expect(minutesOff(m.set, mst(18, 0, 42))).toBeLessThanOrEqual(2);
    expect(m.rise).toBeNull();
  });

  it('2026-11-01: rises 00:09 after midnight, and neither day’s afternoon set is reported', () => {
    const m = on('2026-11-01');
    expect(minutesOff(m.rise, mst(2, 0, 9))).toBeLessThanOrEqual(2);
    expect(m.set).toBeNull();
  });

  it('2026-11-09, new Moon: set 17:31 and next rise 08:25 are outside the night, so neither is given and the Moon is never up', () => {
    const m = on('2026-11-09');
    expect(m.rise).toBeNull();
    expect(m.set).toBeNull();
    expect(m.upHours).toBe(0);
    expect(m.upShare).toBe(0);
  });

  it('2026-11-24, full Moon: rise 17:19 and set 08:35 are outside the night, and the Moon is up all of it', () => {
    const m = on('2026-11-24');
    expect(m.rise).toBeNull();
    expect(m.set).toBeNull();
    expect(m.upShare).toBe(1);
    expect(m.upHours).toBeCloseTo(m.darkHours as number, 6);
  });

  it('shares the dark hours up to the set time, or from the rise time', () => {
    const night = tonightsNight(PHOENIX, '2026-11-16', ZONE);
    const dusk = (night.start as Date).getTime();
    const dawn = (night.end as Date).getTime();
    const setting = on('2026-11-16');
    expect(setting.darkHours).toBeCloseTo((dawn - dusk) / 3600000, 6);
    expect(setting.upHours).toBeCloseTo(((setting.set as Date).getTime() - dusk) / 3600000, 6);
    expect(setting.upShare).toBeCloseTo((setting.upHours as number) / (setting.darkHours as number), 6);

    const rising = on('2026-11-01');
    const end = (tonightsNight(PHOENIX, '2026-11-01', ZONE).end as Date).getTime();
    expect(rising.upHours).toBeCloseTo((end - (rising.rise as Date).getTime()) / 3600000, 6);
  });
});

describe('phase and illuminated percent (USNO)', () => {
  it.each([
    ['2026-11-01', 'Last quarter', (51 + 40) / 2],
    ['2026-11-09', 'New', (0 + 2) / 2],
    ['2026-11-16', 'First quarter', (43 + 53) / 2],
    ['2026-11-24', 'Full', (100 + 98) / 2],
    // 18 h after USNO's last quarter (12-01 06:08): still inside the planner's 45-degree "Last quarter" bin.
    ['2026-12-01', 'Last quarter', (44 + 34) / 2],
    ['2026-12-02', 'Waning crescent', null],
  ])('%s is %s', (date, name, percent) => {
    const m = on(date);
    expect(m.phaseName).toBe(name);
    if (percent !== null) expect(Math.abs(m.illuminatedPercent - percent)).toBeLessThanOrEqual(3);
  });
});

describe('night verdict', () => {
  const P = MOON_NIGHT_WARN_PERCENT;
  const S = MOON_NIGHT_WARN_UP_SHARE;

  it('has the thresholds 50% lit and half the dark hours', () => {
    expect([P, S]).toEqual([50, 0.5]);
  });

  it('warns at both thresholds, with the percent lit, the share up and the dark hours', () => {
    expect(moonNightVerdict(50, 5, 10)).toEqual({ verdict: 'warn', reason: 'Moon 50% lit, up 50% of the 10.0 dark hours.' });
  });

  it('is fine just under the lit threshold', () => {
    expect(moonNightVerdict(49.99, 10, 10)).toEqual({ verdict: 'fine', reason: null });
  });

  it('is fine just under the up threshold', () => {
    expect(moonNightVerdict(100, 4.99, 10)).toEqual({ verdict: 'fine', reason: null });
  });

  it('applies to real nights: 11-17 and 11-24 warn; 11-09 (new) and 11-16 (under half lit) are fine', () => {
    expect(on('2026-11-17').verdict).toBe('warn');
    const full = on('2026-11-24');
    expect(full.verdict).toBe('warn');
    expect(full.reason).toBe(`Moon ${Math.round(full.illuminatedPercent)}% lit, up 100% of the ${(full.darkHours as number).toFixed(1)} dark hours.`);
    expect(on('2026-11-09')).toMatchObject({ verdict: 'fine', reason: null });
    expect(on('2026-11-16')).toMatchObject({ verdict: 'fine', reason: null });
  });
});

describe('night warn sentence', () => {
  const said = (upHours: number, darkHours: number) => moonNightVerdict(70, upHours, darkHours).reason;

  it('never reads under half on a warned night (Phoenix 2026-08-21: up 3.9489 of 7.8615 h)', () => {
    expect(said(3.9489, 7.8615)).toBe('Moon 70% lit, up 50% of the 7.9 dark hours.');
  });

  it.each([
    [0.01, 'Moon 70% lit, up 100% of a dark window under 2 minutes long.'],
    [0.018, 'Moon 70% lit, up 100% of a dark window under 2 minutes long.'],
    [0.025, 'Moon 70% lit, up 100% of the 2 dark minutes.'],
    [0.047, 'Moon 70% lit, up 100% of the 3 dark minutes.'],
    [0.5, 'Moon 70% lit, up 100% of the 30 dark minutes.'],
    // 59.4 minutes stays in minutes; 59.52 would round to 60, so it is given in hours.
    [0.99, 'Moon 70% lit, up 100% of the 59 dark minutes.'],
    [0.992, 'Moon 70% lit, up 100% of the 1.0 dark hours.'],
    [1, 'Moon 70% lit, up 100% of the 1.0 dark hours.'],
    [1.01, 'Moon 70% lit, up 100% of the 1.0 dark hours.'],
  ])('a dark window of %s h reads sensibly', (hours, sentence) => {
    expect(said(hours, hours)).toBe(sentence);
  });

  it('agrees with the verdict for dark windows from 0.01 to 14 h, at and just above half', () => {
    const wrong: string[] = [];
    for (let i = 10; i <= 14000; i++) {
      const dark = i / 1000;
      for (const share of [0.5, 0.500001, 0.5023, 0.51, 1]) {
        const up = dark * share;
        const reason = said(up, dark) as string;
        const m = /^Moon 70% lit, up (\d+)% of (?:the (\d+) dark (minutes)|the (\d+\.\d) dark (hours)|a dark window under (2) minutes long)\.$/.exec(reason);
        const percent = Number(m?.[1]);
        let lengthOk = false;
        if (m?.[3]) lengthOk = Number(m[2]) >= 2 && Number(m[2]) < 60 && Math.abs(Number(m[2]) - dark * 60) <= 0.5;
        else if (m?.[5]) lengthOk = Number(m[4]) >= 1 && Math.abs(Number(m[4]) - dark) <= 0.05 + 1e-9;
        else if (m?.[6]) lengthOk = dark * 60 < 2;
        // The percent reaches half, and never claims more than the true share.
        if (!lengthOk || percent < 50 || percent > (up / dark) * 100) wrong.push(`${up} of ${dark}: ${reason}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});

describe('two rises or two sets in one night', () => {
  afterEach(() => jest.restoreAllMocks());

  // No real night with two of one kind was found, so the almanac search is stubbed.
  it('gives the first rise and the first set', () => {
    const dusk = (tonightsNight(PHOENIX, '2026-11-24', ZONE).start as Date).getTime();
    const at = (hours: number) => new Date(dusk + hours * 3600000);
    const events: Record<number, Date[]> = { 1: [at(1), at(5)], [-1]: [at(3), at(7)] };
    jest.spyOn(Astronomy, 'SearchRiseSet').mockImplementation((_body, _observer, direction, from) => {
      const next = events[direction].find((t) => t >= (from as Date));
      return next ? Astronomy.MakeTime(next) : null;
    });
    const m = on('2026-11-24');
    expect(m.rise).toEqual(at(1));
    expect(m.set).toEqual(at(3));
    expect(m.upHours).toBeCloseTo(4, 6);
  });
});

describe('target verdict', () => {
  const P = MOON_TARGET_WARN_PERCENT;
  const D = MOON_TARGET_WARN_SEPARATION_DEG;

  it('has the thresholds 25% lit and 40 degrees', () => {
    expect([P, D]).toEqual([25, 40]);
  });

  it('warns at the lit threshold inside the separation, with the percent and the degrees', () => {
    expect(moonTargetVerdict(25, 32.2)).toEqual({ verdict: 'warn', reason: 'Moon 25% lit, 32° from the target at its closest.' });
  });

  it('never rounds a warned separation up to the threshold', () => {
    expect(moonTargetVerdict(80, 39.9).reason).toBe('Moon 80% lit, 39° from the target at its closest.');
  });

  it('is fine just under the lit threshold', () => {
    expect(moonTargetVerdict(24.99, 1)).toEqual({ verdict: 'fine', reason: null });
  });

  it('is fine at exactly 40 degrees and warns just inside it', () => {
    expect(moonTargetVerdict(100, 40).verdict).toBe('fine');
    expect(moonTargetVerdict(100, 39.99).verdict).toBe('warn');
  });

  it('is fine when the Moon is never up in the dark hours', () => {
    expect(moonTargetVerdict(100, null)).toEqual({ verdict: 'fine', reason: null });
  });
});

describe('closest Moon-target separation', () => {
  // Near the Pleiades (the full Moon of 2026-11-24 is there) and a point on the other side of the sky.
  const near = { id: 'near', raHours: 3.79, decDeg: 24.1 };
  const far = { id: 'far', raHours: 16, decDeg: -24 };

  /** Brute force over every minute from `from` to `to`, with the existing single-instant function. */
  const closest = (t: { raHours: number; decDeg: number }, from: number, to: number): number => {
    let best = 180;
    for (let ms = from; ms <= to; ms += 60000) best = Math.min(best, moonSeparation(t.raHours, t.decDeg, new Date(ms), PHOENIX));
    return Math.min(best, moonSeparation(t.raHours, t.decDeg, new Date(to), PHOENIX));
  };

  it('is the smallest over the dark hours, for each target', () => {
    const night = tonightsNight(PHOENIX, '2026-11-24', ZONE);
    const m = on('2026-11-24', [near, far]);
    expect(m.targets.map((t) => t.id)).toEqual(['near', 'far']);
    for (const [i, t] of [near, far].entries()) {
      expect(m.targets[i].separationDeg).toBeCloseTo(closest(t, (night.start as Date).getTime(), (night.end as Date).getTime()), 1);
    }
    expect(m.targets[0]).toMatchObject({ verdict: 'warn' });
    expect(m.targets[0].reason).toContain(`${Math.floor(m.targets[0].separationDeg as number)}°`);
    expect(m.targets[1]).toMatchObject({ verdict: 'fine', reason: null });
  });

  it('counts only the time the Moon is up', () => {
    // 2026-11-01: the Moon rises after midnight. A target where the Moon was at dusk, behind it in its path, is closest before the rise.
    const night = tonightsNight(PHOENIX, '2026-11-01', ZONE);
    const rise = (on('2026-11-01').rise as Date).getTime();
    const end = (night.end as Date).getTime();
    const target = { id: 't', raHours: 8, decDeg: 20 };
    const whileUp = closest(target, rise, end);
    const wholeNight = closest(target, (night.start as Date).getTime(), end);
    expect(Math.abs(whileUp - wholeNight)).toBeGreaterThan(0.5);
    expect(on('2026-11-01', [target]).targets[0].separationDeg).toBeCloseTo(whileUp, 1);
  });

  it('is none, and fine, when the Moon is never up in the dark hours', () => {
    expect(on('2026-11-09', [near]).targets).toEqual([{ id: 'near', separationDeg: null, verdict: 'fine', reason: null }]);
  });

  it('rejects a bad position loudly even when the Moon is never up', () => {
    expect(() => on('2026-11-09', [{ id: 'x', raHours: 25, decDeg: 0 }])).toThrow(RangeError);
  });
});

describe('nights without a dusk and dawn', () => {
  const target = [{ id: 't', raHours: 5, decDeg: 20 }];

  it('no dark hours: zero hours, nothing about the Moon in them, both verdicts fine', () => {
    const m = moonOnNight({ site: { latitude: 60, longitude: 0 }, date: '2026-06-21', targets: target });
    expect(m).toMatchObject({ nightKind: 'none', darkHours: 0, upHours: 0, upShare: null, rise: null, set: null, verdict: 'fine', reason: null });
    expect(m.targets).toEqual([{ id: 't', separationDeg: null, verdict: 'fine', reason: null }]);
    expect(Number.isFinite(m.illuminatedPercent)).toBe(true);
    expect(m.phaseName).toBeTruthy();
  });

  it('dark all day (no dusk or dawn to measure between): hours are unknown, not zero', () => {
    const m = moonOnNight({ site: { latitude: 88, longitude: 0 }, date: '2026-12-21', targets: target });
    expect(m).toMatchObject({ nightKind: 'polar-night', darkHours: null, upHours: null, upShare: null, rise: null, set: null, verdict: 'fine', reason: null });
    expect(m.targets[0].separationDeg).toBeNull();
    expect(Number.isFinite(m.illuminatedPercent)).toBe(true);
  });
});
