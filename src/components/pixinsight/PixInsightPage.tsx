import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import SiteLayout from '@/components/SiteLayout';
import FlowSection from './FlowSection';
import { PIXINSIGHT_PATHS, type Flow } from '@/data/pixinsight-flows';
import { globalConfig } from '@/config/global';

const PAGES = [
  { label: 'Start here', href: PIXINSIGHT_PATHS.start },
  { label: 'Natural color', href: PIXINSIGHT_PATHS.natural },
  { label: 'Narrowband', href: PIXINSIGHT_PATHS.narrowband },
];

interface PixInsightPageProps {
  title: string;
  intro: string;
  current: string;
  children: React.ReactNode;
}

export default function PixInsightPage({ title, intro, current, children }: PixInsightPageProps) {
  return (
    <SiteLayout>
      <div className="min-h-screen bg-black">
        <div className="fixed inset-0 z-0">
          <Image src={globalConfig.resources.backgroundImage} alt="" fill className="object-cover opacity-40" quality={85} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-black/60" />
        </div>

        <main className="relative z-10 pt-8 pb-16 md:pt-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <header className="mb-10 text-center">
              <h1 className="mb-5 text-2xl tracking-[0.15em] text-white md:text-4xl md:tracking-[0.2em]">
                {title.toUpperCase()}
              </h1>
              <p className="mx-auto max-w-3xl text-lg leading-relaxed text-white/80">{intro}</p>
              <nav aria-label="PixInsight pages" className="mt-6 flex flex-wrap justify-center gap-2">
                {PAGES.map((page) => (
                  <Link
                    key={page.href}
                    href={page.href}
                    aria-current={page.href === current ? 'page' : undefined}
                    className={`rounded-full border px-4 py-1.5 text-sm tracking-wide ${
                      page.href === current
                        ? 'border-yellow-400 bg-black/70 text-yellow-400'
                        : 'border-white/20 bg-black/50 text-white hover:border-white/60'
                    }`}
                  >
                    {page.label}
                  </Link>
                ))}
              </nav>
            </header>
            <div className="space-y-10">{children}</div>
          </div>
        </main>
      </div>
    </SiteLayout>
  );
}

/** In-page links to each flow, followed by the flows themselves. */
export function FlowList({ flows }: { flows: Flow[] }) {
  return (
    <>
      <nav aria-label="Flows on this page" className="rounded-xl border border-white/10 bg-black/70 p-4">
        <ul className="grid gap-2 sm:grid-cols-2">
          {flows.map((flow) => (
            <li key={flow.id}>
              <a href={`#${flow.id}`} className="block h-full rounded-lg border border-white/10 p-3 hover:border-yellow-400">
                <span className="block text-white">{flow.title}</span>
                <span className="block text-xs text-white/50">{flow.filters}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {flows.map((flow) => (
        <FlowSection key={flow.id} flow={flow} />
      ))}
    </>
  );
}
