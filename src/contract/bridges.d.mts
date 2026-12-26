export const MAX_VERTICES: number;
export const MAX_EDGES: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export interface BridgesInput { vertices: number; edges: number[][]; start: number }
/** One frame: `edge` is the edge entered by or met, or at a finish the bridge just found (−1 for none). */
export interface BridgeFrame { step: number; event: 'enter' | 'back' | 'finish'; vertex: number; other: number; low: number; edge: number }
export const bridgesByDeletion: (input: BridgesInput) => boolean[];
export const reference: (input: BridgesInput) => { bridge: boolean[]; bridges: number[]; count: number; roots: number; scans: number; events: Omit<BridgeFrame, 'step'>[] };
