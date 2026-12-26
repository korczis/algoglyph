export function deal<T>(list: readonly T[], k: number, n: number): T[];
export function placeSolo(o: { passes: readonly string[]; sections: readonly string[]; seconds: Record<string, readonly number[]>; n: number }):
  { part: Map<string, number>; load: number[] };
export function unmeasured(o: { passes: readonly string[]; sections: readonly string[]; seconds: Record<string, readonly number[] | undefined> }): string[];
