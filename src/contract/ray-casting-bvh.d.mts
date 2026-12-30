/** A time as a fraction [n, d] in lowest terms; [1, 0] is never. */
export type Time = [number, number];
export interface Request { triangles: number[][]; rays: number[][]; split: 'median' | 'sah' | 'none'; leaf: number }
export interface Node { box: number[]; first: number; count: number; depth: number }
export interface Step { ray: number; node: number; box: number[]; outcome: 'missed' | 'behind' | 'beyond' | 'entered' | 'tested'; tests: number; nearest: number }
export interface Result {
  order: number[]; nodes: Node[]; leaves: number; depth: number; hits: { triangle: number; time: Time }[];
  box_tests: number; triangle_tests: number; brute_tests: number; steps: Step[];
}
export const MAX_TRIANGLES: number;
export const MAX_RAYS: number;
export const MAX_LEAF: number;
export const REACH: number;
export const NEVER: Time;
export const earlier: (p: Time, q: Time) => boolean;
export function pierce(ray: number[], tri: number[]): Time;
export const nearest: (ray: number[], tris: number[][]) => Time;
export function read(input: Request, out: Partial<Result>): string | number[][];
export function sides(input: Request, ids: number[]): [number[], number[]] | null;
export function plant(input: Request): { nodes: Node[]; order: number[] };
export function answer(input: Request): { hits: number[][]; counts: [number, number] };
export function replay(input: Request, out: Pick<Result, 'nodes' | 'order'>): { steps: Step[]; named: number[] };
export const EVENTS: Record<string, Record<string, string | string[]>>;
export const VALIDATORS: Record<string, { title: string; check(input: unknown): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: Request, out: Partial<Result>): string | null }>;
export const ORACLES: Record<string, {
  title: string;
  judge(input: unknown, output: unknown, properties: string[]): { ok: boolean; violations: { property: string; message: string }[] };
  caseError(c: unknown): string | null;
  matchesCase(c: unknown, out: unknown): string | null;
  contradict(c: unknown): unknown;
}>;
export const ADAPTERS: Record<string, { title: string; frames(trace: unknown): Step[] }>;
