import type { MessierCatalogRow, MessierPage } from '@/lib/messier';
import { catalogName } from '@/lib/messier';

interface Props {
  page: Pick<MessierPage, 'captured' | 'total' | 'cardIdByNumber'>;
  catalog: MessierCatalogRow[];
}

/** The tally line and the 10 x 11 map. Captured numbers are ringed links to their card; the rest are quiet dots. */
export default function MessierMap({ page, catalog }: Props) {
  const rows: MessierCatalogRow[][] = [];
  for (let i = 0; i < catalog.length; i += 10) rows.push(catalog.slice(i, i + 10));

  return (
    <section aria-labelledby="messier-map-heading" className="-mx-2 sm:mx-0">
      <h2 id="messier-map-heading" className="sr-only">
        Messier map
      </h2>
      <p className="text-center text-white mb-4">
        <span className="text-[44px] md:text-[56px] leading-none text-amber-400 align-middle">{page.captured.length}</span>
        <span className="text-lg md:text-xl tracking-wide align-middle"> of {page.total} Messier objects captured</span>
      </p>
      <p className="text-center text-xs text-white/75 mb-3">
        <span aria-hidden="true" className="inline-block align-middle w-4 h-4 mr-1 rounded border border-amber-400 text-amber-400 text-[9px] leading-[14px]">
          M
        </span>
        ringed number = captured, tap to jump to the photo &nbsp;&middot;&nbsp;
        <span aria-hidden="true" className="inline-block align-middle w-1.5 h-1.5 mx-1 rounded-full bg-white/25" />
        dot = not yet
      </p>
      <div className="max-w-[640px] mx-auto bg-white/5 backdrop-blur-sm rounded-lg border border-white/10 shadow-2xl p-0.5 sm:p-4">
        {rows.map((row) => (
          <div
            key={row[0].number}
            className="grid grid-cols-[24px_repeat(10,minmax(0,1fr))] sm:grid-cols-[44px_repeat(10,minmax(0,1fr))] gap-x-px gap-y-px sm:gap-1 mb-px sm:mb-1"
          >
            <span aria-hidden="true" className="self-center text-[10px] sm:text-xs text-white/70">
              M{row[0].number}
            </span>
            {row.map((r) => {
              const id = page.cardIdByNumber[r.number];
              return id ? (
                <a
                  key={r.number}
                  href={`#${id}`}
                  aria-label={`M${r.number} ${catalogName(r)}, jump to photo`}
                  className="flex items-center justify-center aspect-square min-w-0 rounded-md border border-amber-400 text-amber-400 bg-amber-400/10 text-[10px] sm:text-sm shadow-[0_0_12px_rgba(245,158,11,0.35)] hover:bg-amber-400/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  {r.number}
                </a>
              ) : (
                <span key={r.number} aria-hidden="true" className="flex items-center justify-center aspect-square min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/25" />
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
