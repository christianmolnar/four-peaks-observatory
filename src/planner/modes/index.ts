import { BROAD_BAND_NM } from '../filtermix';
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

const has = (f: NbFilterInput, nm: number, maxWidth = Infinity): boolean =>
  (f.bands ?? []).some((b) => Math.abs(b.centreNm - nm) <= BAND_TOLERANCE_NM && b.widthNm <= maxWidth);
/** The engine does not judge a filter with a broadband-wide band, so such a filter is neither kind. */
const isNarrow = (f: NbFilterInput): boolean => (f.bands ?? []).every((b) => b.widthNm < BROAD_BAND_NM);

const KINDS: Record<NarrowKind, { missing: string; is: (f: NbFilterInput) => boolean }> = {
  NBZ_II: { missing: 'NBZ II-type filter (Ha and OIII)', is: (f) => isNarrow(f) && !has(f, SII_NM) && has(f, HA_NM) && has(f, OIII_NM, NBZ_OIII_MAX_NM) },
  NB3_PM: { missing: 'NB3-PM-type filter (SII and OIII)', is: (f) => isNarrow(f) && has(f, SII_NM) && has(f, OIII_NM) },
};

/**
 * The gear's filter of one kind, known by its passbands. With several, the one the engine rates: recommended first, then the higher gain on this target and
 * train. The id only settles filters the engine cannot tell apart.
 */
function pick(kind: NarrowKind, gear: readonly NbFilterInput[], result: NbResult): { id: string; name: string } | null {
  const rank = (id: string): [number, number] => {
    const r = result.filters.find((f) => f.filterId === id);
    return [r?.minutes ?? 0, r?.gain ?? 0];
  };
  const found = gear.filter(KINDS[kind].is).sort((a, b) => {
    const [aMin, aGain] = rank(a.id);
    const [bMin, bGain] = rank(b.id);
    return Number(bMin > 0) - Number(aMin > 0) || bGain - aGain || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
  return found[0] ?? null;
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
 * filters are the gear. Throws RangeError for an unknown mode id or an input the engine cannot use.
 */
export function planModes(input: NbInput, selected: readonly ModeId[]): ModePlan {
  const unknown = selected.filter((m) => !MODE_IDS.includes(m));
  if (unknown.length > 0) throw new RangeError(`planModes: unknown mode: ${unknown.join(', ')}`);
  const result = narrowbandHours(input);
  const broadbandMin = Math.round(input.broadbandHours * 60);
  const filters: Record<NarrowKind, { id: string; name: string } | null> = {
    NBZ_II: pick('NBZ_II', input.filters, result),
    NB3_PM: pick('NB3_PM', input.filters, result),
  };
  const planned = (ids: readonly string[]): number => narrowbandPlan(result, new Set(ids)).reduce((t, l) => t + l.minutes, 0);
  const recommendedMin = planned(result.filters.filter((f) => f.minutes > 0).map((f) => f.filterId));

  const judge = (mode: ModeId): ModeStatus => {
    const need = MODE_FILTERS[mode].filter((k): k is NarrowKind => k !== 'BROADBAND');
    const refused = (reason: string): ModeStatus => ({ mode, status: 'refused', reason });
    const ready = (estimate: boolean, narrow: Partial<Record<NarrowKind, number>>): ModeStatus => ({ mode, status: 'ready', estimate, minutes: { BROADBAND: broadbandMin, ...narrow } });
    if (need.length === 0) return ready(false, {});
    const missing = need.filter((k) => filters[k] === null);
    if (missing.length > 0) return refused(`Missing from your gear: ${missing.map((k) => KINDS[k].missing).join(', ')}.`);
    // `needed` is empty for a gated target too.
    if (result.needed.length === 0) return refused('This target has no Ha, OIII or SII worth shooting.');
    if (recommendedMin === 0) return refused('No narrowband time is recommended for this target.');
    if (need.length === 1) {
      const nbz = filters.NBZ_II as { id: string; name: string };
      const alone = planned([nbz.id]);
      return alone > 0 ? ready(false, { NBZ_II: alone }) : refused(`No ${nbz.name} time is recommended for this target.`);
    }
    // In the engine's own step; both shares stay above 0 and add up to the recommended total.
    const share = Math.round((recommendedMin * SPLIT.nbz) / (SPLIT.nbz + SPLIT.nb3) / STEP_MIN) * STEP_MIN;
    const nbzMin = Math.min(Math.max(share, STEP_MIN), recommendedMin - STEP_MIN);
    return ready(true, { NBZ_II: nbzMin, NB3_PM: recommendedMin - nbzMin });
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
    const filter = kind === 'BROADBAND' ? { id: null, name: 'Broadband' } : (filters[kind] as { id: string; name: string });
    return [{ kind, filterId: filter.id, name: filter.name, minutes, estimate }];
  });
  return { lines, modes, warnings: computed.some((m) => m.estimate) ? [SHO_WARNING] : [] };
}
