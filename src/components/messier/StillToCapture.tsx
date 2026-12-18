'use client';

import { useState } from 'react';
import type { MessierCatalogRow } from '@/lib/messier';
import { catalogName } from '@/lib/messier';

/** Plain text list of the objects not yet captured. Open on desktop, collapsed behind a button on phones. */
export default function StillToCapture({ missing }: { missing: MessierCatalogRow[] }) {
  const [open, setOpen] = useState(false);
  if (missing.length === 0) return null;

  return (
    <section aria-labelledby="messier-missing-heading" className="mt-16">
      <div className="bg-white/5 backdrop-blur-sm rounded-lg border border-white/10 shadow-2xl p-5 md:p-8">
        <div className="flex items-center justify-between gap-4">
          <h2 id="messier-missing-heading" className="text-lg md:text-xl tracking-[0.15em] uppercase text-white">
            Still to capture
          </h2>
          <span className="text-sm text-white/75">{missing.length} left</span>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="messier-missing-list"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden mt-4 w-full rounded-lg border border-white/20 py-3 text-sm text-white hover:bg-white/10"
        >
          {open ? 'Hide the list' : `Show all ${missing.length}`}
        </button>
        <ul
          id="messier-missing-list"
          className={`${open ? 'flex' : 'hidden'} md:flex flex-wrap gap-x-5 gap-y-2 mt-4 text-xs text-white/75`}
        >
          {missing.map((r) => (
            <li key={r.number}>
              <span className="text-white">M{r.number}</span> {catalogName(r)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
