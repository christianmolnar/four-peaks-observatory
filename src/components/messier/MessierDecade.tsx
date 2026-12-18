import type { MessierDecade as Decade } from '@/lib/messier';
import MessierCard from './MessierCard';

/** A decade heading with its tally and cards in number order. A decade with no captures is one text line. */
export default function MessierDecade({ decade }: { decade: Decade }) {
  if (decade.capturedCount === 0) {
    return <p className="mt-8 text-sm text-white/75">{decade.label}: none captured yet.</p>;
  }

  return (
    <section aria-labelledby={`decade-${decade.start}`} className="mt-12 mb-4">
      <div className="flex items-baseline gap-4 mb-4">
        <h2 id={`decade-${decade.start}`} className="text-lg md:text-xl tracking-[0.15em] text-white whitespace-nowrap">
          {decade.label}
        </h2>
        <div className="flex-1 h-px bg-white/20" aria-hidden="true" />
        <span className="text-sm text-white/75 whitespace-nowrap">{decade.capturedCount} captured</span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 [grid-auto-flow:dense]">
        {decade.cards.map((card) => (
          <MessierCard key={card.id} card={card} />
        ))}
      </div>
    </section>
  );
}
