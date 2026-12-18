import Image from 'next/image';
import type { Metadata } from 'next';
import SiteLayout from '@/components/SiteLayout';
import MessierIntro from '@/components/messier/MessierIntro';
import MessierMap from '@/components/messier/MessierMap';
import MessierDecade from '@/components/messier/MessierDecade';
import StillToCapture from '@/components/messier/StillToCapture';
import { globalConfig } from '@/config/global';
import photoMetadata from '@/data/metadata.json';
import catalog from '@/data/messier-catalog.json';
import { buildMessierPage, type MessierMetaEntry } from '@/lib/messier';
import { readDeepSkyFiles } from '@/lib/messier-files';
import { generateAstrophysicsMetadata } from '@/lib/seo';

export const metadata: Metadata = generateAstrophysicsMetadata(
  'messier',
  'Messier Objects',
  'Which of the 110 Messier objects Four Peaks Observatory has captured, in Messier order, from M1 to M110.',
  '/images/astrophotography/deep-sky/star-clusters/M45 - Pleiades.jpg'
);

export default async function MessierPage() {
  const { messier } = globalConfig;
  const files = await readDeepSkyFiles();
  const page = buildMessierPage(photoMetadata as Record<string, MessierMetaEntry>, files, catalog);

  return (
    <SiteLayout>
      <div className="min-h-screen bg-black overflow-x-clip">
        <div className="fixed inset-0 z-0">
          <Image src={messier.backgroundImage} alt="" fill priority className="object-cover opacity-50" quality={85} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/5 to-black/20" />
        </div>

        <main className="relative z-10 pt-16 pb-16">
          <div className="max-w-6xl mx-auto px-4 md:px-6">
            <h1 className="text-center text-3xl md:text-4xl font-light text-white tracking-[0.2em] mb-10">
              {messier.title.toUpperCase()}
            </h1>
            <MessierIntro portrait={messier.portrait} />
            <div className="mt-12">
              <MessierMap page={page} catalog={catalog} />
            </div>
            {page.decades.map((decade) => (
              <MessierDecade key={decade.start} decade={decade} />
            ))}
            <StillToCapture missing={page.missing} />
          </div>
        </main>
      </div>
    </SiteLayout>
  );
}
