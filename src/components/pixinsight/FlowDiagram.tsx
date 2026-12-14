import React from 'react';
import type { DiagramNode, Tone } from '@/data/pixinsight-flows';

const TONES: Record<Tone, string> = {
  broadband: 'border-white/60 bg-white/10 text-white',
  nbz: 'border-red-400/70 bg-red-500/15 text-red-100',
  nb3: 'border-orange-400/70 bg-orange-500/15 text-orange-100',
  process: 'border-white/20 bg-white/5 text-white/90',
  result: 'border-yellow-400 bg-yellow-400/10 text-yellow-300',
};

const columns = (row: DiagramNode[]) => row.reduce((total, node) => total + (node.span ?? 1), 0);

const grid = (count: number) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

function Arrow() {
  return (
    <svg aria-hidden="true" width="14" height="22" viewBox="0 0 14 22" className="mx-auto text-yellow-400/80">
      <path d="M7 1v18M2 15l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Top-to-bottom flow drawing; side-by-side nodes are parallel lanes. */
export default function FlowDiagram({ title, rows }: { title: string; rows: DiagramNode[][] }) {
  return (
    <figure aria-label={`${title} flow diagram`} className="mx-auto my-6 max-w-xl">
      {rows.map((row, index) => {
        const previous = rows[index - 1];
        // One arrow per lane while lanes continue; a single arrow where they merge or split.
        const perLane = previous && row.length > 1 && columns(previous) === columns(row);
        return (
          <React.Fragment key={index}>
            {previous && (
              <div className="grid gap-2 py-1" style={grid(perLane ? columns(row) : 1)}>
                {(perLane ? row : [{ text: '' }]).map((node: DiagramNode, lane) => (
                  <div key={lane} style={{ gridColumn: `span ${node.span ?? 1}` }}>
                    <Arrow />
                  </div>
                ))}
              </div>
            )}
            <div className="grid gap-2" style={grid(columns(row))}>
              {row.map((node) => (
                <div
                  key={node.text}
                  style={{ gridColumn: `span ${node.span ?? 1}` }}
                  className={`flex min-w-0 items-center justify-center rounded-lg border px-2 py-2.5 text-center text-xs leading-snug [overflow-wrap:anywhere] sm:text-sm ${TONES[node.tone ?? 'process']}`}
                >
                  {node.text}
                </div>
              ))}
            </div>
          </React.Fragment>
        );
      })}
    </figure>
  );
}
