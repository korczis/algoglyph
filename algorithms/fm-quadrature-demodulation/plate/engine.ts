// The capability algoglyph.dsp.fm-receive as the plate calls it: the Rust kernel in the lab module
// (crates/algoglyph-lab, the whole registry compiled to wasm32), run by the page's capability
// worker (src/webmcp/worker.ts) through the native MCP server's own tools/call. One run of two
// seconds takes about as long in wasm, so it never runs on the page's thread. There is no radio in
// TypeScript: the types below are the fields this plate reads, and
// tests/fm-quadrature-demodulation.test.ts holds them to the output schema the runtime derives
// (public/capabilities.json).
import type { ContractError, Envelope } from '../../../src/core/capability';
import type { McpCallResult } from '../../../src/core/capability-host';
import { workerHost, type ToolHost } from '../../../src/webmcp/index';

/** The MCP tool every transport serves the capability under. */
export const TOOL = 'algoglyph_dsp_fm-receive';

export interface StationRequest {
  contract_version: 1;
  seconds: number;
  rate_hz: number;
  stereo: boolean;
  left_hz: number;
  right_hz: number;
  deviation_hz: number;
  level_dbfs: number;
  noise_dbfs: number;
  tau_us: 50 | 75;
  seed: number;
  rds?: { pi: number; pty: number; ps: string; rt: string };
}

export interface ToneMeasure { tone_hz: number; sinad_db: number }

export interface Reception {
  capability: string;
  contract_version: number;
  iq_samples: number;
  audio_samples: number;
  level_dbfs: number;
  pilot_locked: boolean;
  pilot_level: number;
  stereo_share: number;
  audio_snr_db: number;
  audio_peak: number;
  left: ToneMeasure;
  right: ToneMeasure | null;
  separation_db: number | null;
  rds: {
    synced: boolean; pi: number | null; pty: number; ps: string | null; rt: string | null;
    groups: number; blocks: number; block_errors: number; corrected: number; quality: number;
  };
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
