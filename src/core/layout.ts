// Where a plate's charts sit relative to its canvas, so the picture and what it measures can be
// read at once (the owner, 2026-12-08: stacked, scrolling showed one or the other, never both).
// A viewing preference of this browser, like the theme: kept in localStorage, never in a link.

/** The layouts in the order the C key cycles them. */
export const LAYOUTS = ['beside', 'over', 'below'] as const;
export type ChartLayout = (typeof LAYOUTS)[number];

/** The viewport width from which charts default to beside the canvas (Tailwind's lg). */
export const WIDE_PX = 1024;

/** The storage key of the reader's choice. */
export const LAYOUT_KEY = 'chart-layout';

const isLayout = (v: unknown): v is ChartLayout => LAYOUTS.includes(v as ChartLayout);

/** The reader's stored choice, or beside on a wide viewport and below on a narrow one. */
export function chartLayout(stored: string | null, width: number): ChartLayout {
  if (isLayout(stored)) return stored;
  return width >= WIDE_PX ? 'beside' : 'below';
}

/** The layout after `l` in the cycle. */
export function nextLayout(l: ChartLayout): ChartLayout {
  return LAYOUTS[(LAYOUTS.indexOf(l) + 1) % LAYOUTS.length];
}

/** A stored value, read back only if it is one of the layouts. */
export function storedLayout(read: () => string | null): ChartLayout | null {
  try {
    const v = read();
    return isLayout(v) ? v : null;
  } catch {
    return null;
  }
}
