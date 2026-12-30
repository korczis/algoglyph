// The plate contract: every visualisation is a Plate, and only the stage turns a Plate into a
// running p5 instance (rule project.viz-component-layer). A plate never creates its own canvas,
// never sizes itself and never picks its own background: it receives all of that in its context.
import type p5 from 'p5';
import type { PaceDecl, PaceReport } from './pace';
import type { DataTable } from './data';
import type { ArmInput, ArmView } from './pose/arm';
import type { Palette, RGB } from './palette';

/** 'three' draws with three.js through src/core/three-view.ts onto a 2D canvas. */
export type Mode = '2d' | 'webgl' | 'three';
export type Theme = 'dark' | 'light';

interface ParamBase {
  key: string;
  label: string;
  /** Changing this parameter rebuilds the simulation instead of steering the running one. */
  rebuild?: boolean;
  /**
   * Changes how the picture looks, never how much work a frame does (a palette). The main-thread
   * budget gate measures every other control's corners and skips these.
   */
  cosmetic?: boolean;
  hint?: string;
  /**
   * Shown only while the select `key` has one of `values`: a control that means nothing in the
   * other modes of its plate. It still exists, keeps its value and travels in a shared link.
   */
  when?: { key: string; values: string[] };
}

export interface RangeParam extends ParamBase {
  kind: 'range';
  min: number;
  max: number;
  step: number;
  value: number;
  /** The slider moves on a log scale (values are still snapped to `step`): a pace multiplier. */
  log?: boolean;
}

export interface SelectParam extends ParamBase {
  kind: 'select';
  options: { value: string; label: string }[];
  value: string;
}

export interface ToggleParam extends ParamBase {
  kind: 'toggle';
  value: boolean;
}

export type ParamDef = RangeParam | SelectParam | ToggleParam;
export type ParamValue = number | string | boolean;
export type Params = Record<string, ParamValue>;

/** One measured readout of the running simulation. Never a constant, never an estimate. */
export interface Stat {
  label: string;
  value: string;
}

/** One question a reader answers before a run (a plate's `predict`): the page adds "Not sure". */
export interface Question {
  id: string;
  prompt: string;
  options: { value: string; label: string }[];
}

/**
 * What a finished run says, published by the plate (`ctx.outcome`): for each question of its
 * `predict` the option the run measured, and sentences derived from that run alone. The page
 * holds a reader's guesses against it; they never travel in a link.
 */
export interface Outcome {
  answers: Record<string, string>;
  lines: string[];
}

/** A declarative chart of measured values (rendered with ECharts, one y-axis, ADR 0004). */
export interface Chart {
  /** The panel it is drawn in (src/core/chart-panels.ts); only a plate's second chart needs one. */
  id?: string;
  /** Free to change from one publication to the next: the panel stays the same. */
  title: string;
  x: { label: string; log?: boolean };
  y: { label: string; log?: boolean };
  /** `kind` defaults to a line; a scatter draws its points only, `step` a staircase, `size` a mark's size. */
  series: { name: string; points: [number, number][]; kind?: 'line' | 'scatter'; step?: boolean; size?: number }[];
}

export interface PlateContext {
  readonly width: number;
  readonly height: number;
  /** Live parameters: read them each frame, the controls write them. */
  readonly params: Params;
  readonly seed: number;
  /** Seeded uniform [0, 1); the only randomness a plate may use. */
  readonly rnd: () => number;
  readonly theme: Theme;
  readonly bg: RGB;
  readonly fg: RGB;
  /** The palette the `palette` parameter names, or the plate's default. */
  palette(): Palette;
  /** Publish readouts; the stage throttles them, so calling every frame is fine. */
  stats(rows: Stat[]): void;
  /**
   * Publish a chart of measured values; throttled like stats, ignored in thumbnails. The charts of
   * one frame belong together: a panel none of them is drawn in goes (src/core/chart-panels.ts).
   */
  chart(c: Chart): void;
  /**
   * Say that this run has no chart, where another run of the plate has one: its panel goes. Absent
   * where no chart is kept (thumbnails, claims, pacing).
   */
  noChart?(): void;
  /** True while the stage renders a gallery thumbnail rather than the live plate. */
  readonly thumbnail: boolean;
  /**
   * False where the canvas takes no input (a card of a section's running wall): a plate then
   * listens to no key or pointer on the page. Absent means the plate's own page, which does.
   */
  readonly interactive?: boolean;
  /**
   * True while the frame being drawn will be overwritten before anyone sees it: a thumbnail keeps
   * only its last frame, so an earlier one needs the step and not the picture. Absent where every
   * frame is shown.
   */
  unseen?(): boolean;
  /**
   * A reader's own data for a declared input (ADR 0010), validated by src/core/data.ts; null
   * when none is attached. Read it only while a select picks `data:<id>`. Absent in contexts
   * that never carry data (thumbnails, claims, pacing).
   */
  data?(id: string): DataTable | null;
  /**
   * The reader's arm as the camera shows it (ADR 0037), for a plate that declares `arm`. The page
   * starts the camera, on a press only; a plate reads and never asks. Absent where no camera can
   * be (thumbnails, the cards of a wall, claims, pacing).
   */
  arm?(): ArmView;
  /**
   * Publish what the finished run answers to the plate's `predict` questions; null withdraws
   * it. Absent where nobody guesses (thumbnails, claims, pacing).
   */
  outcome?(o: Outcome | null): void;
  /**
   * Hand the page an input the reader made on the canvas itself (a curve drawn with a pointer or
   * the keys) as the text of the declared input `id` (ADR 0010): the page validates it with the
   * shared parser, picks it in its select, shows it in the data card and writes the link, without
   * remounting the plate. Null withdraws it and returns the select to its default. Absent where
   * nothing is kept (thumbnails, the cards of a wall, claims, pacing).
   */
  offer?(id: string, text: string | null): void;
}

/** What a plate hands the stage: one frame of work and optional pointer handlers. */
export interface Sim {
  setup(): void;
  /** Advance the simulation and render one frame. Must not rely on p.frameCount. */
  draw(): void;
  pressed?(x: number, y: number): void;
  dragged?(x: number, y: number): void;
  /** Return to the starting view without rebuilding (e.g. undo zooms); the stage offers it. */
  reset?(): void;
  /**
   * Advance exactly one unit of the run (the stage's Step); the draw that follows renders it
   * without advancing again. Without it a Step draws one frame at the plate's pace.
   */
  step?(): void;
  /** Take the run to its end at once (an experiment's Skip to the result); the next draw shows it. */
  finish?(): void;
  /** The run's pace as it stands (src/core/pace.ts): every paced plate reports it. */
  pace?(): PaceReport;
  /** Let go of what outlives the canvas (a three.js renderer, listeners on the page). */
  dispose?(): void;
}

/** What a plate's code provides: behaviour only. Everything a person reads about the plate
 * (title, summary, notes, tags, classification) is its catalogue entry (ADR 0004). */
export interface PlateCode {
  /** Equals the catalogue entry's id, and the directory or kernel file it lives in. */
  id: string;
  mode: Mode;
  /** Width / height of the canvas. */
  aspect: number;
  /**
   * Width / height at a given canvas width, when the layout changes with it (two panels side by
   * side on a wide canvas, stacked on a narrow one); `aspect` otherwise.
   */
  aspectAt?(width: number): number;
  /** Questions a reader may answer before the run; the page then starts the plate paused. */
  predict?: Question[];
  params: ParamDef[];
  /** Frames rendered for the gallery thumbnail. */
  thumbnailFrames?: number;
  /** How the plate is paced (ADR 0008): every plate declares it; test/pacing.test.ts checks it. */
  pace?: PaceDecl;
  /**
   * A declared input a camera frame can fill (#70): on the reader's click the page takes one
   * frame (src/core/camera.ts) and the plate turns it into the text of that input's table, which
   * the shared parser then validates like a file. The frame itself is never kept.
   */
  camera?: CameraInput;
  /**
   * The plate reads an arm from the live camera (#72, #71; src/core/pose/): the page then offers
   * the camera, and sets `param` to `value` while it is on.
   */
  arm?: ArmInput;
  /**
   * A press does something of its own beside the drag, on a target too small for the search of
   * `npm run inputs` to find: the plate says so, and its record has the press.
   */
  press?: true;
  create(p: p5, ctx: PlateContext): Sim;
}

/** How a plate reads a camera frame into one of its declared inputs. */
export interface CameraInput {
  /** The id of the entry's `data` declaration the frame fills. */
  data: string;
  /** A frame's RGBA bytes, row by row, into the table's CSV text and a line for the reader, or why not. */
  frame(rgba: Uint8ClampedArray, width: number, height: number):
    { ok: true; csv: string; summary: string } | { ok: false; reason: string };
}

/** What the stage reads of a plate's catalogue entry. */
export interface PlateInfo {
  title: string;
  summary: string;
  no: string;
}

/** A plate as the site runs it: its code joined with its catalogue entry. */
export type Plate = PlateCode & PlateInfo;

export function defaults(plate: Plate): Params {
  const out: Params = {};
  for (const d of plate.params) out[d.key] = d.value;
  return out;
}

export function num(params: Params, key: string): number {
  return Number(params[key]);
}

export function str(params: Params, key: string): string {
  return String(params[key]);
}

export function bool(params: Params, key: string): boolean {
  return params[key] === true;
}
