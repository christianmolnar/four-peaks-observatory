// Home page "Latest Captures": the newest deep-sky photos by date taken.
// Pure over metadata.json plus the deep-sky files on disk, so a new photo with a newer `dateTaken` leads with no code edit.
import metadata from '@/data/metadata.json';
import { globalConfig } from '@/config/global';
import { dateValue, type MessierFile } from '@/lib/messier';
import { readDeepSkyFiles } from '@/lib/messier-files';

/** The fields of a metadata.json entry the carousel shows. */
export interface LatestMetaEntry {
  subcategory?: string;
  catalogDesignation?: string | string[];
  objectName?: string | string[];
  location?: string;
  ota?: string;
  camera?: string;
  mount?: string;
  equipment?: string;
  exposure?: string;
  description?: string;
  dateTaken?: string;
}

/** One carousel slide: the file it is served from and the caption fields of its own metadata entry. */
export interface LatestCapture {
  src: string;
  alt: string;
  filename: string;
  catalogDesignation: string;
  objectName: string;
  location: string;
  ota: string;
  camera: string;
  mount: string;
  equipment: string;
  exposure: string;
  description: string;
  dateTaken: string;
}

const asText = (v: string | string[] | undefined): string => (Array.isArray(v) ? v.join(', ') : v ?? '');

/**
 * Newest `count` deep-sky photos that exist on disk.
 * Order: parsed `dateTaken` (month and year, see `dateValue`) newest first; entries whose date is blank
 * or unreadable rank last; ties break by filename, descending (same rule as the Messier page).
 */
export function pickLatestCaptures(
  meta: Record<string, LatestMetaEntry>,
  files: Record<string, MessierFile>,
  count: number,
): LatestCapture[] {
  return Object.entries(meta)
    .filter(([filename, e]) => (e.subcategory ?? '').startsWith('deep-sky/') && filename in files)
    .map(([filename, e]) => ({ filename, e, value: dateValue(e.dateTaken) }))
    .sort((a, b) => b.value - a.value || b.filename.localeCompare(a.filename))
    .slice(0, count)
    .map(({ filename, e }) => ({
      src: files[filename].src,
      alt: asText(e.objectName) || filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '),
      filename,
      catalogDesignation: asText(e.catalogDesignation),
      objectName: asText(e.objectName),
      location: e.location ?? '',
      ota: e.ota ?? '',
      camera: e.camera ?? '',
      mount: e.mount ?? '',
      equipment: e.equipment ?? '',
      exposure: e.exposure ?? '',
      description: e.description ?? '',
      dateTaken: e.dateTaken ?? '',
    }));
}

/** The home page list. Server only (reads the deep-sky folder at build time). */
export async function readLatestCaptures(): Promise<LatestCapture[]> {
  return pickLatestCaptures(
    metadata as Record<string, LatestMetaEntry>,
    await readDeepSkyFiles(),
    globalConfig.homepage.latestCaptures.count,
  );
}
