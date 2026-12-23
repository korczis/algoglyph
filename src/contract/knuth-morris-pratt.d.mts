export const MAX_TEXT: number;
export const MAX_PATTERN: number;
export const EVENTS: Record<string, Record<string, string | unknown[]>>;
export const naiveMatches: (text: string, pattern: string) => number[];
export const borders: (pattern: string) => number[];
export const reference: (text: string, pattern: string) => {
  n: number; m: number; count: number; comparisons: number; prefix_comparisons: number; search_comparisons: number;
  matches: number[]; pi: number[]; slides: { at: number; matched: number; kept: number }[];
};
