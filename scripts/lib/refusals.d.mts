export interface Row { fields?: Record<string, string>; throws?: Record<string, string[]> }
export interface AskedRequest { id?: string; input: any; repeat?: Record<string, number>; refused?: string }
export interface Control { name: string; errors: string[]; refused: boolean }
export const REFUSALS: string;
export const UNNAMED: string;
export function thrown(source: string): string[];
export function matches(literal: string, message: string): boolean;
export function broken(ids: string[], input: unknown): string[];
export function asked(request: AskedRequest): any;
export function rowOf(ids: string[], source: string, reference: object, requests: AskedRequest[]): { row: Row | null; errors: string[] };
export function derive(root: string): { rows: Record<string, Row>; errors: string[] };
export function render(rows: Record<string, Row>): string;
export function idsOf(text: string): string[];
export function listed(root: string, file: string): string[];
export function prune(root: string, file: string, stale: string[]): string[];
export function namedNow(list: string[], have: Record<string, Row>, errors: string[]): string[];
export function judgeRows(tree: { rows: Record<string, Row>; errors: string[] }, have: Record<string, Row>, unnamed: string[], base?: string[] | null): string[];
export function listAt(root: string, file: string, rev: string): string[] | null;
export function addedTo(file: string, list: string[], base: string[] | null): string[];
export interface Refusal { reason: string; message: string }
export function judgeAnswer(request: AskedRequest & { validator?: string; schema?: string }, ids: string[], answer: Refusal | null, waits?: boolean): string[];
export function refusalErrors(root: string, rev?: string | null): string[];
export function writeRefusals(root: string): { rows: Record<string, Row>; pruned: string[]; errors: string[] };
export function refusalControls(root: string): Control[];
