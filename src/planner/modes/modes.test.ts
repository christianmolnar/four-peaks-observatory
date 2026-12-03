import type { EmissionProfile } from '../catalog/emission';
import { narrowbandHours, narrowbandPlan } from '../filtermix/narrowband-hours';
import type { NbFilterInput, NbInput } from '../filtermix/narrowband-hours';
import { MODE_FILTERS, MODE_IDS, SHO_WARNING, planModes } from './index';
import type { ModeId, ModePlan } from './index';

// The real engine, wrapped so a test can see the calls, or force a total the engine cannot give today.
jest.mock('../filtermix/narrowband-hours', () => {
  const actual = jest.requireActual('../filtermix/narrowband-hours');
  return { ...actual, narrowbandHours: jest.fn(actual.narrowbandHours), narrowbandPlan: jest.fn(actual.narrowbandPlan) };
});

const NBZ: NbFilterInput = { id: 'idas-nbz-ii', name: 'IDAS NBZ II', bands: [{ centreNm: 656.3, widthNm: 10 }, { centreNm: 500.7, widthNm: 8 }] };
const NB3: NbFilterInput = { id: 'idas-nb3-pm', name: 'IDAS NB3-PM', bands: [{ centreNm: 500.7, widthNm: 21 }, { centreNm: 672.4, widthNm: 19 }] };
const LEX: NbFilterInput = { id: 'lex', name: 'Optolong L-eXtreme', bands: [{ centreNm: 656.3, widthNm: 7 }, { centreNm: 500.7, widthNm: 7 }] };
const HA3: NbFilterInput = { id: 'ha3', name: 'Ha 3 nm', bands: [{ centreNm: 656.3, widthNm: 3 }] };

const profile = (lines: EmissionProfile['lines'], continuum = 0.1): EmissionProfile => ({ lines, continuum, source: 'test', confidence: 'type-default' });
const ROSETTE = profile({ Ha: 1, OIII: 0.4, SII: 0.15, NII: 0.2 });
const M42 = profile({ Ha: 1, OIII: 0.83, SII: 0.034, NII: 0.25 });
const GALAXY = profile({}, 1);
/** Ha is the weak line: with a 3 nm Ha in the gear the engine gives it the Ha line, and the NBZ II keeps OIII only. */
const OIII_RICH: Partial<NbInput> = { profile: profile({ Ha: 0.3, OIII: 1 }), surfaceBrightnessMu: 20, bortle: 8, train: { fRatio: 4, pixelUm: 3.76, focalLengthMm: 560 } };
/** Slow optics and a faint target: a 3 nm Ha earns time of its own beside the other two filters. */
const SLOW: Partial<NbInput> = { surfaceBrightnessMu: 23, broadbandHours: 6, train: { fRatio: 7, pixelUm: 3.76, focalLengthMm: 1000 } };
const TRI: NbFilterInput = { id: 'tri', name: 'Tri-band', bands: [{ centreNm: 656.3, widthNm: 7 }, { centreNm: 500.7, widthNm: 7 }, { centreNm: 672, widthNm: 7 }] };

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
    expect(planModes(input(), [mode]).lines[0]).toEqual({ kind: 'BROADBAND', filterId: null, name: 'Broadband', minutes: 120, estimate: false, lines: [] });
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
      expect(planModes(input({ filters }), ['RGB_HA']).lines[1]).toMatchObject({ filterId: 'z-last', minutes: 135 });
    }
  });
});

describe('a mode whose filter is missing', () => {
  it('is refused naming what is missing, and the other modes still compute', () => {
    const p = planModes(input({ filters: [NBZ] }), ['RGB_HA', 'SHO_RGB_STARS', 'RGB']);
    expect(reasonOf(p, 'SHO_RGB_STARS')).toBe('Missing from your gear: NB3-PM-type filter (SII and OIII).');
    expect(modeOf(p, 'RGB').status).toBe('ready');
    expect(modeOf(p, 'RGB_HA').status).toBe('ready');
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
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
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
    expect(modeOf(p, mode)).toEqual({ mode, status: 'ready', estimate: false, minutes: { BROADBAND: 120, NBZ_II: 135 } });
    expect(p.warnings).toEqual([]);
  });
  it.each(NBZ_ONLY)('%s: still the filter on its own when another filter takes one of its lines', (mode) => {
    expect(minutes(planModes(input({ ...OIII_RICH, filters: [NBZ, NB3, HA3] }), [mode]))).toEqual({ BROADBAND: 120, NBZ_II: 135 });
  });
  it('the three share the same minutes and one capture', () => {
    const p = planModes(input(), NBZ_ONLY);
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
  });
});

describe('both-filter modes', () => {
  it.each(BOTH)('%s: the engine’s recommended total split 1 : 1.25, flagged as an estimate, with the purity warning', (mode) => {
    const p = planModes(input(), [mode]);
    expect(p.lines).toEqual([
      { kind: 'BROADBAND', filterId: null, name: 'Broadband', minutes: 120, estimate: false, lines: [] },
      { kind: 'NBZ_II', filterId: NBZ.id, name: NBZ.name, minutes: 120, estimate: true, lines: ['Ha', 'OIII'] },
      { kind: 'NB3_PM', filterId: NB3.id, name: NB3.name, minutes: 150, estimate: true, lines: ['OIII', 'SII'] },
    ]);
    expect(modeOf(p, mode)).toEqual({ mode, status: 'ready', estimate: true, minutes: { BROADBAND: 120, NBZ_II: 120, NB3_PM: 150 } });
    expect(p.warnings).toEqual([SHO_WARNING]);
    expect(SHO_WARNING).toBe('Not yet checked: some Ha may show up as SII.');
  });
  // The pair alone: 250 min recommended. With the 3 nm Ha counted too it would be 310.
  it.each(BOTH)('%s: the total comes from the NBZ II and NB3-PM only', (mode) => {
    for (const filters of [[NBZ, NB3], [HA3, NBZ, NB3]]) {
      expect(minutes(planModes(input({ ...SLOW, filters }), [mode]))).toEqual({ BROADBAND: 360, NBZ_II: 110, NB3_PM: 140 });
    }
  });
});

describe('a third filter in the gear', () => {
  it.each([
    ['takes the Ha line', OIII_RICH, { RGB: {}, RGB_HA: { NBZ_II: 135 }, RGB_HA_OIII: { NBZ_II: 135 }, HOO_RGB_STARS: { NBZ_II: 135 }, SHO_RGB_STARS: { NBZ_II: 60, NB3_PM: 75 }, RGB_HA_OIII_SII: { NBZ_II: 60, NB3_PM: 75 } }, 120],
    ['earns time of its own', SLOW, { RGB: {}, RGB_HA: { NBZ_II: 130 }, RGB_HA_OIII: { NBZ_II: 130 }, HOO_RGB_STARS: { NBZ_II: 130 }, SHO_RGB_STARS: { NBZ_II: 110, NB3_PM: 140 }, RGB_HA_OIII_SII: { NBZ_II: 110, NB3_PM: 140 } }, 360],
  ])('changes no mode’s minutes when it %s', (_n, over, want, broadband) => {
    for (const filters of [[NBZ, NB3], [NBZ, NB3, HA3], [HA3, NB3, NBZ], [NBZ, NB3, TRI]]) {
      const p = planModes(input({ ...over, filters }), [...MODE_IDS]);
      expect(Object.fromEntries(p.modes.map((m) => [m.mode, m.status === 'ready' ? m.minutes : m.reason]))).toEqual(
        Object.fromEntries(Object.entries(want).map(([mode, narrow]) => [mode, { BROADBAND: broadband, ...narrow }])),
      );
    }
  });
});

describe('a filter with an Ha band', () => {
  it('is never the NB3-PM kind, and a tri-band is neither kind', () => {
    const p = planModes(input({ filters: [TRI] }), ['RGB_HA', 'SHO_RGB_STARS']);
    expect(reasonOf(p, 'RGB_HA')).toBe('Missing from your gear: NBZ II-type filter (Ha and OIII).');
    expect(reasonOf(p, 'SHO_RGB_STARS')).toBe('Missing from your gear: NBZ II-type filter (Ha and OIII), NB3-PM-type filter (SII and OIII).');
    expect(reasonOf(planModes(input({ filters: [NBZ, TRI] }), ['SHO_RGB_STARS']), 'SHO_RGB_STARS')).toBe('Missing from your gear: NB3-PM-type filter (SII and OIII).');
  });
});

describe('a both-filter total too small to split', () => {
  it('refuses the both-filter modes, with no 0-minute share', () => {
    jest.mocked(narrowbandPlan).mockReturnValue([{ filterId: NBZ.id, name: NBZ.name, minutes: 5, lines: [], covered: [] }]);
    const p = planModes(input(), ['RGB', 'RGB_HA', ...BOTH]);
    jest.mocked(narrowbandPlan).mockImplementation(jest.requireActual('../filtermix/narrowband-hours').narrowbandPlan);
    for (const m of BOTH) expect(reasonOf(p, m)).toBe('Too little narrowband time to split between two filters.');
    expect(minutes(p)).toEqual({ BROADBAND: 120, NBZ_II: 135 });
    expect(p.warnings).toEqual([]);
  });
  it('splits 10 minutes into one step each', () => {
    jest.mocked(narrowbandPlan).mockReturnValueOnce([{ filterId: NBZ.id, name: NBZ.name, minutes: 10, lines: [], covered: [] }]);
    expect(minutes(planModes(input(), ['SHO_RGB_STARS']))).toEqual({ BROADBAND: 120, NBZ_II: 5, NB3_PM: 5 });
  });
});

describe('the lines each narrowband filter brings', () => {
  const lines = (p: ModePlan) => Object.fromEntries(p.lines.map((l) => [l.kind, l.lines]));
  it('says the NB3-PM serves OIII only on a target without SII', () => {
    const p = planModes(input({ profile: profile({ Ha: 1, OIII: 0.5 }) }), ['SHO_RGB_STARS']);
    expect(modeOf(p, 'SHO_RGB_STARS').status).toBe('ready');
    expect(lines(p)).toEqual({ BROADBAND: [], NBZ_II: ['Ha', 'OIII'], NB3_PM: ['OIII'] });
  });
  it('leaves out Ha when the target does not need it', () => {
    const p = planModes(input({ profile: profile({ OIII: 1, SII: 0.4 }) }), ['SHO_RGB_STARS']);
    expect(lines(p)).toEqual({ BROADBAND: [], NBZ_II: ['OIII'], NB3_PM: ['OIII', 'SII'] });
  });
});

describe('RGB alone', () => {
  it('does not call the narrowband engine', () => {
    jest.mocked(narrowbandHours).mockClear();
    jest.mocked(narrowbandPlan).mockClear();
    expect(minutes(planModes(input(), ['RGB']))).toEqual({ BROADBAND: 120 });
    expect(planModes(input(), []).lines).toEqual([]);
    expect(narrowbandHours).not.toHaveBeenCalled();
    expect(narrowbandPlan).not.toHaveBeenCalled();
  });
  it.each([Number.NaN, 0, -1, Number.POSITIVE_INFINITY])('still throws on a broadband time of %s', (broadbandHours) => {
    expect(() => planModes(input({ broadbandHours }), ['RGB'])).toThrow(RangeError);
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
    const i = input({ profile: profile({ OIII: 0.3, SII: 0.15 }), surfaceBrightnessMu: 20, broadbandHours: 6 });
    expect(minutes(planModes(i, ['RGB_HA'])).NBZ_II).toBe(45);
    expect(minutes(planModes(i, ['SHO_RGB_STARS'])).NBZ_II).toBe(60);
    expect(planModes(i, ['RGB_HA', 'SHO_RGB_STARS']).lines[1]).toMatchObject({ kind: 'NBZ_II', minutes: 60, estimate: true });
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
    const p = planModes(i, [...MODE_IDS]);
    for (const m of NBZ_ONLY) expect(reasonOf(p, m)).toBe('No IDAS NBZ II time is recommended for this target.');
    for (const m of BOTH) expect(reasonOf(p, m)).toBe('No narrowband time is recommended for this target.');
    expect(minutes(p)).toEqual({ BROADBAND: 2880 });
  });
  it('no time for the NBZ II itself: the NBZ-only modes are refused, never given a number', () => {
    const i = input({ profile: profile({ SII: 1 }) });
    const p = planModes(i, ['RGB_HA', 'SHO_RGB_STARS']);
    expect(reasonOf(p, 'RGB_HA')).toBe('No IDAS NBZ II time is recommended for this target.');
    expect(reasonOf(p, 'SHO_RGB_STARS')).toBe('The IDAS NBZ II brings no line this target needs.');
    expect(p.lines.filter((l) => l.kind === 'NBZ_II')).toEqual([]);
  });
  it.each(BOTH)('%s on an SII-only target: refused, no narrowband minutes or warning, RGB computed', (mode) => {
    for (const p of [profile({ SII: 1 }), profile({ SII: 0.3 }), profile({ SII: 1, NII: 0.2 })]) {
      const i = input({ profile: p, filters: [NBZ, NB3, HA3] });
      expect(narrowbandHours(i).needed).toEqual(['SII']);
      const plan = planModes(i, ['RGB', mode]);
      expect(reasonOf(plan, mode)).toBe('The IDAS NBZ II brings no line this target needs.');
      expect(modeOf(plan, 'RGB')).toEqual({ mode: 'RGB', status: 'ready', estimate: false, minutes: { BROADBAND: 120 } });
      expect(minutes(plan)).toEqual({ BROADBAND: 120 });
      expect(plan.warnings).toEqual([]);
    }
  });
  it('names the gear’s own filter when it brings no needed line', () => {
    const p = planModes(input({ profile: profile({ SII: 1 }), filters: [LEX, NB3] }), BOTH);
    for (const m of BOTH) expect(reasonOf(p, m)).toBe('The Optolong L-eXtreme brings no line this target needs.');
  });
  it('a target whose SII is under the cut still splits for SHO, as the S2 plan does', () => {
    const i = input({ profile: M42, surfaceBrightnessMu: 20 });
    expect(minutes(planModes(i, ['SHO_RGB_STARS']))).toEqual({ BROADBAND: 120, NBZ_II: 55, NB3_PM: 70 });
  });
});
