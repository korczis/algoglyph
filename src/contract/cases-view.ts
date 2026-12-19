// The reference cases of a contracted package and the oracle's verdict on each (ADR 0031), for
// every contracted algorithm alike: keyed by the contract's oracle, never by an algorithm's id.
// Each case gets two verdicts. The case itself: the oracle's caseError says whether the
// expectation, written apart from the script, is right (a linear scan, a certificate, the
// documented strategy). The run: the edited Rhai runs on the case's request, and the case matches
// when the oracle's matchesCase and every contract property hold. A reader sees both, so a
// wrong case is shown as refused, not silently trusted. A negative control rides with each case:
// the same case with a wrong expectation (the oracle's own contradict) must be refused, so an
// oracle that accepts anything cannot certify a case. The file's refused requests are judged by
// the contract's preconditions: each must be refused by the validator it names. Pure but for the
// run it is given; test/contract-dijkstra.test.ts, test/contract-cases-view.test.ts and the
// browser checks (scripts/lib/audit-contract.mjs).
import { ORACLES, preconditionFailures } from './registry.mjs';
import type { Contract, Evaluation } from './run';
import type { CasesFile } from './load';

export interface CaseVerdict {
  id: string;
  /** Why the case exists, as its file says. */
  why: string;
  /** null when the oracle accepts the case's own expectation, else why it refuses it. */
  certified: string | null;
  /** null when the run matches the case and every property holds, else what went wrong. */
  run: string | null;
  /** null when the oracle refuses the case with a wrong expectation, else what it let through. */
  control: string | null;
}

export interface CasesSummary { ok: boolean; held: number; total: number; refused: number }

export interface RefusalVerdict {
  id: string;
  why: string;
  /** The precondition the file says refuses the request. */
  validator: string;
  /** What that validator said, or null when it let the request through. */
  message: string | null;
}

/** Judge every reference case: the case by the oracle, then the edited script's run on it. */
export async function judgeCases(contract: Contract, file: CasesFile, run: (input: unknown) => Promise<Evaluation>): Promise<CaseVerdict[]> {
  const oracle = ORACLES[contract.declarations.contract.oracle];
  const out: CaseVerdict[] = [];
  for (const k of file.cases) {
    const certified = oracle.caseError(k);
    const control = oracle.caseError(oracle.contradict(k)) === null ? 'the oracle accepts the case with a wrong expectation' : null;
    const e = await run(k.input);
    const runWhy = e.status !== 'ok'
      ? e.message
      : oracle.matchesCase(k, e.output) ?? (e.verdict!.ok ? null : e.verdict!.violations.map((v) => v.property).join(', '));
    out.push({ id: k.id, why: k.why ?? '', certified, run: runWhy, control });
  }
  return out;
}

/** Judge the file's refused requests: each by the contract's preconditions, never by the script. */
export function judgeRefusals(contract: Contract, file: CasesFile): RefusalVerdict[] {
  const ids = contract.declarations.contract.preconditions.map((p) => p.id);
  return (file.refused ?? []).map((r) => ({
    id: r.id, why: r.why ?? '', validator: r.validator,
    message: preconditionFailures(ids, r.input).find((f) => f.validator === r.validator)?.message ?? null,
  }));
}

/** One line per refused request: refused by its precondition, or let through. */
export function refusalLine(v: RefusalVerdict): { state: 'ok' | 'fail'; text: string } {
  return v.message === null
    ? { state: 'fail', text: `FAIL ${v.id}: ${v.validator} lets the request through` }
    : { state: 'ok', text: `ok ${v.id}: refused by ${v.validator}: ${v.message}` };
}

/** How many cases hold (certified and matched), and how many the oracle refuses as written. */
export function summarise(verdicts: readonly CaseVerdict[]): CasesSummary {
  const held = verdicts.filter((v) => v.certified === null && v.run === null && v.control === null).length;
  const refused = verdicts.filter((v) => v.certified !== null).length;
  return { ok: held === verdicts.length, held, total: verdicts.length, refused };
}

/** One line per case: its state and the words the reader sees. */
export function caseLine(v: CaseVerdict): { state: 'ok' | 'fail'; certified: 'ok' | 'refused'; text: string } {
  const certified = v.certified === null ? 'ok' : 'refused';
  const state = v.certified === null && v.run === null && v.control === null ? 'ok' : 'fail';
  const parts = [v.certified === null ? 'case certified by the oracle' : `case refused by the oracle: ${v.certified}`];
  parts.push(v.control === null ? 'a wrong expectation refused' : v.control);
  parts.push(v.run === null ? 'the run matches' : `the run: ${v.run}`);
  return { state, certified, text: `${state === 'ok' ? 'ok' : 'FAIL'} ${v.id}: ${parts.join('; ')}` };
}

/** The summary line above the cases. */
export const summaryLine = (s: CasesSummary): string =>
  `${s.held} of ${s.total} reference cases hold${s.refused ? `; the oracle refuses ${s.refused} as written` : ''}`;
