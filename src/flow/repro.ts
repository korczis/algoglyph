// What a link may honestly promise (docs/rfc/0002-flowlink-v2.md §12). Four levels, each derived
// from the graph, the registry, what is attached and, for the last, an actual run; none is a
// badge somebody typed. They are different facts and are kept apart:
//   structural     the link decodes and the graph validates: it can be rebuilt
//   compatible     this build has every node type, under the contracts the link was written for
//   deterministic  every input is present, so the same build and inputs give the same values
//   verified       a run here produced, bit for bit, the outputs the link recorded
// GitHub Pages serves one build: an old link runs on the code deployed when it is opened. A
// reference names the build it was made with, so the page can say when that is another one.
import type { GraphDoc } from './graph';
import { contractHash, identity, outputsHash, short, type InputDigests } from './identity';
import type { Registry } from './node';
import type { Execution } from './runtime';

export type Level = 'structural' | 'compatible' | 'deterministic' | 'verified';
export const LEVELS: readonly Level[] = ['structural', 'compatible', 'deterministic', 'verified'];

/** What a reproducible run link records about the run it was made from (sixteen hex digits each). */
export interface RunReference {
  workflow: string;
  contract: string;
  outputs: string;
  /** The build that produced the outputs: a commit, or `unknown`. */
  build: string;
}

export interface Check {
  level: Level;
  /** true: holds; false: does not; null: cannot be told yet (nothing ran, nothing to compare). */
  ok: boolean | null;
  text: string;
}

export interface Assessment {
  /** The highest level whose check, and every check below it, holds. */
  level: Level;
  checks: Check[];
}

export interface AssessInput {
  doc: GraphDoc;
  reg: Registry;
  /** Digests of the text attached to providers in this session, by node id. */
  inputs?: InputDigests;
  /** The finished run of `doc`, when there is one. */
  execution?: Execution | null;
  /** The reference a run link carries, and the input digests it names. */
  reference?: RunReference;
  referenceInputs?: InputDigests;
  /** Parameters the link left to this build's defaults (link.ts `defaulted`). */
  defaulted?: readonly string[];
  /** This build's revision. */
  build: string;
}

/** The reference of a finished run, for a run link; null when the run has no complete result. */
export function referenceOf(doc: GraphDoc, reg: Registry, execution: Execution, build: string): RunReference | null {
  const outputs = outputsHash(execution);
  if (!outputs) return null;
  return { workflow: short(identity(doc, reg).workflow), contract: short(contractHash(doc, reg)), outputs: short(outputs), build };
}

export function assess(a: AssessInput): Assessment {
  const { doc, reg, reference: ref } = a;
  const inputs = a.inputs ?? {};
  const checks: Check[] = [{ level: 'structural', ok: true, text: 'The graph validates: every node type, port, parameter and unit is accepted, and it has no cycle.' }];

  // compatible: the contracts this build gives the graph's nodes are the ones the link was written for
  const defaulted = a.defaulted ?? [];
  const contract = short(contractHash(doc, reg));
  if (defaulted.length) {
    checks.push({ level: 'compatible', ok: false, text: `The link does not name ${defaulted.join(', ')}; this build's defaults apply there, so a node's contract changed since the link was written.` });
  } else if (ref && ref.contract !== contract) {
    checks.push({ level: 'compatible', ok: false, text: `The contracts of the graph's nodes are ${contract} in this build and ${ref.contract} in the link: a port, a parameter or the kernel a node runs changed.` });
  } else {
    checks.push({ level: 'compatible', ok: true, text: ref ? `The contracts of the graph's nodes are the ones the link names (${contract}).` : 'This build has every node type the graph uses; the link names no contract to compare.' });
  }

  // deterministic: nothing the result depends on is missing
  const need = doc.nodes.filter((n) => reg.get(n.type)?.side);
  const missing = need.filter((n) => !inputs[n.id]).map((n) => n.id);
  const other = need.filter((n) => inputs[n.id] && a.referenceInputs?.[n.id] && a.referenceInputs[n.id] !== short(inputs[n.id])).map((n) => n.id);
  const failed = a.execution ? [...a.execution.nodes.values()].filter((t) => t.status === 'error').map((t) => t.id) : [];
  if (missing.length) {
    checks.push({ level: 'deterministic', ok: false, text: `${missing.join(', ')} ${missing.length === 1 ? 'reads' : 'read'} data that is not attached here. A link never carries it; attach it to run.` });
  } else if (failed.length) {
    checks.push({ level: 'deterministic', ok: false, text: `${failed.join(', ')} failed in this run.` });
  } else {
    checks.push({
      level: 'deterministic', ok: true,
      text: 'Every input is present: the same build with the same inputs computes the same values. Another build may not, and values from transcendental functions can differ in their last bits between JavaScript engines.',
    });
  }

  // verified: an actual run here reproduced the recorded outputs
  const workflow = short(identity(doc, reg).workflow);
  const sameBuild = ref ? (ref.build === a.build ? 'the build the reference was made with' : `build ${a.build.slice(0, 7)}, the reference was made with ${ref.build.slice(0, 7)}`) : '';
  if (!ref) {
    checks.push({ level: 'verified', ok: null, text: 'The link records no reference run to compare with.' });
  } else if (ref.workflow !== workflow) {
    checks.push({ level: 'verified', ok: false, text: `The reference is of another workflow (${ref.workflow}); this one is ${workflow}. A parameter, the seed or the graph was changed after the run was recorded.` });
  } else if (other.length) {
    checks.push({ level: 'verified', ok: false, text: `The data attached to ${other.join(', ')} is not the data of the recorded run.` });
  } else {
    const outputs = a.execution ? outputsHash(a.execution) : null;
    if (!outputs) checks.push({ level: 'verified', ok: null, text: 'Nothing to compare yet: the graph has not finished a run here.' });
    else if (short(outputs) === ref.outputs) checks.push({ level: 'verified', ok: true, text: `This run reproduced the recorded outputs bit for bit (${ref.outputs}), on ${sameBuild}.` });
    else checks.push({ level: 'verified', ok: false, text: `This run produced ${short(outputs)}, the recorded run ${ref.outputs}, on ${sameBuild}: the same workflow computes other values here.` });
  }

  let level: Level = 'structural';
  for (const c of checks) {
    if (c.ok !== true) break;
    level = c.level;
  }
  return { level, checks };
}
