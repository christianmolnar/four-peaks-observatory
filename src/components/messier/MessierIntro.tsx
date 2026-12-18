import Image from 'next/image';

interface Portrait {
  src: string;
  width: number;
  height: number;
  alt: string;
  credit: string;
}

/** Intro panel. Without a portrait `src` the slot is dropped and the text spans the panel. */
export default function MessierIntro({ portrait }: { portrait: Portrait }) {
  const hasPortrait = portrait.src !== '';

  const figure = hasPortrait && (
    <figure className="shrink-0 md:w-[220px]">
      <Image
        src={portrait.src}
        alt={portrait.alt}
        width={portrait.width}
        height={portrait.height}
        sizes="(min-width: 768px) 220px, 88px"
        className="w-[88px] md:w-full aspect-[3/4] object-cover rounded-lg border border-white/10 shadow-2xl"
      />
      <figcaption className="hidden md:block mt-3 text-xs text-white/75 leading-relaxed">
        {portrait.credit}
      </figcaption>
    </figure>
  );

  return (
    <section
      aria-labelledby="messier-intro-heading"
      className="bg-white/5 backdrop-blur-sm rounded-lg border border-white/10 shadow-2xl p-5 md:p-8"
    >
      <div className="flex flex-col md:flex-row md:items-start gap-5 md:gap-10">
        {hasPortrait && (
          <div className="flex items-center gap-4 md:hidden">
            <Image
              src={portrait.src}
              alt={portrait.alt}
              width={portrait.width}
              height={portrait.height}
              sizes="88px"
              className="w-[88px] h-[112px] object-cover rounded-lg border border-white/10 shadow-2xl"
            />
            <div className="text-white">
              <p className="text-lg tracking-wide">Charles Messier</p>
              <p className="text-sm text-white/75">1730 &ndash; 1817</p>
            </div>
          </div>
        )}
        <div className="md:flex-1 text-white/90 leading-relaxed space-y-4">
          <h2 id="messier-intro-heading" className="text-sm tracking-[0.2em] uppercase text-amber-400">
            What are the Messier objects?
          </h2>
          <p className="text-base md:text-lg">
            In the 1700s the French astronomer Charles Messier hunted for comets. Some fuzzy patches in the sky looked
            like comets but never moved, so he wrote them down to avoid being fooled again.
          </p>
          <p className="text-base md:text-lg">
            His own list reached 103 objects, and seven more were added in the 20th century. Together they make the
            110 galaxies, star clusters and nebulas of the Messier catalogue, still a favourite first tour of the night
            sky. These are the ones captured here, so far.
          </p>
        </div>
        {hasPortrait && (
          <div className="hidden md:block">
            {figure}
            <p className="mt-3 text-white text-lg tracking-wide">Charles Messier</p>
            <p className="text-sm text-white/75">1730 &ndash; 1817</p>
          </div>
        )}
      </div>
      {hasPortrait && (
        <p className="md:hidden mt-4 text-xs text-white/75 leading-relaxed">{portrait.credit}</p>
      )}
    </section>
  );
}
