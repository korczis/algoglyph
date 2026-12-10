// The view of the `probe-interval` trace adapter (binary-search): the probe map. Discovered by
// src/contract/views.ts; nothing lists this file by hand.
import { caption, probeSvg } from '../probe-view';
import type { Frame } from '../registry.mjs';
import type { ContractView } from '../views';

export const ADAPTER = 'probe-interval';

export const view: ContractView = {
  svg: (input, frames, upto) => {
    const i = input as { keys?: unknown; key?: unknown };
    const keys = Array.isArray(i.keys) ? (i.keys as number[]) : [];
    return probeSvg({ keys, key: Number(i.key), frames: frames as Frame[], upto });
  },
  caption: (frames, at, mode) => (mode === 'step' ? caption(frames as Frame[], at)
    : `${frames.length} probe${frames.length === 1 ? '' : 's'} in the trace the script emitted.`),
};
