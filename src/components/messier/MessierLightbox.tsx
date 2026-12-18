'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import type { MessierFrame } from '@/lib/messier';
import { frameCaption, frameAlt } from './frame-text';

interface Props {
  title: string;
  frames: MessierFrame[];
  onClose: () => void;
}

/** Every frame of one object, in a native modal dialog (Esc closes, focus stays inside). */
export default function MessierLightbox({ title, frames, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const frame = frames[index];

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={`${title}, photo viewer`}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto max-w-[95vw] w-full md:max-w-5xl bg-black/95 text-white rounded-lg border border-white/10 p-4 backdrop:bg-black/80"
    >
      <div className="flex items-center justify-between gap-4 mb-3">
        <p className="text-lg tracking-wide">{title}</p>
        <button type="button" onClick={onClose} className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:bg-white/10">
          Close
        </button>
      </div>
      <Image
        src={frame.src}
        alt={frameAlt(title, frame)}
        width={frame.width}
        height={frame.height}
        sizes="(min-width: 1024px) 960px, 95vw"
        className="mx-auto w-auto h-auto max-h-[70vh] max-w-full object-contain"
      />
      <div className="flex items-center justify-between gap-4 mt-3 text-sm text-white/75">
        <p>{frameCaption(frame) || ' '}</p>
        {frames.length > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIndex((index - 1 + frames.length) % frames.length)}
              className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10"
            >
              Previous
            </button>
            <span>
              {index + 1} of {frames.length}
            </span>
            <button
              type="button"
              onClick={() => setIndex((index + 1) % frames.length)}
              className="rounded-lg border border-white/20 px-3 py-2 hover:bg-white/10"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
