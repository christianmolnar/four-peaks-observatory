'use client';

import React, { useState } from 'react';
import type { PixelMath } from '@/data/pixinsight-flows';

export default function CodeBlock({ label, code }: PixelMath) {
  const [status, setStatus] = useState<'Copy' | 'Copied' | 'Copy failed'>('Copy');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('Copied');
    } catch (error) {
      console.error('Could not copy the PixelMath expression', error);
      setStatus('Copy failed');
    }
    setTimeout(() => setStatus('Copy'), 2000);
  };

  return (
    <div className="my-3 min-w-0 rounded-lg border border-white/15 bg-black/80">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-1.5">
        <span className="min-w-0 break-words text-xs tracking-wider text-white/60">PixelMath: {label}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={`${status} ${label} expression`}
          className="shrink-0 cursor-pointer rounded-md border border-white/20 px-3 py-1 text-xs text-white hover:border-yellow-400 hover:text-yellow-400"
        >
          {status}
        </button>
      </div>
      <pre className="whitespace-pre-wrap px-3 py-2.5 text-sm text-yellow-200 [overflow-wrap:anywhere]">
        <code>{code}</code>
      </pre>
    </div>
  );
}
