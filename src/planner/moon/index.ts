import * as Astronomy from 'astronomy-engine';
import { bodyAltAz, moonIllumination, toObserver } from '../astro';
import type { AstronomicalNight, Site } from '../astro';
import { moonPhaseLongitudeDeg } from '../astro/bodies';
import type { TimeWindow } from '../horizon';
import { civilNoon, solarNoon, tonightsNight } from '../plan';
import { createNightSky, skyPoint } from '../plan/sky';
import { moonPhaseName } from '../planets';

/**
 * Moon facts and a fine / warn verdict for one night, and for each target on it. Pure code.
 * "The night" is the dark hours: astronomical dusk to dawn, as everywhere in the planner.
 * Rise and set are the almanac's (upper limb on a flat horizon, with refraction); "up" means between them, so it can
 * differ by a few minutes from the per-sample flag of `plan/sky.ts`, which uses the Moon's centre without refraction.
 */

// The verdict thresholds. All four are ESTIMATES: no source gives them.
/** A night is warned when the Moon is at least this lit (percent) ... */
export const MOON_NIGHT_WARN_PERCENT = 50;
/** ... and up for at least this share of the dark hours. */
export const MOON_NIGHT_WARN_UP_SHARE = 0.5;
/** A target is warned when the Moon is at least this lit (percent) ... */
export const MOON_TARGET_WARN_PERCENT = 25;
/** ... and comes closer to it than this (degrees) while up in the dark hours. */
export const MOON_TARGET_WARN_SEPARATION_DEG = 40;

const HOUR_MS = 3600000;
const SEPARATION_STEP_MIN = 5;

export type MoonVerdict = { verdict: 'fine'; reason: null } | { verdict: 'warn'; reason: string };

const FINE = { verdict: 'fine', reason: null } as const;

/** The length of the dark window: minutes under an hour, so a short one never reads as zero. */
function darkWindow(darkHours: number): string {
  const minutes = Math.round(darkHours * 60);
  if (minutes < 2) return 'a dark window under 2 minutes long';
  return minutes < 60 ? `the ${minutes} dark minutes` : `the ${darkHours.toFixed(1)} dark hours`;
}

export function moonNightVerdict(illuminatedPercent: number, upHours: number, darkHours: number): MoonVerdict {
  if (illuminatedPercent < MOON_NIGHT_WARN_PERCENT || upHours / darkHours < MOON_NIGHT_WARN_UP_SHARE) return FINE;
  // The share is given as a percent, rounded down: never above the truth, and never under half on a warned night.
  const upPercent = Math.floor((upHours / darkHours) * 100);
  return { verdict: 'warn', reason: `Moon ${Math.round(illuminatedPercent)}% lit, up ${upPercent}% of ${darkWindow(darkHours)}.` };
}

/** `separationDeg` null: the Moon is never up in the dark hours. */
export function moonTargetVerdict(illuminatedPercent: number, separationDeg: number | null): MoonVerdict {
  if (separationDeg === null || illuminatedPercent < MOON_TARGET_WARN_PERCENT || separationDeg >= MOON_TARGET_WARN_SEPARATION_DEG) return FINE;
  // Rounded down, so a warned 39.9 never reads as the threshold itself.
  return { verdict: 'warn', reason: `Moon ${Math.round(illuminatedPercent)}% lit, ${Math.floor(separationDeg)}° from the target at its closest.` };
}

export interface MoonTargetInput {
  id: string;
  raHours: number;
  decDeg: number;
}

export type MoonTarget = MoonVerdict & {
  id: string;
  /** Smallest Moon-target separation while the Moon is up in the dark hours; null when it never is. */
  separationDeg: number | null;
};

export type MoonNight = MoonVerdict & {
  /** 'none': it never gets dark. 'polar-night': dark all day, with no dusk or dawn, so no hours are measured. */
  nightKind: AstronomicalNight['kind'];
  phaseName: ReturnType<typeof moonPhaseName>;
  /** At the middle of the dark hours, or at the local midnight after the date when there are none. */
  illuminatedPercent: number;
  /** Moonrise and moonset between dusk and dawn; null when there is none then. With two rises or two sets in one night, the first of each. */
  rise: Date | null;
  set: Date | null;
  /** 0 when it never gets dark; null in a polar night. */
  darkHours: number | null;
  /** Dark hours with the Moon up; null in a polar night. */
  upHours: number | null;
  /** upHours / darkHours, 0 to 1; null without dark hours to divide by. */
  upShare: number | null;
  /** One per input target, in the input's order. */
  targets: MoonTarget[];
};

export interface MoonNightInput {
  site: Site;
  /** Local calendar date of the evening, YYYY-MM-DD. */
  date: string;
  /** The site's IANA time zone; absent: the date is read at the site's mean solar time. */
  timeZone?: string;
  targets?: readonly MoonTargetInput[];
}

interface MoonEvent {
  kind: 'rise' | 'set';
  time: Date;
}

/** Every moonrise and moonset from `start` to `end`, in time order. */
function moonEvents(site: Site, start: Date, end: Date): MoonEvent[] {
  const observer = toObserver(site);
  const events: MoonEvent[] = [];
  for (const [kind, direction] of [['rise', 1], ['set', -1]] as const) {
    let from = start;
    while (from < end) {
      const found = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, direction, from, (end.getTime() - from.getTime()) / 86400000);
      if (!found || found.date > end) break;
      events.push({ kind, time: found.date });
      from = new Date(found.date.getTime() + 60000);
    }
  }
  return events.sort((a, b) => a.time.getTime() - b.time.getTime());
}

/** The stretches of `start` to `end` with the Moon up. */
function upWindows(site: Site, start: Date, end: Date, events: readonly MoonEvent[]): TimeWindow[] {
  // With no event the Moon stays on one side of the horizon all night; with one, the first tells which side it began on.
  const upAtStart = events.length > 0 ? events[0].kind === 'set' : bodyAltAz('Moon', new Date((start.getTime() + end.getTime()) / 2), site).altitude > 0;
  const windows: TimeWindow[] = [];
  let since: Date | null = upAtStart ? start : null;
  for (const e of events) {
    if (e.kind === 'rise') since = e.time;
    else if (since) {
      windows.push({ start: since, end: e.time });
      since = null;
    }
  }
  if (since) windows.push({ start: since, end });
  return windows.filter((w) => w.end > w.start);
}

export function moonOnNight(input: MoonNightInput): MoonNight {
  const { site, date, timeZone } = input;
  // Built first, so a bad position throws whether or not the Moon is up.
  const points = (input.targets ?? []).map((t) => ({ id: t.id, point: skyPoint(t.raHours, t.decDeg) }));
  const night = tonightsNight(site, date, timeZone);
  const dark = night.kind === 'normal' ? { start: night.start as Date, end: night.end as Date } : null;
  const noon = timeZone ? civilNoon(date, timeZone) : solarNoon(date, site.longitude);
  const at = new Date(dark ? (dark.start.getTime() + dark.end.getTime()) / 2 : noon.getTime() + 12 * HOUR_MS);
  const illuminatedPercent = moonIllumination(at) * 100;

  const events = dark ? moonEvents(site, dark.start, dark.end) : [];
  const windows = dark ? upWindows(site, dark.start, dark.end, events) : [];
  const darkHours = dark ? (dark.end.getTime() - dark.start.getTime()) / HOUR_MS : night.kind === 'none' ? 0 : null;
  const upHours = darkHours === null ? null : windows.reduce((sum, w) => sum + (w.end.getTime() - w.start.getTime()), 0) / HOUR_MS;

  // The Moon's positions through each up window, worked out once for all targets.
  const skies = points.length > 0 ? windows.map((w) => createNightSky(site, w.start, w.end, SEPARATION_STEP_MIN)) : [];
  const targets = points.map(({ id, point }): MoonTarget => {
    let separationDeg: number | null = null;
    for (const sky of skies) {
      for (let k = 0; k < sky.times.length; k++) separationDeg = Math.min(separationDeg ?? 180, sky.moonSeparationAt(point, k));
    }
    return { id, separationDeg, ...moonTargetVerdict(illuminatedPercent, separationDeg) };
  });

  return {
    nightKind: night.kind,
    phaseName: moonPhaseName(moonPhaseLongitudeDeg(at)),
    illuminatedPercent,
    rise: events.find((e) => e.kind === 'rise')?.time ?? null,
    set: events.find((e) => e.kind === 'set')?.time ?? null,
    darkHours,
    upHours,
    upShare: darkHours && upHours !== null ? upHours / darkHours : null,
    targets,
    ...(darkHours && upHours !== null ? moonNightVerdict(illuminatedPercent, upHours, darkHours) : FINE),
  };
}
