// The capability algoglyph.dsp.ook-bursts as the plate calls it: the Rust kernel in the lab module
// (crates/algoglyph-lab), run by the page's capability worker through the native MCP server's own
// tools/call. No receiver is written in TypeScript: the types below are the fields this plate
// reads, held by tests/on-off-keyed-bursts.test.ts to the output schema the runtime derives. What
// is computed here compares the kernel's answer with what the plate asked it to send.
import type { ContractError, Envelope } from '../../../src/core/capability';
import type { McpCallResult } from '../../../src/core/capability-host';
import { workerHost, type ToolHost } from '../../../src/webmcp/index';

/** The MCP tool every transport serves the capability under. */
export const TOOL = 'algoglyph_dsp_ook-bursts';

export interface BandRequest {
  contract_version: 1;
  transmitters: { hz: number; level_dbfs: number; start_s: number; runs_us: number[] }[];
  rate_hz: number;
  seconds: number;
  noise_dbfs: number;
  seed: number;
  opens_db: number;
  watch_hz: number;
}

export interface ReadBurst {
  at_s: number;
  hz: number;
  level_dbfs: number;
  snr_db: number;
  cut: boolean;
  runs_us: number[];
}

export interface Watched {
  frame_us: number;
  level_dbfs: number[];
  opens_dbfs: (number | null)[];
  envelope_from_us: number;
  envelope_step_us: number;
  envelope_dbfs: number[];
}

export interface Band {
  capability: string;
  contract_version: number;
  opened: number;
  bursts: ReadBurst[];
  watched: Watched;
}

/** The code's bits, and the units of the pulse and gap that begin a row. */
export const BITS = 8;
const START = [1, 7];

/**
 * A row as a remote keys it: a short pulse and a long gap to begin, then a pulse and a gap per
 * bit, highest first (3:1 units a one, 1:3 a zero), and a last pulse that ends the last gap.
 */
export function keyed(code: number, unit: number): number[] {
  const runs = START.map((n) => n * unit);
  for (let k = BITS - 1; k >= 0; k--) runs.push(...((code >> k) & 1 ? [3 * unit, unit] : [unit, 3 * unit]));
  runs.push(unit);
  return runs;
}

/** The code a received row carries: each bit's pulse against its gap; null for another shape. */
export function decode(runs: number[]): number | null {
  if (runs.length !== START.length + 2 * BITS + 1) return null;
  let code = 0;
  for (let i = START.length; i < runs.length - 1; i += 2) code = code * 2 + (runs[i] > runs[i + 1] ? 1 : 0);
  return code;
}

/** Received minus sent, run by run in µs; null when their numbers differ and no pairing is honest. */
export function errors(sent: number[], got: number[]): number[] | null {
  return sent.length === got.length ? got.map((g, i) => g - sent[i]) : null;
}

export const worst = (e: number[]) => e.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
export const mean = (e: number[]) => e.reduce((s, v) => s + v, 0) / e.length;

/** The received burst at the transmitter's own frequency: the nearest within `within` Hz. */
export function burstAt(bursts: ReadBurst[], hz: number, within: number): ReadBurst | null {
  const near = bursts.filter((b) => Math.abs(b.hz - hz) <= within);
  return near.sort((a, b) => b.runs_us.length - a.runs_us.length)[0] ?? null;
}

/** The frames whose level passes the one a burst must pass to open; of a burst's many, one opens it. */
export const standing = (w: Watched) => w.level_dbfs.filter((v, i) => w.opens_dbfs[i] !== null && v > w.opens_dbfs[i]!).length;

/** A tools/call result as the kernel's envelope: a refusal's text is the native error JSON. */
export function envelope<T>(r: McpCallResult): Envelope<T> {
  if (!r.isError) return { ok: true, result: r.structuredContent as T };
  return { ok: false, error: (JSON.parse(r.text) as { error: ContractError }).error };
}

let host: ToolHost | null = null;

/**
 * One request at a time: a request made while another runs waits, and only the latest waits, so a
 * slider dragged through twenty values costs two runs. `answered` is the request `answer` is of;
 * `failed` says why none came (no worker in this context, or the worker stopped).
 */
export class WorkerCall<Req, Res> {
  answer: Envelope<Res> | null = null;
  answered: string | null = null;
  failed: string | null = null;
  private asked: string | null = null;
  private waiting: string | null = null;
  private running = false;

  constructor(private readonly tool: string) {}

  /** True while a request is out or waiting. */
  get busy(): boolean { return this.running || this.waiting !== null; }

  /** Ask for `req` unless it is the request asked last. */
  ask(req: Req): void {
    const text = JSON.stringify(req);
    if (text === this.asked) return;
    this.asked = text;
    if (this.running) { this.waiting = text; return; }
    this.send(text);
  }

  private send(text: string): void {
    this.running = true;
    this.waiting = null;
    let call: Promise<McpCallResult>;
    try {
      host ??= workerHost();
      call = host.call(this.tool, JSON.parse(text));
    } catch (e) {
      // no Worker here (Node, the budget and pacing gates): the plate says so and draws the rest
      call = Promise.reject(e);
    }
    call.then((r) => { this.answer = envelope<Res>(r); this.answered = text; this.failed = null; }, (e: unknown) => {
      this.failed = e instanceof Error ? e.message : String(e);
    }).finally(() => {
      this.running = false;
      if (this.waiting !== null) this.send(this.waiting);
    });
  }
}
