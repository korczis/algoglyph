// A runtime capability as the browser runs it: the Rust kernel compiled to wasm32
// (crates/algoglyph-kernels), called through its C ABI with the request as JSON and answered with
// the same envelope every native client gets. Every capability has the same four exports under
// its own prefix: ag_<prefix>_input, _run, _output and _contract.
import init from '../wasm/algoglyph_kernels.wasm?init';

export interface ContractError {
  code: string;
  reason: string;
  field: string | null;
  message: string;
}

export type Envelope<T> = { ok: true; result: T } | { ok: false; error: ContractError };

type Abi = { memory: WebAssembly.Memory } & Record<string, (len?: number) => number>;

const wasm = (await init({})).exports as unknown as Abi;

/** The contract version the loaded module implements for the capability of this prefix. */
export const contractVersion = (prefix: string): number => wasm[`ag_${prefix}_contract`]();

/** Run one request in the kernel and return its envelope, text for text as natives get it. */
export function respond(prefix: string, text: string): string {
  const bytes = new TextEncoder().encode(text);
  const at = wasm[`ag_${prefix}_input`](bytes.length);
  // past the kernel's request cap the module gives no buffer, and the run refuses the length as
  // request_too_large, the code every native client gives; nothing is written out of bounds
  if (at) new Uint8Array(wasm.memory.buffer, at, bytes.length).set(bytes);
  const len = wasm[`ag_${prefix}_run`](bytes.length);
  // a fresh view: the module's memory may have grown and moved during the run
  return new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, wasm[`ag_${prefix}_output`](), len));
}
