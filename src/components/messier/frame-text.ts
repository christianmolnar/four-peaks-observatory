import type { MessierFrame } from '@/lib/messier';

/** "Unistellar Odyssey · June 2026". With no scope recorded, the date alone; never a placeholder. */
export function frameCaption(frame: MessierFrame): string {
  const date = frame.dateTaken.replace(',', '');
  return [frame.scope, date].filter(Boolean).join(' · ');
}

/** Alt text: the object, its number, and the scope when one is recorded. */
export function frameAlt(name: string, frame: MessierFrame): string {
  const numbers = frame.numbers.map((n) => `M${n}`).join(' and ');
  return `${name}, ${numbers}${frame.scope ? `, imaged with ${frame.scope}` : ''}`;
}
