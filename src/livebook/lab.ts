// The lab module's ABI (crates/algoglyph-lab): one JSON request in, one envelope out, through
// ag_lab_input / _run / _output / _contract. The same function serves the Web Worker (worker.ts)
// and the tests, which instantiate the module from the file.
import type { ContractError, Envelope } from '../core/capability';

export type { ContractError, Envelope };

/** The request protocol this page speaks; the module says which one it implements. */
export const LAB_CONTRACT = 1;

type Exports = { memory: WebAssembly.Memory } & Record<string, (len?: number) => number>;

export type LabRequest =
  | { op: 'manifest' }
  | { op: 'invoke'; id: string; input: unknown; check?: boolean }
  | { op: 'eval'; script: string; scope?: Record<string, unknown> }
  | { op: 'describe'; name: string; source: string }
  | { op: 'install'; name: string; source: string }
  | { op: 'views'; value: unknown };

/** A function answering requests from an instantiated lab module. */
export function labOf(instance: WebAssembly.Instance): (req: LabRequest) => Envelope<unknown> {
  const x = instance.exports as unknown as Exports;
  const have = x.ag_lab_contract();
  if (have !== LAB_CONTRACT) throw new Error(`the lab module implements contract ${have}; this page speaks ${LAB_CONTRACT}`);
  return (req) => {
    const bytes = new TextEncoder().encode(JSON.stringify(req));
    const at = x.ag_lab_input(bytes.length);
    if (at) new Uint8Array(x.memory.buffer, at, bytes.length).set(bytes);
    const len = x.ag_lab_run(bytes.length);
    // a fresh view: the module's memory may have grown and moved during the run
    return JSON.parse(new TextDecoder().decode(new Uint8Array(x.memory.buffer, x.ag_lab_output(), len))) as Envelope<unknown>;
  };
}
