// Messier page data: which Messier numbers the gallery has captured, grouped into cards.
// Pure functions over metadata.json, so a new photo with `catalogDesignation: "M44"` appears with no code edit.

export interface MessierCatalogRow {
  number: number;
  name: string | null;
  type: string;
  constellation: string;
}

/** The fields of a metadata.json entry this page reads. */
export interface MessierMetaEntry {
  catalogDesignation?: string | string[];
  objectName?: string | string[];
  subcategory?: string;
  ota?: string;
  dateTaken?: string;
  /** Optional hand pick: this frame is the card's headline photo. */
  messierPrimary?: boolean;
}

/** A photo file on disk: where it is served from and its pixel size. */
export interface MessierFile {
  src: string;
  width: number;
  height: number;
}

export interface MessierFrame extends MessierFile {
  filename: string;
  numbers: number[];
  objectName: string;
  /** Telescope as recorded; empty when none is. */
  scope: string;
  dateTaken: string;
  /** Sortable month index of `dateTaken`; 0 when it cannot be read. */
  dateValue: number;
  wideField: boolean;
  primary: boolean;
}

export interface MessierCardData {
  /** Anchor id, `m-<lowest number>`. */
  id: string;
  /** Every Messier number this card covers, ascending (M81 and M82 share one). */
  numbers: number[];
  name: string;
  /** The headline frame first, then the other frames newest first. */
  frames: MessierFrame[];
}

export interface MessierDecade {
  /** First number of the decade: 1, 11, 21 ... 101. */
  start: number;
  end: number;
  label: string;
  capturedCount: number;
  cards: MessierCardData[];
}

export interface MessierPage {
  captured: number[];
  missing: MessierCatalogRow[];
  total: number;
  /** Anchor id of the card for each captured number. */
  cardIdByNumber: Record<number, string>;
  decades: MessierDecade[];
}

export const MESSIER_TOTAL = 110;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const asText = (v: string | string[] | undefined): string => (Array.isArray(v) ? v.join(', ') : v ?? '');

/** Messier numbers 1-110 in a designation. NGC, IC, Caldwell and Sh2 numbers never match. */
export function parseMessierNumbers(designation: string | string[] | undefined): number[] {
  const found = new Set<number>();
  for (const m of asText(designation).matchAll(/\bM\s?(\d{1,3})\b/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= MESSIER_TOTAL) found.add(n);
  }
  return [...found].sort((a, b) => a - b);
}

/** "July, 2025" -> a sortable number; 0 when the date is missing or unreadable. */
export function dateValue(dateTaken: string | undefined): number {
  const m = (dateTaken ?? '').match(/^(\w+),?\s+(\d{4})$/);
  if (!m) return 0;
  const month = MONTHS.indexOf(m[1]);
  return month === -1 ? 0 : Number(m[2]) * 12 + month + 1;
}

/** Headline-photo rule: a `messierPrimary` frame; else a recorded scope that is not wide-field; else newest. */
export function pickHeadline(frames: MessierFrame[]): MessierFrame {
  const pool = (list: MessierFrame[]) => (list.length ? list : null);
  const candidates =
    pool(frames.filter((f) => f.primary)) ??
    pool(frames.filter((f) => f.scope && !f.wideField)) ??
    pool(frames.filter((f) => !f.wideField)) ??
    frames;
  return [...candidates].sort(newestFirst)[0];
}

function newestFirst(a: MessierFrame, b: MessierFrame): number {
  return b.dateValue - a.dateValue || b.filename.localeCompare(a.filename);
}

/** The catalogue's name for an object: its common name, else its type and constellation ("Open cluster in Cygnus"). */
export function catalogName(row: MessierCatalogRow): string {
  return row.name ?? `${row.type} in ${row.constellation}`;
}

/** What a card calls its object: the photo's own name, unless that only repeats the M number. */
function cardName(frame: MessierFrame, catalog: Map<number, MessierCatalogRow>): string {
  if (frame.objectName && !/\b(M|Messier)\s?\d/i.test(frame.objectName)) return frame.objectName;
  const row = catalog.get(frame.numbers[0]);
  if (!row) return frame.objectName;
  return catalogName(row);
}

/** Frames of the gallery's deep-sky photos that carry a Messier number. Entries without a file on disk are left out. */
export function messierFrames(
  metadata: Record<string, MessierMetaEntry>,
  files: Record<string, MessierFile>
): MessierFrame[] {
  const frames: MessierFrame[] = [];
  for (const [filename, meta] of Object.entries(metadata)) {
    if (!(meta.subcategory ?? '').startsWith('deep-sky')) continue;
    const numbers = parseMessierNumbers(meta.catalogDesignation);
    const file = files[filename];
    if (!numbers.length || !file) continue;
    frames.push({
      ...file,
      filename,
      numbers,
      objectName: asText(meta.objectName).trim(),
      scope: (meta.ota ?? '').trim(),
      dateTaken: (meta.dateTaken ?? '').trim(),
      dateValue: dateValue(meta.dateTaken),
      wideField: (meta.subcategory ?? '').includes('wide-field'),
      primary: meta.messierPrimary === true,
    });
  }
  return frames;
}

/** Everything the page shows, derived from the metadata and the 110-row catalogue. */
export function buildMessierPage(
  metadata: Record<string, MessierMetaEntry>,
  files: Record<string, MessierFile>,
  catalogRows: MessierCatalogRow[]
): MessierPage {
  const catalog = new Map(catalogRows.map((r) => [r.number, r]));
  const frames = messierFrames(metadata, files);

  // Frames that share a number belong to one card (M81 + M82, M65 + M66, and every frame of M13).
  const parent = new Map<number, number>();
  const find = (n: number): number => {
    let root = n;
    while (parent.get(root) !== root) root = parent.get(root)!;
    return root;
  };
  for (const f of frames) for (const n of f.numbers) if (!parent.has(n)) parent.set(n, n);
  for (const f of frames) {
    const root = find(f.numbers[0]);
    for (const n of f.numbers) parent.set(find(n), root);
  }

  const groups = new Map<number, { numbers: Set<number>; frames: MessierFrame[] }>();
  for (const f of frames) {
    const root = find(f.numbers[0]);
    const g = groups.get(root) ?? { numbers: new Set<number>(), frames: [] };
    f.numbers.forEach((n) => g.numbers.add(n));
    g.frames.push(f);
    groups.set(root, g);
  }

  const cards: MessierCardData[] = [...groups.values()]
    .map((g) => {
      const numbers = [...g.numbers].sort((a, b) => a - b);
      const headline = pickHeadline(g.frames);
      const others = g.frames.filter((f) => f !== headline).sort(newestFirst);
      return {
        id: `m-${numbers[0]}`,
        numbers,
        name: cardName(headline, catalog),
        frames: [headline, ...others],
      };
    })
    .sort((a, b) => a.numbers[0] - b.numbers[0]);

  const captured = [...new Set(cards.flatMap((c) => c.numbers))].sort((a, b) => a - b);
  const cardIdByNumber: Record<number, string> = {};
  for (const c of cards) for (const n of c.numbers) cardIdByNumber[n] = c.id;

  const decades: MessierDecade[] = [];
  for (let start = 1; start <= MESSIER_TOTAL; start += 10) {
    const end = Math.min(start + 9, MESSIER_TOTAL);
    decades.push({
      start,
      end,
      label: `M${start} - M${end}`,
      capturedCount: captured.filter((n) => n >= start && n <= end).length,
      cards: cards.filter((c) => c.numbers[0] >= start && c.numbers[0] <= end),
    });
  }

  return {
    captured,
    missing: catalogRows.filter((r) => !cardIdByNumber[r.number]),
    total: catalogRows.length,
    cardIdByNumber,
    decades,
  };
}
