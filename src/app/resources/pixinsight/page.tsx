import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import PixInsightPage from '@/components/pixinsight/PixInsightPage';
import CodeBlock from '@/components/pixinsight/CodeBlock';
import { Bullets } from '@/components/pixinsight/FlowSection';
import {
  APPROXIMATION_CAVEATS,
  FILTERS,
  FLOW_PICKER,
  OBJECT_TYPES,
  PIXELMATH_IDENTIFIER_NOTE,
  PIXINSIGHT_PATHS,
  PREPARATION,
  QUALITY_RULES,
} from '@/data/pixinsight-flows';

const description =
  'PixInsight processing flows for broadband, natural color with Hα, OIII and SII, HOO and SHO: pick a flow, see which filters you need and prepare your masters.';

export const metadata: Metadata = {
  title: 'PixInsight Processing Flows',
  description,
  alternates: { canonical: PIXINSIGHT_PATHS.start },
  openGraph: { title: 'PixInsight Processing Flows - Four Peaks Observatory', description, type: 'article' },
};

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-40 rounded-xl border border-white/10 bg-black/70 p-4 sm:p-8">
      <h2 className="mb-5 text-2xl tracking-wide text-white md:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

const linkClass = 'text-yellow-400 underline underline-offset-4';

const FIRST_MATH_STEP = PREPARATION.find((step) => step.math);

export default function PixInsightStartPage() {
  return (
    <PixInsightPage
      title="PixInsight Processing Flows"
      intro="Start here. Pick your flow, check the filters you need, prepare your masters once, then follow the flow."
      current={PIXINSIGHT_PATHS.start}
    >
      <Panel id="pick" title="Pick your flow">
        <ul className="space-y-2">
          {FLOW_PICKER.map(({ want, flow }) => (
            <li key={flow.href}>
              <Link href={flow.href} className="block rounded-lg border border-white/10 p-3 hover:border-yellow-400">
                <span className="block text-white">{want}</span>
                <span className="block text-sm text-yellow-400">{flow.title}</span>
                <span className="block text-xs text-white/50">Filters: {flow.filters}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-white/60">
          Capture broadband, NBZ-II and NB3-PM once, then process the same masters into several versions.
        </p>
      </Panel>

      <Panel id="filters" title="What each filter adds">
        <table className="block w-full text-left sm:table">
          <thead className="sr-only sm:not-sr-only">
            <tr className="text-sm text-yellow-400">
              <th scope="col" className="py-2 pr-4">Filter</th>
              <th scope="col" className="py-2 pr-4">Captures</th>
              <th scope="col" className="py-2">What it adds</th>
            </tr>
          </thead>
          <tbody className="block sm:table-row-group">
            {FILTERS.map((filter) => (
              <tr key={filter.name} className="block border-t border-white/10 py-3 align-top sm:table-row">
                <th scope="row" className="block text-white sm:table-cell sm:py-3 sm:pr-4">{filter.name}</th>
                <td className="block text-sm text-white/60 sm:table-cell sm:py-3 sm:pr-4">{filter.captures}</td>
                <td className="block text-white/85 sm:table-cell sm:py-3">{filter.adds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel id="objects" title="Recommended flows by object type">
        <ul className="divide-y divide-white/10">
          {OBJECT_TYPES.map((object) => (
            <li key={object.type} className="py-3">
              <p className="text-white">
                {object.type} <span className="text-sm text-white/50">({object.examples})</span>
              </p>
              <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {object.flows.map((flow) => (
                  <Link key={flow.href} href={flow.href} className={linkClass}>
                    {flow.title}
                  </Link>
                ))}
              </p>
              {object.note && <p className="mt-1 text-sm text-white/70">{object.note}</p>}
            </li>
          ))}
        </ul>
      </Panel>

      <Panel id="prepare" title="Prepare your masters">
        <p className="mb-6 text-white/80">Done once; every flow starts from here.</p>
        <ol className="list-decimal space-y-6 pl-6 text-white/85 marker:text-yellow-400">
          {PREPARATION.map((step) => (
            <li key={step.title} className="min-w-0">
              <h3 className="mb-2 text-lg tracking-wide text-yellow-400">{step.title}</h3>
              <Bullets items={step.points} />
              {step === FIRST_MATH_STEP && <p className="mt-2 text-white/70">{PIXELMATH_IDENTIFIER_NOTE}</p>}
              {step.math?.map((math) => <CodeBlock key={math.label} {...math} />)}
            </li>
          ))}
        </ol>

        <aside className="mt-8 rounded-lg border-l-2 border-yellow-400/60 bg-white/5 p-4">
          <h3 className="mb-2 tracking-wide text-yellow-400">The channel math is an approximation</h3>
          <Bullets items={APPROXIMATION_CAVEATS} />
        </aside>

        <h3 className="mt-8 mb-3 text-lg tracking-wide text-yellow-400">Rules for every flow</h3>
        <Bullets items={QUALITY_RULES} />
      </Panel>
    </PixInsightPage>
  );
}
