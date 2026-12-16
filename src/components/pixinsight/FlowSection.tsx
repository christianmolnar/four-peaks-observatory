import React from 'react';
import Link from 'next/link';
import CodeBlock from './CodeBlock';
import FlowDiagram from './FlowDiagram';
import { PIXELMATH_IDENTIFIER_NOTE, PREPARE_HREF, type Flow } from '@/data/pixinsight-flows';

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-8 mb-3 text-lg tracking-[0.1em] text-yellow-400">{children}</h3>;
}

export function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-white/85">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function FlowSection({ flow }: { flow: Flow }) {
  const firstMath = flow.steps.find((step) => step.math);
  return (
    <section id={flow.id} className="scroll-mt-40 rounded-xl border border-white/10 bg-black/70 p-4 sm:p-8">
      <h2 className="text-2xl tracking-wide text-white md:text-3xl">{flow.title}</h2>
      <p className="mt-2 text-xs uppercase tracking-[0.2em] text-white/50">{flow.filters}</p>
      <p className="mt-3 text-white/80">{flow.summary}</p>

      <FlowDiagram title={flow.title} rows={flow.diagram} />

      <Heading>What you need</Heading>
      <Bullets items={flow.needs} />

      <Heading>Steps</Heading>
      <ol data-steps className="list-decimal space-y-3 pl-6 text-white/85 marker:text-yellow-400">
        {flow.steps.map((step) => (
          <li key={step.text} className="min-w-0">
            {step.text}
            {step.prepare && (
              <>
                {' '}
                <Link href={PREPARE_HREF} className="text-yellow-400 underline underline-offset-4">
                  Prepare your masters
                </Link>
              </>
            )}
            {step === firstMath && <p className="mt-2 text-white/70">{PIXELMATH_IDENTIFIER_NOTE}</p>}
            {step.math?.map((math) => <CodeBlock key={math.label} {...math} />)}
          </li>
        ))}
      </ol>

      <Heading>What to check</Heading>
      <Bullets items={flow.checks} />

      <Heading>What you save</Heading>
      <p className="text-white/85">
        <span className="font-mono text-yellow-200 [overflow-wrap:anywhere]">{flow.save}</span>
      </p>
      <p className="mt-2 text-white/70">{flow.result}</p>

      {flow.notes && (
        <aside className="mt-6 rounded-lg border-l-2 border-yellow-400/60 bg-white/5 p-4">
          <p className="mb-2 tracking-wide text-yellow-400">{flow.notes.title}</p>
          <Bullets items={flow.notes.text} />
        </aside>
      )}
    </section>
  );
}
