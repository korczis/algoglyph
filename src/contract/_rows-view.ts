// Shared drawing of the elementary sorts' contract views (src/contract/views/*): one row per frame,
// bands and marks placed on the key positions, numbers and fixed words only. An underscore file
// beside the views is a helper, never a view of its own.
import type { ContractView } from './views';

const W = 640;
const ROW = 18;
/** A number as markup-safe text: rounded, never a string the script returned. */
export const num = (v: unknown): string => String(Math.round(Number(v)));
export const plural = (k: number, word: string, many = `${word}s`): string => `${num(k)} ${k === 1 ? word : many}`;

/** A mark on the key positions of a row: a band from `from` for `width` positions, in one tone. */
export interface Mark { from: number; width: number; tone: 'rest' | 'done' | 'focus' | 'moved' | 'other' }
const TONES: Record<Mark['tone'], string> = {
  rest: 'fill-amber-200 dark:fill-amber-800',
  done: 'fill-gray-300 dark:fill-gray-600',
  focus: 'fill-green-600 dark:fill-green-500',
  moved: 'fill-amber-500 dark:fill-amber-400',
  other: 'fill-blue-600 dark:fill-blue-400',
};

/**
 * A view whose rows draw `marks(frame, keys)` over `keys` positions, labelled `label`; `step`
 * captions one frame and `unit` names a frame in the summary caption.
 */
export function rowsView<R>(label: string, unit: [string, string], marks: (f: R, keys: number) => Mark[], step: (f: R, total: number) => string): ContractView {
  return {
    svg(input, frames, upto) {
      const keys = Array.isArray((input as { keys?: unknown }).keys) ? ((input as { keys: unknown[] }).keys).length : 0;
      const span = Math.max(1, keys);
      const rows = (frames as R[]).slice(0, Math.max(0, Math.min(upto, frames.length)));
      const height = 8 + Math.max(1, frames.length) * ROW;
      const x = (i: number) => (Math.max(0, Math.min(span, i)) / span) * W;
      const out = rows.map((f, i) => {
        const y = 4 + i * ROW;
        return marks(f, keys).filter((m) => m.width > 0).map((m) => `<rect class="${TONES[m.tone]}" x="${num(x(m.from))}" y="${y}" width="${num(Math.max(2, x(m.from + m.width) - x(m.from)))}" height="12" data-row="${i + 1}"/>`).join('');
      });
      return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" viewBox="0 0 ${W} ${height}" class="w-full h-auto">${out.join('')}</svg>`;
    },
    caption(frames, at, mode) {
      if (mode !== 'step') return `${plural(frames.length, unit[0], unit[1])} in the trace the script emitted.`;
      const f = (frames as R[])[Math.max(0, Math.min(at, frames.length) - 1)];
      return f ? step(f, frames.length) : `No ${unit[0]} yet.`;
    },
  };
}
