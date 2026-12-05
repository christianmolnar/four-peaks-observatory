import {
  evaluateObservingCondition,
  convertLegacyCondition,
} from '@/lib/observation-evaluator';

// The default config on disk (src/config/observation-criteria-config.json) rates
// each factor excellent(4-5)/good(3)/dubious(2)/poor(1) and uses the 'weighted' heuristic.
const equalWeights = { cloudCover: 1, transparency: 1, seeing: 1 };

describe('evaluateObservingCondition', () => {
  it('rates all-excellent conditions as excellent overall', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 5, transparency: 5, seeing: 5 },
      equalWeights
    );

    expect(result.overall).toBe('excellent');
    expect(result.details).toEqual({
      cloudCover: 'excellent',
      transparency: 'excellent',
      seeing: 'excellent',
    });
    expect(result.reason).toBe('Good conditions for most observations');
  });

  it('rates all-poor conditions as poor overall and names the bad factors', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 1, transparency: 1, seeing: 1 },
      equalWeights
    );

    expect(result.overall).toBe('poor');
    expect(result.details.cloudCover).toBe('poor');
    expect(result.reason).toContain('cloudCover');
    expect(result.reason).toContain('transparency');
    expect(result.reason).toContain('seeing');
  });

  it('rates mixed dubious conditions as dubious overall', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 2, transparency: 2, seeing: 3 },
      equalWeights
    );

    // weighted average = (2 + 2 + 3) / 3 = 2.33 -> dubious (>= 2.2, < 3.2)
    expect(result.overall).toBe('dubious');
    expect(result.reason).toContain('may obstruct targets');
  });

  it('rates uniformly-dubious conditions as poor (average falls just under the dubious cutoff)', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 2, transparency: 2, seeing: 2 },
      equalWeights
    );

    // weighted average = 2.0, below the 2.2 'dubious' cutoff
    expect(result.overall).toBe('poor');
  });

  it('weights a single poor factor down when its weight is low', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 5, transparency: 5, seeing: 1 },
      { cloudCover: 10, transparency: 10, seeing: 1 }
    );

    // weighted average = (4*10 + 4*10 + 1*1) / 21 = 81/21 ≈ 3.857 -> good
    expect(result.overall).toBe('good');
  });

  it('weights a single poor factor up when its weight dominates', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 5, transparency: 5, seeing: 1 },
      { cloudCover: 1, transparency: 1, seeing: 10 }
    );

    // weighted average = (4*1 + 4*1 + 1*10) / 12 = 18/12 = 1.5 -> poor
    expect(result.overall).toBe('poor');
  });

  describe('when no factor weights are provided', () => {
    const rate = (c: number, t: number, s: number, weights?: { [key: string]: number }) =>
      evaluateObservingCondition({ time: '22:00', cloudCover: c, transparency: t, seeing: s }, weights)
        .overall;

    describe.each([
      ['no weights', undefined],
      ['all-zero weights', { cloudCover: 0, transparency: 0, seeing: 0 }],
    ])('with %s', (_label, weights) => {
      it('rates all-excellent conditions as excellent', () => {
        expect(rate(5, 5, 5, weights)).toBe('excellent');
      });

      it('rates all-poor conditions as poor', () => {
        expect(rate(1, 1, 1, weights)).toBe('poor');
      });

      it('rates mixed conditions between the extremes, same as equal weights', () => {
        expect(rate(5, 5, 1, weights)).toBe(rate(5, 5, 1, equalWeights));
        expect(rate(5, 5, 1, weights)).toBe('dubious'); // (4+4+1)/3 = 3.0
      });
    });
  });

  it('ignores factors left out of partial weights', () => {
    const result = evaluateObservingCondition(
      { time: '22:00', cloudCover: 5, transparency: 1, seeing: 1 },
      { cloudCover: 1 }
    );

    // only cloudCover carries weight, so its score (4) is the average
    expect(result.overall).toBe('excellent');
  });
});

describe('convertLegacyCondition', () => {
  it('passes legacy fields through unchanged', () => {
    const legacy = { time: '21:00', cloudCover: 4, transparency: 3, seeing: 2 };

    expect(convertLegacyCondition(legacy)).toEqual(legacy);
  });
});
