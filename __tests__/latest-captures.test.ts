/**
 * @jest-environment node
 */
import metadata from '@/data/metadata.json';
import { pickLatestCaptures, readLatestCaptures, type LatestMetaEntry } from '@/lib/latest-captures';
import { readDeepSkyFiles } from '@/lib/messier-files';
import { globalConfig } from '@/config/global';
import type { MessierFile } from '@/lib/messier';

const file = (name: string): MessierFile => ({ src: `/images/astrophotography/deep-sky/${name}`, width: 10, height: 10 });
const entry = (dateTaken: string, extra: Partial<LatestMetaEntry> = {}): LatestMetaEntry => ({
  subcategory: 'deep-sky/nebulas',
  objectName: 'Obj',
  dateTaken,
  ...extra,
});
const filesFor = (meta: Record<string, LatestMetaEntry>) => Object.fromEntries(Object.keys(meta).map((k) => [k, file(k)]));
const names = (m: Record<string, LatestMetaEntry>, f = filesFor(m), n = 12) => pickLatestCaptures(m, f, n).map((c) => c.filename);

describe('pickLatestCaptures', () => {
  it('orders by date, mixing "Month, YYYY" and "Month YYYY"', () => {
    const m = { 'a.jpg': entry('March, 2005'), 'b.jpg': entry('June 2026'), 'c.jpg': entry('July, 2025') };
    expect(names(m)).toEqual(['b.jpg', 'c.jpg', 'a.jpg']);
  });

  it('caps the list at the count', () => {
    const m = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`p${String(i).padStart(2, '0')}.jpg`, entry(`July, 20${String(i + 1).padStart(2, '0')}`)]));
    expect(names(m)).toHaveLength(12);
    expect(names(m, undefined, 3)).toEqual(['p19.jpg', 'p18.jpg', 'p17.jpg']);
  });

  it('skips metadata entries whose file is not on disk, and non-deep-sky entries', () => {
    const m = { 'a.jpg': entry('July, 2026'), 'gone.jpg': entry('August, 2026'), 'moon.jpg': entry('September, 2026', { subcategory: 'solar-system/lunar' }) };
    expect(names(m, { 'a.jpg': file('a.jpg'), 'moon.jpg': file('moon.jpg') })).toEqual(['a.jpg']);
  });

  it('ranks blank and unreadable dates last', () => {
    const m = { 'blank.jpg': entry(''), 'junk.jpg': entry('sometime in spring'), 'old.jpg': entry('March, 2005') };
    expect(names(m)).toEqual(['old.jpg', 'junk.jpg', 'blank.jpg']);
  });

  it('breaks ties by filename, descending', () => {
    const m = { 'a.jpg': entry('July, 2025'), 'c.jpg': entry('July, 2025'), 'b.jpg': entry('July, 2025') };
    expect(names(m)).toEqual(['c.jpg', 'b.jpg', 'a.jpg']);
  });

  it('puts a synthetic newest photo first with no code change', () => {
    const real = metadata as Record<string, LatestMetaEntry>;
    const m = { ...real, 'new-capture.jpg': entry('December, 2099', { location: 'Fountain Hills, AZ', ota: 'Scope X' }) };
    const f = { ...filesFor(real), 'new-capture.jpg': file('new-capture.jpg') };
    const first = pickLatestCaptures(m, f, 12)[0];
    expect(first.filename).toBe('new-capture.jpg');
    expect(first.ota).toBe('Scope X');
    expect(first.src).toBe('/images/astrophotography/deep-sky/new-capture.jpg');
  });
});

describe('readLatestCaptures (real data)', () => {
  it('returns the configured count of deep-sky files, newest first, each with its own caption', async () => {
    const list = await readLatestCaptures();
    const files = await readDeepSkyFiles();
    const real = metadata as Record<string, LatestMetaEntry>;
    expect(list).toHaveLength(globalConfig.homepage.latestCaptures.count);
    for (const c of list) {
      expect(files[c.filename].src).toBe(c.src);
      expect(c.location).toBe(real[c.filename].location ?? '');
      expect(c.objectName).toBe(real[c.filename].objectName);
    }
  });
});
