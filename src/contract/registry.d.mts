export const MAX_KEYS: number;
export const probeBound: (n: number) => number;
export interface Violation { property: string; message: string }
export interface Judgement { ok: boolean; violations: Violation[] }
export interface Frame { probe: number; lo: number; hi: number; mid: number; value: number; went: 'found' | 'left' | 'right' }
export const VALIDATORS: Record<string, { title: string; check(input: any): string | null }>;
export const PROPERTIES: Record<string, { title: string; check(input: any, output: any): string | null }>;
export const ORACLES: Record<string, { title: string; judge(input: any, output: any, properties: string[]): Judgement; judgeAsync?(input: any, output: any, properties: string[], ctx?: { invoke(capability: string, request: unknown): Promise<any> }): Promise<Judgement>; caseError(c: any): string | null; matchesCase(c: any, out: any): string | null; contradict(c: any): any }>;
export const ADAPTERS: Record<string, { title: string; frames(trace: unknown): Frame[] }>;
export const linearScan: (keys: number[], key: number) => { found: boolean; indices: number[] };
export const RUNTIME_MODES: string[];
export const RELATIONS: string[];
export const REGISTRIES: Record<string, Record<string, unknown>>;
export const idsOf: (kind: string) => string[];
export const resolveError: (kind: string, id: string) => string | null;
export const preconditionFailures: (ids: string[], input: unknown) => { validator: string; message: string }[];
export const epistemicStatus: (a: { formal: { relation_to_rhai: string; proved?: boolean } | null; oracleOk: boolean | null }) => { id: string; label: string };
export const mergeRegistries: (modules: Record<string, Record<string, Record<string, unknown>>>) => Record<'validator' | 'property' | 'oracle' | 'adapter', Record<string, any>>;
