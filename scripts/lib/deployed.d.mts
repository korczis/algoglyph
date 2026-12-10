export type State = 'none' | 'pending' | 'failed' | 'success';
export interface Job { name: string; status: string; conclusion: string | null }
export interface Facts {
  head: string;
  onTrunk: boolean | null;
  served: string | null;
  contained: boolean | null;
  verify: State | null;
  tests: State | null;
}
export const EXIT: { DONE: 0; NOT_YET: 10; CANNOT_TELL: 12 };
export const VERIFY_JOB: RegExp;
export function classifyRun(jobs: Job[], pattern: RegExp): State;
export function classifyChecks(checks: { bucket: string }[] | null): State | null;
export function combineRuns(runs: Job[][] | null, pattern: RegExp): State | null;
export function decide(facts: Facts): { code: 0 | 10 | 12; lines: string[] };
export function siteFromRemote(url: string): { repo: string; site: string } | null;
