export const MAX_TEXT: number;
export const MAX_PATTERN: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const codes: (s: string) => number[];
export const naiveMatches: (text: string, pattern: string) => number[];
export const horner: (values: readonly number[], radix: number, modulus: number) => number;
export const reference: (input: { text: string; pattern: string; radix: number; modulus: number }) => {
  n: number; m: number; count: number; pattern_hash: number; hash_updates: number; hash_hits: number;
  spurious: number; comparisons: number; matches: number[];
  hits: { at: number; hash: number; comparisons: number; matched: boolean }[]; window_hashes: number[];
};
