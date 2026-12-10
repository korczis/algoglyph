// The capability algoglyph.filter.one-euro as the browser runs it: the Rust kernel compiled to
// wasm32 (crates/algoglyph-kernels/src/filter). There is no filter in TypeScript.
import { contractVersion, respond as ask, type Envelope } from '../../../src/core/capability';

export interface FilterRequest {
  contract_version: 1;
  min_cutoff: number;
  beta: number;
  d_cutoff: number;
  t_ms: number[];
  channels: (number | null)[][];
}

export interface FilterResult {
  capability: string;
  contract_version: number;
  samples: number;
  channels: number[][];
}

/** The contract version the loaded module implements. */
export const CONTRACT_VERSION = contractVersion('euro');

/** Run one request in the kernel and return its envelope, text for text as natives get it. */
export const respond = (text: string): string => ask('euro', text);

export function filter(req: FilterRequest): Envelope<FilterResult> {
  return JSON.parse(respond(JSON.stringify(req))) as Envelope<FilterResult>;
}
