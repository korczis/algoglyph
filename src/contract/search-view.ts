// The picture the graph-search packages share (depth-first search, connected components, bridges,
// articulation points): the request's graph on a circle, with what the events up to the reader's step
// establish. Each package's view (src/contract/views/<adapter>.ts) says only what a vertex and an edge
// are at that step. Numbers and fixed words only: a script's values go through `num` and the request
// through the contract's precondition, so nothing typed or returned becomes markup.
const W = 640;
const H = 340;

export const num = (v: unknown): string => String(Math.round(Number(v) * 10) / 10);
export const OUT_OF_RANGE = '<p class="text-xs">This request is out of range: correct it and run again.</p>';

/** The four tones a mark can take; the state is always named in words too, never by colour alone. */
export type Tone = 'quiet' | 'open' | 'done' | 'found';
const FILL: Record<Tone, string> = {
  quiet: 'fill-gray-300 dark:fill-gray-600', open: 'fill-primary-600 dark:fill-primary-500',
  done: 'fill-green-600 dark:fill-green-500', found: 'fill-orange-600 dark:fill-orange-400',
};
const STROKE: Record<Tone, string> = {
  quiet: 'stroke-gray-300 dark:stroke-gray-600', open: 'stroke-primary-700 dark:stroke-primary-400',
  done: 'stroke-green-700 dark:stroke-green-400', found: 'stroke-orange-600 dark:stroke-orange-400',
};

export interface Mark { tone: Tone; state: string; /** A short number beside the vertex: a low point, a label. */ note?: string }

export interface SearchPicture {
  title: string;
  vertices: number;
  edges: readonly number[][];
  arrows?: boolean;
  shown: number;
  total: number;
  vertex: (v: number) => Mark;
  edge: (e: number) => Mark;
}

/** The first `upto` of the frames, never past either end. */
export const applied = <T>(frames: readonly unknown[], upto: number): T[] => frames.slice(0, Math.max(0, Math.min(upto, frames.length))) as T[];

export function searchSvg(p: SearchPicture): string {
  const R = Math.max(2, Math.min(14, 600 / p.vertices));
  const at = (v: number) => {
    const a = (2 * Math.PI * v) / p.vertices - Math.PI / 2;
    return { x: W / 2 + (W / 2 - 60) * Math.cos(a), y: H / 2 + (H / 2 - 40) * Math.sin(a) };
  };
  const seen = new Map<string, number>();
  const lines = p.edges.map(([u, v], i) => {
    const m = p.edge(i), a = at(u), b = at(v);
    const attrs = `class="${STROKE[m.tone]}" fill="none" stroke-width="${m.tone === 'quiet' ? '1.2' : '3'}" data-edge="${i}" data-state="${m.state}"`;
    const title = `<title>edge ${i}, ${u} to ${v}: ${m.state}</title>`;
    if (u === v) return `<circle ${attrs} cx="${num(a.x)}" cy="${num(a.y - 1.6 * R)}" r="${num(R * 0.7)}">${title}</circle>`;
    // parallel edges bend apart, so each one can be seen and pointed at
    const key = `${Math.min(u, v)},${Math.max(u, v)}`, k = seen.get(key) ?? 0;
    seen.set(key, k + 1);
    const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
    const bend = 26 * Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (u < v ? 1 : -1);
    return `<path ${attrs}${p.arrows ? ' marker-end="url(#ag-search-arrow)"' : ''} d="M${num(a.x + dx * R)},${num(a.y + dy * R)} Q${num((a.x + b.x) / 2 - dy * bend)},${num((a.y + b.y) / 2 + dx * bend)} ${num(b.x - dx * R)},${num(b.y - dy * R)}">${title}</path>`;
  });
  const label = p.vertices <= 40 ? 'fill-gray-900 dark:fill-white' : 'hidden';
  const dots = Array.from({ length: p.vertices }, (_, v) => {
    const { x, y } = at(v), m = p.vertex(v);
    const note = m.note === undefined ? '' : `<text class="${label}" font-size="10" text-anchor="middle" x="${num(x)}" y="${num(y + R + 22)}">${m.note}</text>`;
    return `<circle class="${FILL[m.tone]}" data-vertex="${v}" data-state="${m.state}" cx="${num(x)}" cy="${num(y)}" r="${num(R)}"><title>vertex ${v}: ${m.state}</title></circle>`
      + `<text class="${label}" font-size="11" font-weight="600" text-anchor="middle" x="${num(x)}" y="${num(y + R + 11)}">${v}</text>${note}`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p.title}: ${p.shown} of ${p.total} events shown" viewBox="0 0 ${W} ${H}" class="w-full h-auto" data-contract-svg data-contract-frames="${p.total}" data-contract-shown="${p.shown}">`
    + `${p.arrows ? '<defs><marker id="ag-search-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="fill-gray-500 dark:fill-gray-400"/></marker></defs>' : ''}${lines.join('')}${dots.join('')}</svg>`;
}

/** The caption of a step: what its event did, by the package's own sentence. */
export function searchCaption<T extends { step: number }>(all: readonly unknown[], at: number, mode: string, before: string, say: (f: T) => string): string {
  if (mode !== 'step') return `${all.length} event${all.length === 1 ? '' : 's'} in the trace the script emitted.`;
  const f = all[Math.min(at, all.length) - 1] as T | undefined;
  return f ? `Event ${f.step} of ${all.length}: ${say(f)}.` : `Before the first event: ${before}.`;
}
