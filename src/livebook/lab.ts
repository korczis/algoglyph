// The lab module's ABI (crates/algoglyph-lab): one JSON request in, one envelope out, through
// ag_lab_input / _run / _output / _contract. The same function serves the Web Worker (worker.ts)
// and the tests, which instantiate the module from the file.
import type { ContractError, Envelope } from '../core/capability';
import { LAB_CONTRACT, labText } from '../core/capability-host';

export type { ContractError, Envelope };

export { LAB_CONTRACT };

export type LabRequest =
  | { op: 'manifest' }
  | { op: 'invoke'; id: string; input: unknown; check?: boolean }
  | { op: 'eval'; script: string; scope?: Record<string, unknown> }
  | { op: 'describe'; name: string; source: string }
  | { op: 'install'; name: string; source: string }
  | { op: 'block'; source: string }
  | { op: 'run_block'; source: string; contract: unknown; params?: unknown; inputs?: unknown }
  | { op: 'views'; value: unknown }
  | { op: 'analyse'; source: string };

/** A function answering requests from an instantiated lab module. */
export function labOf(instance: WebAssembly.Instance): (req: LabRequest) => Envelope<unknown> {
  const ask = labText(instance.exports);
  return (req) => JSON.parse(ask(JSON.stringify(req))) as Envelope<unknown>;
}
