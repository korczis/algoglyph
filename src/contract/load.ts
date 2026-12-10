// The compiled contracts the site ships: algorithms/<id>/contract.json (scripts/contract.mjs) and
// the reference cases beside it, bundled lazily by the build, so the tested build is the deployed
// one and nothing is fetched from anywhere else.
import type { Contract } from './run';

const contracts = import.meta.glob('../../algorithms/*/contract.json', { import: 'default' }) as Record<string, () => Promise<Contract>>;
const cases = import.meta.glob('../../algorithms/*/cases.json', { import: 'default' }) as Record<string, () => Promise<CasesFile>>;

export interface Case { id: string; why?: string; input: unknown; expect: Record<string, unknown> }
export interface CasesFile { schema: string; id: string; cases: Case[] }

const at = (kind: string, id: string) => `../../algorithms/${id}/${kind}.json`;

/** The ids of every algorithm with a compiled contract. */
export const contractIds = (): string[] => Object.keys(contracts).map((k) => k.split('/').at(-2)!).sort();

export async function loadContract(id: string): Promise<Contract | null> {
  return (await contracts[at('contract', id)]?.()) ?? null;
}

export async function loadCases(id: string): Promise<CasesFile | null> {
  return (await cases[at('cases', id)]?.()) ?? null;
}
