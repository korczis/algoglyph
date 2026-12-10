// The trusted registries of the Algorithm Contract (ADR 0031, ADR 0032). Every id a catalogue
// entry's `contract` block names resolves here to a real implementation, or the entry is refused.
// The entries live per algorithm in src/contract/<id>.mjs (exports VALIDATORS, PROPERTIES, ORACLES,
// ADAPTERS, each optional); src/contract/modules.generated.mjs imports every such file, written by
// `npm run contract` and refused when stale, so adding an algorithm edits no list. The judges live
// outside every editable `algorithm.rhai`: a `check()` rewritten to return true cannot make a wrong
// `run()` pass. Plain ES module with a declaration file: Node tools, tests and the IDE share it.
import { MODULES } from './modules.generated.mjs';

const KINDS = { validator: 'VALIDATORS', property: 'PROPERTIES', oracle: 'ORACLES', adapter: 'ADAPTERS' };

/** Merge the per-algorithm registries; one id from two modules is a loud error, never a silent win. */
function merge(modules) {
  const out = Object.fromEntries(Object.keys(KINDS).map((k) => [k, {}]));
  for (const [file, mod] of Object.entries(modules)) {
    for (const [kind, exportName] of Object.entries(KINDS)) {
      for (const [id, entry] of Object.entries(mod[exportName] ?? {})) {
        if (Object.hasOwn(out[kind], id)) throw new Error(`contract registry: ${kind} id ${JSON.stringify(id)} is defined by ${file} and by another module`);
        out[kind][id] = entry;
      }
    }
  }
  return out;
}
const merged = merge(MODULES);
export const VALIDATORS = merged.validator;
export const PROPERTIES = merged.property;
export const ORACLES = merged.oracle;
export const ADAPTERS = merged.adapter;
export { merge as mergeRegistries };

/** What runtime modes mean: `live` recomputes on every edit, `run-only` only when asked. */
export const RUNTIME_MODES = ['live', 'run-only'];
/** How an algorithm's formal file relates to its Rhai: never claimed beyond this. */
export const RELATIONS = ['none', 'model-only', 'bridged'];

export const REGISTRIES = { validator: VALIDATORS, property: PROPERTIES, oracle: ORACLES, adapter: ADAPTERS };

/** The ids a registry holds. */
export const idsOf = (kind) => Object.keys(REGISTRIES[kind] ?? {});

/** null when `id` resolves in the `kind` registry, else the refusal. */
export function resolveError(kind, id) {
  const reg = REGISTRIES[kind];
  if (!reg) return `unknown registry ${kind}`;
  return Object.hasOwn(reg, id) ? null : `unknown ${kind} id ${JSON.stringify(id)} (known: ${idsOf(kind).join(', ')})`;
}

/** The precondition ids of a request that fail, with their messages. */
export function preconditionFailures(ids, input) {
  const out = [];
  for (const id of ids) {
    const m = VALIDATORS[id]?.check(input);
    if (m) out.push({ validator: id, message: m });
  }
  return out;
}

/** The epistemic status the IDE shows, from what the contract and the run establish. */
export function epistemicStatus({ formal, oracleOk }) {
  if (formal && formal.relation_to_rhai === 'bridged' && formal.proved) return { id: 'model-proved', label: 'Proved (Lean), bridged to this Rhai' };
  if (oracleOk === true) {
    return formal?.proved
      ? { id: 'conformance-tested', label: 'Implementation conformance-tested; Lean proves the model, not this Rhai' }
      : { id: 'conformance-tested', label: 'Implementation conformance-tested (oracle and properties)' };
  }
  return { id: 'not-verified', label: oracleOk === false ? 'Implementation violates the contract' : 'Implementation not formally verified' };
}
