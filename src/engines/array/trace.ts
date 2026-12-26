// The array engine's measurable core: a kernel works on the array only through these
// operations, every one is counted, and the run is recorded as a trace the plate replays.
// Nothing here draws; the readouts and the lab's tables are computed from the trace alone.
import { mulberry32 } from '../../core/random';

export const OP = {
  read: 0,
  write: 1,
  compare: 2,
  swap: 3,
  auxRead: 4,
  auxWrite: 5,
  /** A free annotation: the range [i, j] the kernel is working on (partition, merge, pass). */
  range: 6,
  /** Auxiliary cells [i, j] emptied: free and uncounted (an emptied cell is not a write). */
  auxClear: 7,
  /** A free annotation: the kernel enters the phase named labels[i]. */
  phase: 8,
  /** A free annotation: the kernel works as lane i from here on (a processor, a comparator). */
  lane: 9,
  /** A free annotation: round i begins (1-based; a network layer, a parallel step, a pass). */
  round: 10,
} as const;

/** The widest auxiliary row a kernel may reserve. */
export const AUX_CAP = 1 << 20;

export interface ArrayOps {
  readonly n: number;
  /** Read a[i]. */
  get(i: number): number;
  /** Write a[i] = v. */
  set(i: number, v: number): void;
  /** Exchange a[i] and a[j]: two reads and two writes, counted as one swap. */
  swap(i: number, j: number): void;
  /** One key comparison, x < y, of values the kernel holds. */
  less(x: number, y: number): boolean;
  /** a[i] < a[j]: two reads and one comparison. */
  lessAt(i: number, j: number): boolean;
  /** If a[j] < a[i], exchange them: the comparator of a sorting network. */
  exch(i: number, j: number): void;
  /** Auxiliary array, n cells unless reserveAux asked for more, for merges and distributions. */
  aux(k: number): number;
  setAux(k: number, v: number): void;
  /**
   * Make the auxiliary row `cells` wide (free; before the first auxiliary operation, for a kernel
   * whose auxiliary structures are wider than n). It never narrows the row.
   */
  reserveAux(cells: number): void;
  /** Empty the auxiliary cells [lo, hi]: free and uncounted, since emptying writes nothing. */
  clearAux(lo: number, hi: number): void;
  /** Mark the range [lo, hi] as the one being worked on (free; drawing only). */
  range(lo: number, hi: number): void;
  /** Enter the phase `name` (free; recorded, never a compare or a write). */
  phase(name: string): void;
  /** Work as lane `l` from here on, a non-negative integer (free; recorded). */
  lane(l: number): void;
  /** Begin the next round: a network layer, a parallel step, a pass over the data (free; counted). */
  round(): void;
}

/**
 * A constant of a kernel that its plate tunes: a slider over whole numbers whose value reaches
 * the kernel's run under `name`. `default` is where the plate opens: the kernel's own value, unless
 * `own` names that value, because the full-size constant hides the method at a size a plate can
 * show (a block of 128 keys among 64 bars). A run that names no value (a lab, a growth curve, a
 * flow) always takes the kernel's own. Whoever provides the kernel declares them from data
 * (a sorting kernel from its sidecar record's `options`), never per kernel in engine code.
 */
export interface KernelOption {
  name: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** The kernel's own value, when the plate opens at another (`default`); its label says it. */
  own?: number;
  unit?: string;
}

/** The values of a kernel's options, by name; one left out is the kernel's own. */
export type OptionValues = Readonly<Record<string, number>>;

export interface ArrayKernel {
  /** 'sort' leaves the array ascending; 'select' places the k-th smallest at index k. */
  goal?: 'sort' | 'select';
  /**
   * The largest n this kernel plays at, when its whole run is too costly to trace inside one
   * frame at the engine's own maximum (a quadratic or worse kernel); the plate's n slider stops
   * here. Derived from measured cost by whoever provides the kernel, never typed by guess.
   */
  maxN?: number;
  /**
   * What one of this kernel's rounds is called in its readouts and charts, plural ('Rounds',
   * 'Layers', 'Passes'); 'Rounds' when it says nothing. Only a kernel that calls round() shows it.
   */
  roundUnit?: string;
  /**
   * The auxiliary row holds no keys (bits, positions in a block), so it is drawn on its own scale,
   * its largest value full height, and in the text colour: on the keys' scale a bit is a pixel.
   */
  auxOwnScale?: boolean;
  /** The constants the plate offers as controls (KernelOption); each reaches run() by name. */
  options?: readonly KernelOption[];
  /** `options`: the option values of this run; an option left out is at the kernel's own value. */
  run(a: ArrayOps, k: number, options?: OptionValues): void;
}

export interface Counts {
  compares: number;
  reads: number;
  writes: number;
  swaps: number;
  auxReads: number;
  auxWrites: number;
}

/** The free annotations of a run, counted from its own events: never inferred. */
export interface Marks {
  /** round() calls. */
  rounds: number;
  /** phase() calls. */
  phases: number;
  /** Distinct lanes the kernel worked as. */
  lanes: number;
}

export interface Trace {
  /** Events, three ints each: op, i, j-or-value. */
  events: Int32Array;
  length: number;
  counts: Counts;
  input: number[];
  output: number[];
  k: number;
  /** True when the run stopped at the event cap rather than at the kernel's end. */
  truncated: boolean;
  /** Cells of the auxiliary row: n, or what the kernel reserved. */
  auxN: number;
  /** Phase names, by the id an OP.phase event carries. */
  labels: string[];
  marks: Marks;
}

/** Events a trace may hold; a quadratic sort at the largest n stays well inside it. Phase, lane
 * and round annotations take slots here too, so an annotated kernel reaches the cap slightly
 * earlier than its operation count alone would say. */
export const EVENT_CAP = 4_000_000;

class Stop extends Error {}

/**
 * Run `kernel` on a copy of `input`, recording every operation. `order` replaces `<` as the key
 * order (tests use it to compare by key only and so observe stability); `options` are the values
 * of the kernel's options (ArrayKernel.options), the kernel's own where left out.
 */
export function trace(kernel: ArrayKernel, input: number[], k = 0, cap = EVENT_CAP,
  order: (x: number, y: number) => boolean = (x, y) => x < y, options?: OptionValues): Trace {
  const a = input.slice();
  let aux = new Array<number>(a.length).fill(0);
  let buf = new Int32Array(3 * 4096);
  let len = 0;
  const counts: Counts = { compares: 0, reads: 0, writes: 0, swaps: 0, auxReads: 0, auxWrites: 0 };
  const marks: Marks = { rounds: 0, phases: 0, lanes: 0 };
  const labels: string[] = [];
  const labelId = new Map<string, number>();
  const lanes = new Set<number>();
  const push = (op: number, i: number, j: number) => {
    if (len >= cap) throw new Stop();
    if (3 * len + 3 > buf.length) {
      const next = new Int32Array(buf.length * 2);
      next.set(buf);
      buf = next;
    }
    buf[3 * len] = op;
    buf[3 * len + 1] = i;
    buf[3 * len + 2] = j;
    len++;
  };
  const check = (i: number) => {
    if (!Number.isInteger(i) || i < 0 || i >= a.length) throw new RangeError(`index ${i} outside 0..${a.length - 1}`);
  };
  const checkAux = (i: number) => {
    if (!Number.isInteger(i) || i < 0 || i >= aux.length) throw new RangeError(`aux index ${i} outside 0..${aux.length - 1}`);
  };
  const ops: ArrayOps = {
    n: a.length,
    get(i) { check(i); counts.reads++; push(OP.read, i, 0); return a[i]; },
    set(i, v) { check(i); counts.writes++; a[i] = v; push(OP.write, i, v); },
    swap(i, j) {
      check(i); check(j);
      counts.swaps++; counts.reads += 2; counts.writes += 2;
      const t = a[i]; a[i] = a[j]; a[j] = t;
      push(OP.swap, i, j);
    },
    less(x, y) { counts.compares++; push(OP.compare, -1, -1); return order(x, y); },
    lessAt(i, j) {
      check(i); check(j);
      counts.reads += 2; counts.compares++;
      push(OP.compare, i, j);
      return order(a[i], a[j]);
    },
    exch(i, j) { if (ops.lessAt(j, i)) ops.swap(i, j); },
    aux(k2) { checkAux(k2); counts.auxReads++; push(OP.auxRead, k2, 0); return aux[k2]; },
    setAux(k2, v) { checkAux(k2); counts.auxWrites++; aux[k2] = v; push(OP.auxWrite, k2, v); },
    reserveAux(cells) {
      if (!Number.isInteger(cells) || cells < 0 || cells > AUX_CAP) {
        throw new RangeError(`aux row of ${cells} cells outside 0..${AUX_CAP}`);
      }
      if (cells > aux.length) aux = aux.concat(new Array<number>(cells - aux.length).fill(0));
    },
    clearAux(lo, hi) {
      checkAux(lo); checkAux(hi);
      if (hi < lo) throw new RangeError(`aux range [${lo}, ${hi}] is empty`);
      aux.fill(0, lo, hi + 1);
      push(OP.auxClear, lo, hi);
    },
    range(lo, hi) { push(OP.range, Math.max(0, lo), Math.min(a.length - 1, hi)); },
    phase(name) {
      let id = labelId.get(name);
      if (id === undefined) { id = labels.length; labels.push(name); labelId.set(name, id); }
      push(OP.phase, id, 0);
      marks.phases++;
    },
    lane(l) {
      if (!Number.isInteger(l) || l < 0 || l > 0x7fffffff) throw new RangeError(`lane ${l} is not a non-negative integer`);
      push(OP.lane, l, 0);
      lanes.add(l);
      marks.lanes = lanes.size;
    },
    round() {
      push(OP.round, marks.rounds + 1, 0);
      marks.rounds++;
    },
  };
  let truncated = false;
  try {
    kernel.run(ops, k, options);
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    truncated = true;
  }
  // the buffer grew by doubling: keep only what the run filled, since a lab holds a trace per
  // kernel for two generations at once
  const events = buf.length > 3 * len + 3 * 4096 ? buf.slice(0, 3 * len) : buf;
  return {
    events, length: len, counts, input: input.slice(), output: a, k, truncated, auxN: aux.length, labels, marks,
  };
}

export const SHAPES = ['random', 'nearly-sorted', 'reversed', 'few-unique', 'organ-pipe', 'sorted'] as const;
export type Shape = (typeof SHAPES)[number];
export const SHAPE_LABELS: Record<Shape, string> = {
  random: 'Random permutation',
  'nearly-sorted': 'Nearly sorted',
  reversed: 'Reversed',
  'few-unique': 'Few distinct keys',
  'organ-pipe': 'Organ pipe',
  sorted: 'Already sorted',
};

/** A seeded input of n keys in 1..n (few-unique: 1..4). */
export function input(shape: Shape, n: number, seed: number): number[] {
  const rnd = mulberry32(seed);
  const a = Array.from({ length: n }, (_, i) => i + 1);
  const shuffle = (from = 0) => {
    for (let i = n - 1; i > from; i--) {
      const j = from + Math.floor(rnd() * (i - from + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
  };
  switch (shape) {
    case 'random': shuffle(); break;
    case 'nearly-sorted':
      if (n < 2) break;
      for (let s = 0; s < Math.max(1, Math.round(n / 20)); s++) {
        const i = Math.floor(rnd() * n);
        const j = Math.min(n - 1, i + 1 + Math.floor(rnd() * 3));
        [a[i], a[j]] = [a[j], a[i]];
      }
      break;
    case 'reversed': a.reverse(); break;
    case 'few-unique':
      for (let i = 0; i < n; i++) a[i] = 1 + Math.floor(rnd() * 4);
      break;
    case 'organ-pipe':
      for (let i = 0; i < n; i++) a[i] = 1 + Math.min(i, n - 1 - i) * 2;
      break;
    case 'sorted': break;
  }
  return a;
}

/** Inversions of a: pairs out of order, by merge counting in O(n log n). */
export function inversions(a: ArrayLike<number>): number {
  const x = Array.from(a);
  const tmp = new Array<number>(x.length);
  let inv = 0;
  for (let width = 1; width < x.length; width *= 2) {
    for (let lo = 0; lo < x.length - width; lo += 2 * width) {
      const mid = lo + width;
      const hi = Math.min(lo + 2 * width, x.length);
      let i = lo; let j = mid; let k = lo;
      while (i < mid && j < hi) {
        if (x[j] < x[i]) { inv += mid - i; tmp[k++] = x[j++]; } else tmp[k++] = x[i++];
      }
      while (i < mid) tmp[k++] = x[i++];
      while (j < hi) tmp[k++] = x[j++];
      for (let t = lo; t < hi; t++) x[t] = tmp[t];
    }
  }
  return inv;
}

/** Apply one event of a trace to a replayed array (and its auxiliary). */
export function apply(a: number[], aux: number[], events: Int32Array, e: number): void {
  const op = events[3 * e];
  const i = events[3 * e + 1];
  const j = events[3 * e + 2];
  if (op === OP.write) a[i] = j;
  else if (op === OP.swap) { const t = a[i]; a[i] = a[j]; a[j] = t; } else if (op === OP.auxWrite) aux[i] = j;
  else if (op === OP.auxClear) aux.fill(0, i, j + 1);
}
