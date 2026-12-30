// The distance between two numbers of a value axis. ECharts picks it by how many it would like and
// not by the room they need, so in a narrow card they ran into one another ("100150200"). Pure.

/** The air between two numbers, in pixels. */
const AIR = 8;
/** As many steps as an axis has at most, however wide it is. */
const STEPS = 6;

/**
 * The smallest of 1, 2, 5, 10, 20, ... (and of their tenths) whose numbers stand clear of one
 * another on an axis from `min` to `max` over `px` pixels; undefined where there is nothing to divide.
 */
export function axisStep(min: number, max: number, px: number, width: (value: number) => number): number | undefined {
  const span = max - min;
  if (!(span > 0) || !Number.isFinite(span) || !(px > 0)) return undefined;
  for (let power = 10 ** Math.floor(Math.log10(span / STEPS)); ; power *= 10) {
    for (const step of [power, 2 * power, 5 * power]) {
      const first = Math.floor(min / step), last = Math.ceil(max / step);
      if (last - first > STEPS + 1) continue;
      const room = px / (last - first);
      let widest = 0;
      for (let i = first; i <= last; i++) widest = Math.max(widest, width(i * step));
      // with one number at each end there is nothing left to thin out
      if (widest + AIR <= room || last - first <= 1) return step;
    }
  }
}
