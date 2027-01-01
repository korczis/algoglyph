// The room a chart's words take: the names at the ends of its lines, its legend and its axes' names. A
// name that would run past the chart's edge is given its room or, where that would leave the plot too
// little, moves into the legend; an axis's name longer than its side is broken into lines. A legend that
// would take the plot's place becomes a list below the chart (src/ui/series-names.ts).
import { wrapLines } from './wrap';

type Measure = (s: string) => number;

/** A line of text and the next one. */
export const LINE = 14;
/** The room right of the plot: what most names need, and what the last number of the axis needs alone. */
const NAMES = 96;
const BARE = 24;
/** The most of a chart's width its lines' names may take; past it they go to the legend. */
const SHARE = 0.42;
/** Under this width the names stand in the legend alone: at the lines' ends too, they left a phone's plot half its chart. */
const NARROW = 480;
/** The most of a chart's height its legend may take; past it the names go below the chart. */
const LEGEND_SHARE = 0.3;
/** From a line's end to its name, and from the name to the edge. */
const AIR = 8;
/** ECharts' own padding round a legend, its mark with the gap to the text, and the gap between two items. */
const PAD = 5;
export const MARK = 14;
export const ITEM_GAP = 10;
const LEFT = 56;
const BOTTOM = 44;

export interface Room {
  grid: { left: number; right: number; top: number; bottom: number };
  /** Whether the names stand at the ends of the lines. */
  ends: boolean;
  /** The legend: none, the rows its names take, each name in its lines, or a list below the chart. */
  legend: 'none' | 'rows' | 'list';
  names: string[];
  x: string;
  y: string;
}

/** The rows of a legend `width` wide, by the height of each. */
function legendHeight(names: string[], width: number, measure: Measure): number {
  let height = 0;
  let row = { width: 0, lines: 0 };
  for (const name of names) {
    const lines = name.split('\n');
    const item = MARK + PAD + Math.max(...lines.map(measure));
    if (row.width && row.width + ITEM_GAP + item > width) { height += row.lines * LINE + ITEM_GAP; row = { width: 0, lines: 0 }; }
    row = { width: row.width + (row.width ? ITEM_GAP : 0) + item, lines: Math.max(row.lines, lines.length) };
  }
  return height + row.lines * LINE;
}

/** Where a chart of this size keeps its words; `ending` are the names that stand at the end of a line. */
export function chartRoom(c: { names: string[]; ending: string[]; x: string; y: string }, size: { width: number; height: number }, measure: Measure): Room {
  const need = Math.max(0, ...c.ending.map(measure)) + AIR;
  const ends = c.ending.length > 0 && size.width >= NARROW && need <= size.width * SHARE;
  const moved = c.ending.length > 0 && !ends;
  const inside = size.width - 2 * PAD;
  const names = c.names.map((n) => wrapLines(n, inside - MARK - PAD, measure).join('\n'));
  const rows = legendHeight(names, inside, measure);
  const legend = !moved && names.length < 2 ? 'none' : rows > size.height * LEGEND_SHARE ? 'list' : 'rows';
  const top = legend === 'rows' ? Math.max(moved ? 0 : 40, PAD + rows + 16) : 16;
  const right = ends ? Math.max(NAMES, need) : c.names.length <= 4 ? BARE : 16;
  // an axis's name stands at the middle of its side, so it may pass the plot by the nearer edge on both
  const yLines = wrapLines(c.y, size.height - top - BOTTOM + 2 * Math.min(top, BOTTOM) - AIR, measure);
  const left = LEFT + (yLines.length - 1) * LINE;
  const xLines = wrapLines(c.x, size.width - left - right + 2 * Math.min(left, right) - AIR, measure);
  return { grid: { left, right, top, bottom: BOTTOM + (xLines.length - 1) * LINE }, ends, legend, names, x: xLines.join('\n'), y: yLines.join('\n') };
}
