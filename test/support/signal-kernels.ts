// Every kernel of the signal engine by its entry's id, wherever it lives: in its algorithm's folder
// (algorithms/<id>/plate/signal.ts) or, until it moves there, in src/kernels/signal.
import type { SignalKernel } from '../../src/engines/signal/trace';

const legacy = import.meta.glob<SignalKernel>('../../src/kernels/signal/[!_]*.ts', { import: 'kernel', eager: true });
const folders = import.meta.glob<SignalKernel>('../../algorithms/*/plate/signal.ts', { import: 'kernel', eager: true });

export const KERNELS: Record<string, SignalKernel> = Object.fromEntries([
  ...Object.entries(legacy).map(([path, k]) => [path.split('/').at(-1)!.replace('.ts', ''), k]),
  ...Object.entries(folders).map(([path, k]) => [path.split('/').at(-3)!, k]),
]);
export const kernelOf = (id: string): SignalKernel => KERNELS[id];
