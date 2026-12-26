// Every kernel of the string engine by its entry's id, wherever it lives: in its algorithm's folder
// (algorithms/<id>/plate/string.ts) or, until it moves there, in src/kernels/string.
import type { InputKind } from '../../src/engines/string/inputs';
import type { StringKernel } from '../../src/engines/string/trace';

type K = StringKernel<InputKind, unknown>;
const legacy = import.meta.glob<K>('../../src/kernels/string/[!_]*.ts', { import: 'kernel', eager: true });
const folders = import.meta.glob<K>('../../algorithms/*/plate/string.ts', { import: 'kernel', eager: true });

export const KERNELS: Record<string, K> = Object.fromEntries([
  ...Object.entries(legacy).map(([path, k]) => [path.split('/').at(-1)!.replace('.ts', ''), k]),
  ...Object.entries(folders).map(([path, k]) => [path.split('/').at(-3)!, k]),
]);
export const kernelOf = (id: string): K => KERNELS[id];
