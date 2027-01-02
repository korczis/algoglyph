// The capabilities algoglyph.dsp.modulations and algoglyph.dsp.modem-* as the plate calls them: the
// Rust kernel in the lab module, run by the page's capability worker (src/webmcp/worker.ts). There is
// no modulation in TypeScript. What the plate offers is the kernel's own list, read from the committed
// output of algoglyph.dsp.modulations, which the kernel's tests hold to the kernel.
import type { ContractError, Envelope } from '../../../src/core/capability';
import type { McpCallResult } from '../../../src/core/capability-host';
import { workerHost, type ToolHost } from '../../../src/webmcp/index';
import listed from '../../../crates/algoglyph-kernels/fixtures/dsp-modulations/reference.result.json';

export type Answers = 'symbols' | 'audio' | 'echo';

export interface Row {
  id: string;
  name: string;
  family: string;
  family_name: string;
  waveform: boolean;
  aliases: string[];
  answers: Answers;
  capability: string;
  order: number;
  source: string;
  live: boolean;
  domain: 'audio' | 'symbols' | 'bits' | null;
  settings: { id: string; label: string; about: string; unit: string; kind: 'range' | 'choice' | 'switch'; min: number | null; max: number | null; step: number | null; options: { value: number; label: string }[]; default: number }[];
}

/** Every modulation and waveform, in the kernel's order. */
export const ROWS = listed.result.modulations as Row[];

/** The families in the same order, each with its rows. */
export const FAMILIES: { id: string; name: string; rows: Row[] }[] = [];
for (const row of ROWS) {
  let family = FAMILIES.find((f) => f.id === row.family);
  if (!family) FAMILIES.push(family = { id: row.family, name: row.family_name, rows: [] });
  family.rows.push(row);
}

export type Pair = [number, number];
export interface Count { wrong: number; of: number; rate: number; low: number; high: number }

export interface SymbolsResult {
  modulation: string;
  bits_per_symbol: number;
  samples_per_symbol: number;
  symbol_errors: Count;
  bit_errors: Count;
  expected: { kind: 'exact' | 'near' | 'at-most' | 'unknown'; rate: number | null; why: string | null };
  locked: boolean | null;
  sent: number[];
  received: number[];
  signal: Pair[];
  points: Pair[];
  table: Pair[];
}
export interface Heard { tone_hz: number; sinad_db: number; audio: number[] }
export interface AudioResult { modulation: string; rate_hz: number; heard: Heard; heard_below: Heard | null; signal: Pair[] }
export interface EchoResult {
  modulation: string;
  rate_hz: number;
  seen: boolean;
  metres: number | null;
  speed: number | null;
  metres_apart: number;
  farthest_m: number;
  speed_apart: number | null;
  fastest: number | null;
  signal: Pair[];
}

export interface SpectrumResult { averages: number; bin_hz: number; first_hz: number; db: number[] }

/** What algoglyph.dsp.spectrum is asked of a signal: its samples in whole blocks. */
export type SpectrumRequest = { rate_hz: number; fft_size: number; bins: number; max_peaks: number; iq: number[] };
/** The shortest and the longest block the plate asks for. */
const BLOCK = [64, 256] as const;
export const SPECTRUM = 'algoglyph_dsp_spectrum';

/** The request for a signal's spectrum, or null when it is shorter than a block. */
export function spectrumOf(signal: Pair[], rate_hz: number): SpectrumRequest | null {
  let size: number = BLOCK[1];
  while (size > signal.length) size /= 2;
  return size < BLOCK[0] ? null : { rate_hz, fft_size: size, bins: size, max_peaks: 0, iq: signal.flat() };
}

/** The signal from where it first reaches half its mean amplitude: the silence before a sender starts is no level of an eye. */
export function begun(signal: Pair[]): Pair[] {
  const power = signal.map(([i, q]) => i * i + q * q);
  const least = power.reduce((a, b) => a + b, 0) / Math.max(1, power.length) / 4;
  return signal.slice(Math.max(0, power.findIndex((x) => x >= least)));
}

/** Pieces of `span` samples, one beginning every `step`: laid over each other, an eye. */
export function eye(xs: number[], step: number, span: number): number[][] {
  const pieces: number[][] = [];
  for (let at = 0; at + span < xs.length; at += step) pieces.push(xs.slice(at, at + span + 1));
  return pieces;
}

export type Request = { modulation: string; noise_db: number; seed: number; show: number } & Record<string, number | string>;
export type Result = SymbolsResult | AudioResult | EchoResult;

/** The MCP tool that runs a row. */
export const toolOf = (row: Row): string => row.capability.replaceAll('.', '_');

/** A tools/call result as the kernel's envelope: a refusal's text is the native error JSON. */
export function envelope<T>(r: McpCallResult): Envelope<T> {
  if (!r.isError) return { ok: true, result: r.structuredContent as T };
  return { ok: false, error: (JSON.parse(r.text) as { error: ContractError }).error };
}

let host: ToolHost | null = null;

/**
 * Calls one after another. `ask` replaces what waits, so a dragged slider costs two runs, not
 * twenty; each request may bring more of them (a sweep), which are dropped when another comes.
 */
export class Calls<Q extends object = Request, A = Result> {
  /** The latest answer to `ask`, and the request it answers. */
  answer: Envelope<A> | null = null;
  answered: string | null = null;
  failed: string | null = null;
  private asked: string | null = null;
  private queue: { key: string; tool: string; req: Q; got: (e: Envelope<A>) => void }[] = [];
  private running = false;

  get busy(): boolean { return this.running || this.queue.length > 0; }

  /** Ask for `req`, then for each of `more`, unless `req` is what was asked last. `key` says what is asked, where the request is long. */
  ask(tool: string, req: Q, more: Q[], got: (req: Q, e: Envelope<A>) => void, key = tool + JSON.stringify(req)): void {
    if (key === this.asked) return;
    this.asked = key;
    this.queue = [
      { key, tool, req, got: (e) => { this.answer = e; this.answered = key; } },
      ...more.map((m) => ({ key, tool, req: m, got: (e: Envelope<A>) => got(m, e) })),
    ];
    if (!this.running) void this.run();
  }

  private async run(): Promise<void> {
    this.running = true;
    for (let next = this.queue.shift(); next; next = this.queue.shift()) {
      try {
        // no Worker here (Node, the budget and pacing gates): the plate says so and draws the rest
        host ??= workerHost();
        const answer = envelope<A>(await host.call(next.tool, next.req));
        this.failed = null;
        // an answer to what is no longer asked is dropped
        if (next.key === this.asked) next.got(answer);
      } catch (e) {
        this.failed = e instanceof Error ? e.message : String(e);
        this.queue = [];
      }
    }
    this.running = false;
  }
}
