/** A run of bytes, [start, end). */
export type Interval = [number, number];
export interface V8Range { startOffset: number; endOffset: number; count: number }
export interface SourceMapLike { sources: readonly string[]; mappings: string }

export function decodeMappings(mappings: string): [number, number, number, number][];
export function executed(length: number, functions: readonly { ranges: readonly V8Range[] }[]): Interval[];
export function intervals(bits: Uint8Array): Interval[];
export function union(a: readonly Interval[], b: readonly Interval[]): Interval[];
export function within(runs: readonly Interval[], offset: number): boolean;
export function changedLines(diff: string): Map<string, Set<number>>;
export function lineHits(chunks: readonly { code: string; map: SourceMapLike; ran: readonly Interval[] | null }[]): Map<string, Map<number, boolean>>;
export function glob(pattern: string): RegExp;
export interface Verdict {
  tested: number;
  untested: { file: string; line: number }[];
  unmeasured: { file: string; lines: number[] }[];
  exempted: { file: string; lines: number; reason: string }[];
}
export const JUDGED: RegExp;
export function judge(changed: Map<string, Set<number>>, hits: Map<string, Map<number, boolean>>, exempt?: readonly { path: string; reason: string }[], judged?: RegExp, code?: Map<string, Set<number>>): Verdict;
