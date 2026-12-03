import type { EmissionProfile } from '../catalog/emission';
import { narrowbandHours, narrowbandPlan } from '../filtermix/narrowband-hours';
import type { NbFilterInput, NbInput } from '../filtermix/narrowband-hours';
import { MODE_FILTERS, MODE_IDS, SHO_WARNING, planModes } from './index';
import type { ModeId, ModePlan } from './index';

const NBZ: NbFilterInput = { id: 'idas-nbz-ii', name: 'IDAS NBZ II', bands: [{ centreNm: 656.3, widthNm: 10 }, { centreNm: 500.7, widthNm: 8 }] };
const NB3: NbFilterInput = { id: 'idas-nb3-pm', name: 'IDAS NB3-PM', bands: [{ centreNm: 500.7, widthNm: 21 }, { centreNm: 672.4, widthNm: 19 }] };
const LEX: NbFilterInput = { id: 'lex', name: 'Optolong L-eXtreme', bands: [{ centreNm: 656.3, widthNm: 7 }, { centreNm: 500.7, widthNm: 7 }] };
const HA3: NbFilterInput = { id: 'ha3', name: 'Ha 3 nm', bands: [{ centreNm: 656.3, widthNm: 3 }] };

const profile = (lines: EmissionProfile['lines'], continuum = 0.1): EmissionProfile => ({ lines, continuum, source: 'test', confidence: 'type-default' });
const ROSETTE = profile({ Ha: 1, OIII: 0.4, SII: 0.15, NII: 0.2 });
const M42 = profile({ Ha: 1, OIII: 0.83, SII: 0.034, NII: 0.25 });
const GALAXY = profile({}, 1);

const input = (over: Partial<NbInput> = {}): NbInput => ({
  profile: ROSETTE,
  surfaceBrightnessMu: 22,
  broadbandHours: 2,
  bortle: 6,
  train: { fRatio: 1.9, pixelUm: 3.76, focalLengthMm: 560 },
  readNoiseE: 1,
  knee: 'balanced',
  filters: [NBZ, NB3],
  ...over,
});

const NARROW: ModeId[] = ['RGB_HA', 'RGB_HA_OIII', 'HOO_RGB_STARS', 'SHO_RGB_STARS', 'RGB_HA_OIII_SII'];
const NBZ_ONLY: ModeId[] = ['RGB_HA', 'RGB_HA_OIII', 'HOO_RGB_STARS'];
const BOTH: ModeId[] = ['SHO_RGB_STARS', 'RGB_HA_OIII_SII'];

const minutes = (p: ModePlan) => Object.fromEntries(p.lines.map((l) => [l.kind, l.minutes]));
const modeOf = (p: ModePlan, id: ModeId) => {
  const m = p.modes.find((x) => x.mode === id);
  if (m === undefined) throw new Error(`no ${id}`);
  return m;
};
const reasonOf = (p: ModePlan, id: ModeId): string => {
  const m = modeOf(p, id);
  if (m.status !== 'refused') throw new Error(`${id} was computed`);
  return m.reason;
};
const alone = (i: NbInput, id: string): number => narrowbandPlan(narrowbandHours(i), new Set([id])).reduce((t, l) => t + l.minutes, 0);
const recommended = (i: NbInput): number => {
  const r = narrowbandHours(i);
  return narrowbandPlan(r, new Set(r.filters.filter((f) => f.minutes > 0).map((f) => f.filterId))).reduce((t, l) => t + l.minutes, 0);
};

describe('the six modes', () => {
  it('have the source ids and required filters', () => {
    expect(MODE_IDS).toEqual(['RGB', 'RGB_HA', 'RGB_HA_OIII', 'HOO_RGB_STARS', 'SHO_RGB_STARS', 'RGB_HA_OIII_SII']);
    expect(MODE_FILTERS).toEqual({
      RGB: ['BROADBAND'],
      RGB_HA: ['BROADBAND', 'NBZ_II'],
      RGB_HA_OIII: ['BROADBAND', 'NBZ_II'],
      HOO_RGB_STARS: ['BROADBAND', 'NBZ_II'],
      SHO_RGB_STARS: ['BROADBAND', 'NBZ_II', 'NB3_PM'],
      RGB_HA_OIII_SII: ['BROADBAND', 'NBZ_II', 'NB3_PM'],
    });
  });
});

describe('broadband', () => {
  it.each(MODE_IDS)('%s needs the input broadband time', (mode) => {
    expect(planModes(input(), [mode]).lines[0]).toEqual({ kind: 'BROADBAND', filterId: null, name: 'Broadband', minutes: 120, estimate: false });
  });
  it('is the user’s own value in whole minutes, not rounded to the 5-minute step', () => {
    expect(minutes(planModes(input({ broadbandHours: 2.38 }), ['RGB']))).toEqual({ BROADBAND: 143 });
  });
  it('needs no gear filter', () => {
    const p = planModes(input({ filters: [] }), ['RGB']);
    expect(modeOf(p, 'RGB')).toEqual({ mode: 'RGB', status: 'ready', estimate: false, minutes: { BROADBAND: 120 } });
  });
});

describe('filters are known by their passbands', () => {
  it('gives the same minutes whatever the ids and names', () => {
    const renamed = [{ ...NB3, id: 'my-filter-1', name: 'x' }, { ...NBZ, id: 'my-filter-2', name: 'y' }];
    const p = planModes(input({ filters: renamed }), [...MODE_IDS]);
    expect(minutes(p)).toEqual(minutes(planModes(input(), [...MODE_IDS])));
    expect(p.lines.map((l) => [l.kind, l.filterId, l.name])).toEqual([
      ['BROADBAND', null, 'Broadband'],
      ['NBZ_II', 'my-filter-2', 'y'],
      ['NB3_PM', 'my-filter-1', 'x'],
    ]);
  });
  it('does not take the right name with the wrong or unknown passbands', () => {
    const fakes: NbFilterInput[] = [
      { id: 'idas-nbz-ii', name: 'IDAS NBZ II', bands: [{ centreNm: 656.3, widthNm: 7 }] },
      { id: 'idas-nb3-pm', name: 'IDAS NB3-PM' },
    ];
    const p = planModes(input({ filters: fakes }), ['RGB_HA', 'SHO_RGB_STARS']);
    expect(reasonOf(p, 'RGB_HA')).toBe('Missing from your gear: NBZ II-type filter (Ha and OIII).');
    expect(reasonOf(p, 'SHO_RGB_STARS')).toBe('Missing from your gear: NBZ II-type filter (Ha and OIII), NB3-PM-type filter (SII and OIII).');
  });
  it('does not take a wide OIII band for the NBZ II kind', () => {
    const wide = { ...NBZ, bands: [{ centreNm: 656.3, widthNm: 10 }, { centreNm: 500.7, widthNm: 30 }] };
    expect(reasonOf(planModes(input({ filters: [wide] }), ['RGB_HA']), 'RGB_HA')).toMatch(/NBZ II-type/);
  });
  it('does not take a filter with a broadband-wide band for either kind', () => {
    const lp: NbFilterInput = { id: 'lp', name: 'LP', bands: [{ centreNm: 500.7, widthNm: 90 }, { centreNm: 672, widthNm: 90 }] };
    expect(reasonOf(planModes(input({ filters: [NBZ, lp] }), ['SHO_RGB_STARS']), 'SHO_RGB_STARS')).toMatch(/NB3-PM-type/);
  });
  it('with two filters of one kind, takes the one the engine rates, not the one first by id or gear order', () => {
    const lex = { ...LEX, id: 'a-first' };
    const nbz = { ...NBZ, id: 'z-last' };
    for (const filters of [[lex, nbz], [nbz, lex]]) {
      const i = input({ filters });
      const rated = narrowbandHours(i).filters.filter((f) => f.minutes > 0);
      expect(rated.map((f) => f.filterId)).toEqual(['z-last']);
      expect(planModes(i, ['RGB_HA']).lines[1]).toMatchObject({ filterId: 'z-last', minutes: alone(i, 'z-last') });
    }
  });
});

describe('a mode whose filter is missing', () => {
  it('is refused naming what is missing, and the other modes still compute', () => {
    const i = input({ filters: [NBZ] });
    const p = planModes(i, ['RGB_HA', 'SHO_RGB_STARS', 'RGB']);
    expect(reasonOf(p, 'SHO_RGB_STARS')).toBe('Missing from your gear: NB3-PM-type filter (SII and OIII).');
    expect(modeOf(p, 'RGB').status).toBe('ready');
    expect(modeOf(p, 'RGB_HA').status).toBe('ready');
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: alone(i, NBZ.id) });
    expect(p.warnings).toEqual([]);
  });
  it('with only the NB3-PM, every narrowband mode names the NBZ II kind and no narrowband line appears', () => {
    const p = planModes(input({ filters: [NB3] }), [...MODE_IDS]);
    for (const m of NARROW) expect(reasonOf(p, m)).toBe('Missing from your gear: NBZ II-type filter (Ha and OIII).');
    expect(minutes(p)).toEqual({ BROADBAND: 120 });
  });
  it('adds no broadband line when every selected mode is refused', () => {
    const p = planModes(input({ filters: [] }), ['RGB_HA']);
    expect(p.lines).toEqual([]);
  });
});

describe('NBZ-only modes', () => {
  it.each(NBZ_ONLY)('%s: the NBZ II minutes are what the engine gives that filter on its own', (mode) => {
    const p = planModes(input(), [mode]);
    expect(alone(input(), NBZ.id)).toBe(135);
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
    expect(modeOf(p, mode)).toEqual({ mode, status: 'ready', estimate: false, minutes: { BROADBAND: 120, NBZ_II: 135 } });
    expect(p.warnings).toEqual([]);
  });
  it('follows narrowbandPlan when another filter takes one of the lines', () => {
    const i = input({ filters: [NBZ, HA3], surfaceBrightnessMu: 23, broadbandHours: 6, train: { fRatio: 7, pixelUm: 3.76, focalLengthMm: 1000 } });
    expect(minutes(planModes(i, ['HOO_RGB_STARS'])).NBZ_II).toBe(alone(i, NBZ.id));
  });
  it('the three share the same minutes and one capture', () => {
    const p = planModes(input(), NBZ_ONLY);
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
  });
});

describe('both-filter modes', () => {
  it.each(BOTH)('%s: the engine’s recommended total split 1 : 1.25, flagged as an estimate, with the purity warning', (mode) => {
    expect(recommended(input())).toBe(270);
    const p = planModes(input(), [mode]);
    expect(p.lines).toEqual([
      { kind: 'BROADBAND', filterId: null, name: 'Broadband', minutes: 120, estimate: false },
      { kind: 'NBZ_II', filterId: NBZ.id, name: NBZ.name, minutes: 120, estimate: true },
      { kind: 'NB3_PM', filterId: NB3.id, name: NB3.name, minutes: 150, estimate: true },
    ]);
    expect(modeOf(p, mode)).toEqual({ mode, status: 'ready', estimate: true, minutes: { BROADBAND: 120, NBZ_II: 120, NB3_PM: 150 } });
    expect(p.warnings).toEqual([SHO_WARNING]);
    expect(SHO_WARNING).toBe('Not yet checked: some Ha may show up as SII.');
  });
  it('keeps the recommended total when other filters are in the gear, in whole 5-minute steps', () => {
    for (const hours of [0.3, 1, 2, 3.7, 6, 12]) {
      const i = input({ broadbandHours: hours, filters: [NBZ, NB3, HA3] });
      const p = planModes(i, ['SHO_RGB_STARS']);
      if (modeOf(p, 'SHO_RGB_STARS').status !== 'ready') continue;
      const m = minutes(p);
      expect(m.NBZ_II + m.NB3_PM).toBe(recommended(i));
      for (const v of [m.NBZ_II, m.NB3_PM]) {
        expect(v % 5).toBe(0);
        expect(v).toBeGreaterThan(0);
      }
    }
  });
});

describe('several modes', () => {
  it('take the largest minutes per filter and never add them', () => {
    const p = planModes(input(), [...MODE_IDS]);
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135, NB3_PM: 150 });
    expect(p.lines.find((l) => l.kind === 'NBZ_II')?.estimate).toBe(false);
    expect(p.lines.find((l) => l.kind === 'NB3_PM')?.estimate).toBe(true);
    expect(p.warnings).toEqual([SHO_WARNING]);
  });
  it('take the split’s minutes, still marked an estimate, when it asks for more than the filter on its own', () => {
    const i = input({ filters: [NBZ, NB3, HA3], surfaceBrightnessMu: 23, broadbandHours: 6, train: { fRatio: 7, pixelUm: 3.76, focalLengthMm: 1000 } });
    const own = minutes(planModes(i, ['RGB_HA'])).NBZ_II;
    const split = minutes(planModes(i, ['SHO_RGB_STARS'])).NBZ_II;
    expect(split).toBeGreaterThan(own);
    expect(planModes(i, ['RGB_HA', 'SHO_RGB_STARS']).lines[1]).toMatchObject({ kind: 'NBZ_II', minutes: split, estimate: true });
  });
  it('do not depend on order, and duplicates do nothing', () => {
    const want = planModes(input(), [...MODE_IDS]);
    expect(planModes(input(), [...MODE_IDS].reverse())).toEqual(want);
    expect(planModes(input(), [...MODE_IDS, ...MODE_IDS])).toEqual(want);
    expect(planModes(input({ filters: [NB3, NBZ] }), [...MODE_IDS])).toEqual(want);
    expect(want.modes.map((m) => m.mode)).toEqual(MODE_IDS);
  });
  it('an empty list gives no lines', () => {
    expect(planModes(input(), [])).toEqual({ lines: [], modes: [], warnings: [] });
  });
  it('an unknown mode id throws', () => {
    expect(() => planModes(input(), ['HOO' as ModeId])).toThrow(RangeError);
  });
});

describe('a target with no emission worth shooting', () => {
  const NONE = 'This target has no Ha, OIII or SII worth shooting.';
  it.each([
    ['the gate (a galaxy)', GALAXY],
    ['no needed lines', profile({ Ha: 0.1, OIII: 0.1, SII: 0.1 })],
  ])('%s: narrowband refused, RGB computed', (_n, p) => {
    const r = narrowbandHours(input({ profile: p }));
    expect(r.needed).toEqual([]);
    const plan = planModes(input({ profile: p }), [...MODE_IDS]);
    for (const m of NARROW) expect(reasonOf(plan, m)).toBe(NONE);
    expect(modeOf(plan, 'RGB').status).toBe('ready');
    expect(minutes(plan)).toEqual({ BROADBAND: 120 });
    expect(plan.warnings).toEqual([]);
  });
  it('no recommended time: narrowband refused, RGB computed', () => {
    const i = input({ broadbandHours: 48 });
    expect(narrowbandHours(i).needed.length).toBeGreaterThan(0);
    expect(recommended(i)).toBe(0);
    const p = planModes(i, [...MODE_IDS]);
    for (const m of NARROW) expect(reasonOf(p, m)).toBe('No narrowband time is recommended for this target.');
    expect(minutes(p)).toEqual({ BROADBAND: 2880 });
  });
  it('no time for the NBZ II itself: the NBZ-only modes are refused, never given a number', () => {
    const i = input({ profile: profile({ SII: 1 }) });
    expect(alone(i, NBZ.id)).toBe(0);
    expect(recommended(i)).toBeGreaterThan(0);
    const p = planModes(i, ['RGB_HA', 'SHO_RGB_STARS']);
    expect(reasonOf(p, 'RGB_HA')).toBe('No IDAS NBZ II time is recommended for this target.');
    expect(modeOf(p, 'SHO_RGB_STARS').status).toBe('ready');
  });
  it('a target whose SII is under the cut still splits for SHO, as the S2 plan does', () => {
    const i = input({ profile: M42, surfaceBrightnessMu: 20 });
    const m = minutes(planModes(i, ['SHO_RGB_STARS']));
    expect(m.NBZ_II + m.NB3_PM).toBe(recommended(i));
  });
});
