// The capability algoglyph.dsp.fir-design as the plate calls it: the Rust kernel in the lab module
// (crates/algoglyph-lab, the whole registry compiled to wasm32), run by the page's capability
// worker (src/webmcp/worker.ts) through the native MCP server's own tools/call. A narrow
// transition needs hundreds of taps and its measured response takes seconds in wasm, so a design
// never runs on the page's thread. There is no filter design in TypeScript: the types below are
// the fields this plate reads, and tests/window-method-fir.test.ts holds them to the output schema
// the runtime derives (public/capabilities.json). The worker client is the one
// algorithms/fm-quadrature-demodulation/plate/engine.ts uses, kept in each folder (ADR 0021).
import type { ContractError, Envelope } from '../../../src/core/capability';
import type { McpCallResult } from '../../../src/core/capability-host';
import { workerHost, type ToolHost } from '../../../src/webmcp/index';

/** The MCP tool every transport serves the capability under. */
export const TOOL = 'algoglyph_dsp_fir-design';

export interface DesignRequest {
  contract_version: 1;
  rate_hz: number;
  pass_hz: number;
  stop_hz: number;
  atten_db: number;
  points: number;
}

export interface Design {
  capability: string;
  contract_version: number;
  taps: number;
  beta: number;
  cutoff_hz: number;
  delay_samples: number;
  coefficients: number[];
  passband_ripple_db: number;
  worst_stopband_db: number;
  response: { f_hz: number; db: number }[];
}

/** A tools/call result as the kernel's envelope: a refusal's text is the native error JSON. */
export function envelope<T>(r: McpCallResult): Envelope<T> {
  if (!r.isError) return { ok: true, result: r.structuredContent as T };
  return { ok: false, error: (JSON.parse(r.text) as { error: ContractError }).error };
}

let host: ToolHost | null = null;

/**
 * Ask the worker for one request at a time: a request made while another runs waits, and only the
 * latest waits, so a slider dragged through twenty values costs two runs, not twenty. `answer`
 * is the latest answer and `answered` the request it answers; `failed` says why none came (no
 * worker in this context, or the worker stopped).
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
