/**
 * @jest-environment node
 */
import metadata from '@/data/metadata.json';
import catalog from '@/data/messier-catalog.json';
import { buildMessierPage, parseMessierNumbers, type MessierFile, type MessierMetaEntry } from '@/lib/messier';
import { readDeepSkyFiles } from '@/lib/messier-files';
import { frameCaption } from '@/components/messier/frame-text';

const EXPECTED = [1, 8, 11, 13, 16, 17, 20, 27, 29, 31, 33, 39, 42, 45, 51, 56, 57, 63, 65, 66, 71, 81, 82, 92, 97, 101, 102, 103, 104];
const meta = metadata as Record<string, MessierMetaEntry>;

let files: Record<string, MessierFile>;
beforeAll(async () => {
  files = await readDeepSkyFiles();
});

describe('Messier page data', () => {
  it('has the 110-row catalogue in order', () => {
    expect(catalog.map((r) => r.number)).toEqual(Array.from({ length: 110 }, (_, i) => i + 1));
  });

  it('lights the 29 captured numbers, with M52 absent (the Bubble Nebula is NGC 7635)', () => {
    const page = buildMessierPage(meta, files, catalog);
    expect(page.captured).toEqual(EXPECTED);
    expect(page.captured).not.toContain(52);
    expect(page.missing).toHaveLength(81);
    expect(page.missing.map((r) => r.number)).toContain(52);
  });

  it('lets M81/M82 and M65/M66 share one card', () => {
    const page = buildMessierPage(meta, files, catalog);
    const cards = page.decades.flatMap((d) => d.cards);
    expect(page.cardIdByNumber[81]).toBe(page.cardIdByNumber[82]);
    expect(page.cardIdByNumber[65]).toBe(page.cardIdByNumber[66]);
    expect(cards.find((c) => c.id === page.cardIdByNumber[81])!.numbers).toEqual([81, 82]);
    expect(cards.find((c) => c.id === page.cardIdByNumber[65])!.numbers).toEqual([65, 66]);
    // One card per object group: 29 numbers, two of them pairs.
    expect(cards).toHaveLength(27);
  });

  it('keeps cards in number order with honest decade tallies', () => {
    const page = buildMessierPage(meta, files, catalog);
    const ids = page.decades.flatMap((d) => d.cards.map((c) => c.numbers[0]));
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(page.decades).toHaveLength(11);
    expect(page.decades.reduce((sum, d) => sum + d.capturedCount, 0)).toBe(29);
    expect(page.decades.every((d) => d.cards.length > 0 || d.capturedCount === 0)).toBe(true);
  });

  it('shows a new M44 entry everywhere with no code change', () => {
    const photo = { src: '/images/astrophotography/deep-sky/star-clusters/m44.jpg', width: 1000, height: 800 };
    const withM44 = {
      ...meta,
      'm44.jpg': { catalogDesignation: 'M44', objectName: 'Beehive Cluster', subcategory: 'deep-sky/star-clusters', ota: 'SeeStar S50', dateTaken: 'December, 2026' },
    };
    const page = buildMessierPage(withM44, { ...files, 'm44.jpg': photo }, catalog);
    expect(page.captured).toHaveLength(30);
    expect(page.captured).toContain(44);
    expect(page.missing.map((r) => r.number)).not.toContain(44);
    const decade = page.decades.find((d) => d.start === 41)!;
    expect(decade.capturedCount).toBe(3);
    expect(decade.cards.map((c) => c.numbers)).toEqual([[42], [44], [45]]);
  });

  it('picks the headline by messierPrimary, then recorded non-wide scope, then newest', () => {
    const page = buildMessierPage(meta, files, catalog);
    const m42 = page.decades.flatMap((d) => d.cards).find((c) => c.numbers[0] === 42)!;
    expect(m42.frames[0].filename).toBe('M42 The Orion Nebula.jpg');
    expect(m42.frames).toHaveLength(2);

    const override = {
      ...meta,
      'm13-pick.jpg': { catalogDesignation: 'M13', subcategory: 'deep-sky/star-clusters', ota: 'Old scope', dateTaken: 'January, 2020', messierPrimary: true },
    };
    const picked = buildMessierPage(override, { ...files, 'm13-pick.jpg': files['M16.jpg'] }, catalog);
    expect(picked.decades.flatMap((d) => d.cards).find((c) => c.numbers[0] === 13)!.frames[0].filename).toBe('m13-pick.jpg');
  });

  it('shows only the date for frames with no recorded scope', () => {
    const page = buildMessierPage(meta, files, catalog);
    const frames = page.decades.flatMap((d) => d.cards.flatMap((c) => c.frames));
    const noScope = frames.filter((f) => !f.scope).map((f) => f.filename).sort();
    expect(noScope).toEqual(
      ['M103.jpg', 'M13-1.jpg', 'M27-2-1.jpg', 'M39.jpg', 'M56.jpg', 'M57-1.jpg', 'M71.jpg', 'M81 and M82-1.jpg', 'M92.jpg', 'Orion-wide-death-valley.jpg'].sort()
    );
    for (const f of frames.filter((f) => !f.scope)) expect(frameCaption(f)).toBe(f.dateTaken.replace(',', ''));
  });

  it('names cards from the catalogue when the photo name only repeats the number', () => {
    const cards = buildMessierPage(meta, files, catalog).decades.flatMap((d) => d.cards);
    const name = (n: number) => cards.find((c) => c.numbers[0] === n)!.name;
    expect(name(39)).toBe('Pyramid Cluster');
    expect(name(71)).toBe('Angelfish Cluster');
    expect(name(13)).toBe('Great Globular Cluster in Hercules');
  });

  it('matches Messier numbers only, never NGC, IC, Caldwell or numbers above 110', () => {
    expect(parseMessierNumbers('NGC 3628, M65, and M66.')).toEqual([65, 66]);
    expect(parseMessierNumbers('M81, M82')).toEqual([81, 82]);
    expect(parseMessierNumbers('NGC7635')).toEqual([]);
    expect(parseMessierNumbers('C27')).toEqual([]);
    expect(parseMessierNumbers('IC 1396')).toEqual([]);
    expect(parseMessierNumbers('M111')).toEqual([]);
    expect(parseMessierNumbers(['M31'])).toEqual([31]);
  });
});
