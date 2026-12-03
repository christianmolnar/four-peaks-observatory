import { BROAD_BAND_NM } from '../filtermix';
import type { MixLineName } from '../filtermix';
import { STEP_MIN, narrowbandHours, narrowbandPlan } from '../filtermix/narrowband-hours';
import type { NbFilterInput, NbInput, NbResult } from '../filtermix/narrowband-hours';

/**
 * Minutes per filter for a target's processing modes (reference: ~/Token/research/fourpeaks-imaging-modes-source.txt; plan: planner-scenarios.md, P1).
 * Pure code. The narrowband amounts are the filtermix engine's; this file only picks, splits and combines them. One capture serves every mode, so a filter
 * gets the largest minutes any mode asks of it, never the sum.
 */

export const MODE_IDS = ['RGB', 'RGB_HA', 'RGB_HA_OIII', 'HOO_RGB_STARS', 'SHO_RGB_STARS', 'RGB_HA_OIII_SII'] as const;
export type ModeId = (typeof MODE_IDS)[number];

const FILTER_KINDS = ['BROADBAND', 'NBZ_II', 'NB3_PM'] as const;
export type ModeFilterKind = (typeof FILTER_KINDS)[number];
type NarrowKind = Exclude<ModeFilterKind, 'BROADBAND'>;

export const MODE_FILTERS: Record<ModeId, readonly ModeFilterKind[]> = {
  RGB: ['BROADBAND'],
  RGB_HA: ['BROADBAND', 'NBZ_II'],
  RGB_HA_OIII: ['BROADBAND', 'NBZ_II'],
  HOO_RGB_STARS: ['BROADBAND', 'NBZ_II'],
  SHO_RGB_STARS: ['BROADBAND', 'NBZ_II', 'NB3_PM'],
  RGB_HA_OIII_SII: ['BROADBAND', 'NBZ_II', 'NB3_PM'],
};

/** The time split of the two-filter modes, NBZ II to NB3-PM. An estimate: no source gives a ratio (~/Token/research/sho-from-osc-two-filters.md). */
const SPLIT = { nbz: 1, nb3: 1.25 } as const;
/** Carried by the two-filter modes. Delete this line, and its use, once the NB3-PM has been measured. */
export const SHO_WARNING = 'Not yet checked: some Ha may show up as SII.';

const HA_NM = 656.3;
const OIII_NM = 500.7;
const SII_NM = 672;
/** A band within this many nm of a line is taken as that filter's band for the line. */
const BAND_TOLERANCE_NM = 5;
/** The NBZ II's OIII band is narrow (about 8 nm); the NB3-PM's is wide (about 21 nm). */
const NBZ_OIII_MAX_NM = 12;
const LINE_NM: Record<MixLineName, number> = { Ha: HA_NM, OIII: OIII_NM, SII: SII_NM };

const has = (f: NbFilterInput, nm: number, maxWidth = Infinity): boolean =>
  (f.bands ?? []).some((b) => Math.abs(b.centreNm - nm) <= BAND_TOLERANCE_NM && b.widthNm <= maxWidth);
/** The engine does not judge a filter with a broadband-wide band, so such a filter is neither kind. */
const isNarrow = (f: NbFilterInput): boolean => (f.bands ?? []).every((b) => b.widthNm < BROAD_BAND_NM);

const KINDS: Record<NarrowKind, { missing: string; is: (f: NbFilterInput) => boolean }> = {
  NBZ_II: { missing: 'NBZ II-type filter (Ha and OIII)', is: (f) => isNarrow(f) && !has(f, SII_NM) && has(f, HA_NM) && has(f, OIII_NM, NBZ_OIII_MAX_NM) },
  NB3_PM: { missing: 'NB3-PM-type filter (SII and OIII)', is: (f) => isNarrow(f) && !has(f, HA_NM) && has(f, SII_NM) && has(f, OIII_NM) },
};

/**
 * The gear's filter of one kind, known by its passbands. With several, the one that does most run on its own: the most needed lines with minutes, then the
 * higher mean gain, then the name (the engine's own order). Only stand-alone numbers count, so a filter of another kind cannot move the choice.
 */
function pick(kind: NarrowKind, gear: readonly NbFilterInput[], result: NbResult): NbFilterInput | null {
  const rank = (id: string): [number, number] => {
    const lines = result.filters.find((f) => f.filterId === id)?.standaloneLines ?? [];
    return [lines.length, lines.length === 0 ? 0 : lines.reduce((t, l) => t + l.gain, 0) / lines.length];
  };
  const key = (f: NbFilterInput): string => `${f.name}\u0000${f.id}`;
  const found = gear.filter(KINDS[kind].is).sort((a, b) => {
    const [aLines, aGain] = rank(a.id);
    const [bLines, bGain] = rank(b.id);
    return bLines - aLines || bGain - aGain || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  });
  return found[0] ?? null;
}

/** What the narrowband engine says of the target and gear. */
function readEngine(input: NbInput): { result: NbResult; filters: Record<NarrowKind, NbFilterInput | null> } {
  const result = narrowbandHours(input);
  return { result, filters: { NBZ_II: pick('NBZ_II', input.filters, result), NB3_PM: pick('NB3_PM', input.filters, result) } };
}

/** The engine's recommended narrowband total with only these two filters in the gear. */
function pairTotal(input: NbInput, pair: readonly NbFilterInput[]): number {
  const result = narrowbandHours({ ...input, filters: pair });
  const recommended = new Set(result.filters.filter((f) => f.minutes > 0).map((f) => f.filterId));
  return narrowbandPlan(result, recommended).reduce((t, l) => t + l.minutes, 0);
}

export type ModeStatus =
  | {
      mode: ModeId;
      status: 'ready';
      /** True when the narrowband minutes come from the assumed split. */
      estimate: boolean;
      /** What this mode on its own asks of each filter, whole minutes. */
      minutes: Partial<Record<ModeFilterKind, number>>;
    }
  | { mode: ModeId; status: 'refused'; reason: string };

export interface ModeLine {
  kind: ModeFilterKind;
  /** The gear filter's id; null for broadband, which is shot with no narrowband filter. */
  filterId: string | null;
  name: string;
  minutes: number;
  /** True when these minutes come from the assumed split. */
  estimate: boolean;
  /** The lines this target needs that this filter passes, in the order Ha, OIII, SII; empty for broadband. */
  lines: MixLineName[];
}

export interface ModePlan {
  /** One line per filter to shoot, in the order broadband, NBZ II, NB3-PM. */
  lines: ModeLine[];
  /** Each selected mode once, in the order of MODE_IDS. */
  modes: ModeStatus[];
  warnings: string[];
}

/**
 * The minutes per filter for the selected modes of one target. `input` is the narrowband engine's own input: its broadband hours are the broadband time and its
 * filters are the gear. The engine is asked only when a selected mode needs narrowband. Throws RangeError for an unknown mode id, a broadband time that is not
 * a positive number, or (with a narrowband mode) an input the engine cannot use.
 */
export function planModes(input: NbInput, selected: readonly ModeId[]): ModePlan {
  const unknown = selected.filter((m) => !MODE_IDS.includes(m));
  if (unknown.length > 0) throw new RangeError(`planModes: unknown mode: ${unknown.join(', ')}`);
  if (!(Number.isFinite(input.broadbandHours) && input.broadbandHours > 0)) {
    throw new RangeError(`planModes: broadbandHours must be a positive number: ${input.broadbandHours}`);
  }
  const broadbandMin = Math.round(input.broadbandHours * 60);
  let read: ReturnType<typeof readEngine> | undefined;
  const engine = (): ReturnType<typeof readEngine> => (read ??= readEngine(input));

  const judge = (mode: ModeId): ModeStatus => {
    const need = MODE_FILTERS[mode].filter((k): k is NarrowKind => k !== 'BROADBAND');
    const refused = (reason: string): ModeStatus => ({ mode, status: 'refused', reason });
    const ready = (estimate: boolean, narrow: Partial<Record<NarrowKind, number>>): ModeStatus => ({ mode, status: 'ready', estimate, minutes: { BROADBAND: broadbandMin, ...narrow } });
    if (need.length === 0) return ready(false, {});
    const { result, filters } = engine();
    const missing = need.filter((k) => filters[k] === null);
    if (missing.length > 0) return refused(`Missing from your gear: ${missing.map((k) => KINDS[k].missing).join(', ')}.`);
    // `needed` is empty for a gated target too.
    if (result.needed.length === 0) return refused('This target has no Ha, OIII or SII worth shooting.');
    const nbz = filters.NBZ_II as NbFilterInput;
    if (need.length === 1) {
      // The filter run on its own, whatever else is in the gear.
      const alone = result.filters.find((f) => f.filterId === nbz.id)?.standaloneMin ?? 0;
      return alone > 0 ? ready(false, { NBZ_II: alone }) : refused(`No ${nbz.name} time is recommended for this target.`);
    }
    // The NBZ II gets no share of a split for a target that needs none of its lines.
    if (!result.needed.some((l) => has(nbz, LINE_NM[l]))) return refused(`The ${nbz.name} brings no line this target needs.`);
    const total = pairTotal(input, [nbz, filters.NB3_PM as NbFilterInput]);
    if (total === 0) return refused('No narrowband time is recommended for this target.');
    if (total < 2 * STEP_MIN) return refused('Too little narrowband time to split between two filters.');
    // In the engine's own step; both shares are at least one step and add up to the total.
    const share = Math.round((total * SPLIT.nbz) / (SPLIT.nbz + SPLIT.nb3) / STEP_MIN) * STEP_MIN;
    const nbzMin = Math.min(Math.max(share, STEP_MIN), total - STEP_MIN);
    return ready(true, { NBZ_II: nbzMin, NB3_PM: total - nbzMin });
  };

  const modes = MODE_IDS.filter((m) => selected.includes(m)).map(judge);
  const computed = modes.filter((m) => m.status === 'ready');
  const lines = FILTER_KINDS.flatMap((kind): ModeLine[] => {
    const asks = computed.flatMap((m) => {
      const min = m.minutes[kind];
      return min === undefined ? [] : [{ min, estimate: kind !== 'BROADBAND' && m.estimate }];
    });
    if (asks.length === 0) return [];
    const minutes = Math.max(...asks.map((a) => a.min));
    // A filter's largest ask is an estimate only when no engine number reaches it.
    const estimate = asks.every((a) => a.min < minutes || a.estimate);
    if (kind === 'BROADBAND') return [{ kind, filterId: null, name: 'Broadband', minutes, estimate, lines: [] }];
    const { result, filters } = engine();
    const filter = filters[kind] as NbFilterInput;
    return [{ kind, filterId: filter.id, name: filter.name, minutes, estimate, lines: result.needed.filter((l) => has(filter, LINE_NM[l])) }];
  });
  return { lines, modes, warnings: computed.some((m) => m.estimate) ? [SHO_WARNING] : [] };
}
