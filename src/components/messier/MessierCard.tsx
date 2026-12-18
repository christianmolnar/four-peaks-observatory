'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { MessierCardData } from '@/lib/messier';
import MessierLightbox from './MessierLightbox';
import { frameAlt, frameCaption } from './frame-text';

const WIDE = 1.4;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** One object: headline photo on top, caption under it. The photo opens every frame of the object. */
export default function MessierCard({ card }: { card: MessierCardData }) {
  const [open, setOpen] = useState(false);
  // Server and first paint show the card; below-the-fold cards then fade in as they arrive (skipped for reduced motion).
  const [shown, setShown] = useState(true);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    setShown(false);
    // A scroll check, not an IntersectionObserver: a jump from a map cell passes cards without ever intersecting them.
    const reveal = () => {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        setShown(true);
        window.removeEventListener('scroll', reveal);
      }
    };
    window.addEventListener('scroll', reveal, { passive: true });
    return () => window.removeEventListener('scroll', reveal);
  }, []);

  const head = card.frames[0];
  const ratio = head.width / head.height;
  const wide = ratio > WIDE;
  const label = card.numbers.map((n) => `M${n}`).join(' · ');
  const extra = card.frames.length - 1;

  return (
    <article
      ref={ref}
      id={card.id}
      className={`scroll-mt-52 ${wide ? 'col-span-2' : ''} transition-opacity duration-300 motion-reduce:transition-none ${shown ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="group h-full bg-white/5 backdrop-blur-sm rounded-lg border border-white/10 shadow-2xl overflow-hidden hover:bg-white/10 hover:border-white/20 transition-colors duration-300">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`${label} ${card.name}: open ${extra ? `${card.frames.length} photos` : 'photo'}`}
          className="block w-full cursor-pointer"
          style={{ aspectRatio: clamp(ratio, 0.75, 2) }}
        >
          <Image
            src={head.src}
            alt={frameAlt(card.name, head)}
            width={head.width}
            height={head.height}
            sizes={wide ? '(min-width: 1024px) 560px, 100vw' : '(min-width: 1024px) 270px, 50vw'}
            className="w-full h-full object-cover motion-safe:md:group-hover:scale-[1.02] transition-transform duration-300"
          />
        </button>
        <div className="p-3 md:p-4">
          <div className="w-8 h-0.5 bg-amber-400 mb-2" aria-hidden="true" />
          <h3 className="text-[28px] leading-tight tracking-wider text-white group-hover:text-amber-400 transition-colors">{label}</h3>
          <p className="text-base text-white mt-1">{card.name}</p>
          {frameCaption(head) && <p className="text-xs text-white/75 mt-2">{frameCaption(head)}</p>}
          {extra > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-2 rounded-full border border-white/30 px-3 py-1 text-xs text-white/90 hover:bg-white/10"
            >
              +{extra} {extra === 1 ? 'view' : 'views'}
            </button>
          )}
        </div>
      </div>
      {open && <MessierLightbox title={`${label} ${card.name}`} frames={card.frames} onClose={() => setOpen(false)} />}
    </article>
  );
}
