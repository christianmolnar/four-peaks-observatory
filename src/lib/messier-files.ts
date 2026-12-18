import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import type { MessierFile } from '@/lib/messier';

const IMAGE_ROOT = path.join(process.cwd(), 'public', 'images');
const DEEP_SKY = path.join(IMAGE_ROOT, 'astrophotography', 'deep-sky');

function* walk(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (/\.(jpe?g|png|webp|avif)$/i.test(entry.name)) yield full;
  }
}

/** Every deep-sky photo by filename, with the URL it is served from and its pixel size. Server only. */
export async function readDeepSkyFiles(): Promise<Record<string, MessierFile>> {
  const files: Record<string, MessierFile> = {};
  for (const full of walk(DEEP_SKY)) {
    const filename = path.basename(full);
    if (files[filename]) throw new Error(`Two deep-sky photos are named ${filename}; metadata.json cannot tell them apart.`);
    const { width, height } = await sharp(full).metadata();
    if (!width || !height) throw new Error(`Cannot read the size of ${full}`);
    files[filename] = { src: '/images/' + path.relative(IMAGE_ROOT, full).split(path.sep).join('/'), width, height };
  }
  return files;
}
