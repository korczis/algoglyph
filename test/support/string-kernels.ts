// Every kernel of the string engine by its entry's id, wherever it lives: in its algorithm's folder
// (algorithms/<id>/plate/string.ts) or, until it moves there, in src/kernels/string.
import type { InputKind } from '../../src/engines/string/inputs';
import { OP, type Ev, type StringKernel } from '../../src/engines/string/trace';

type K = StringKernel<InputKind, unknown>;
const legacy = import.meta.glob<K>('../../src/kernels/string/[!_]*.ts', { import: 'kernel', eager: true });
const folders = import.meta.glob<K>('../../algorithms/*/plate/string.ts', { import: 'kernel', eager: true });

export const KERNELS: Record<string, K> = Object.fromEntries([
  ...Object.entries(legacy).map(([path, k]) => [path.split('/').at(-1)!.replace('.ts', ''), k]),
  ...Object.entries(folders).map(([path, k]) => [path.split('/').at(-3)!, k]),
]);
export const kernelOf = (id: string): K => KERNELS[id];

/**
 * The events without the mark that a part's items or a note are the input's own words (PartOpts.data,
 * src/engines/string/trace.ts): it says how a board draws them in another language, no step of the run.
 */
export const unmarked = (events: Ev[]): Ev[] => events.map((e) => (e.o === OP.note ? { ...e, i: 0 }
  : e.o === OP.part && e.s ? { ...e, s: e.s.replace(/,"data":true\}$/, '}') } : e));
