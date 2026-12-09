import type { ChainFacts } from '../../src/landing/chain';

/** The delivery chain's facts, read from the repository at `root` (ADR 0025). */
export function chainFacts(root: string): ChainFacts;
