import type { Lab, Evidence } from './certified-labs.mjs';
export const SPEC: string;
export const EVIDENCE: string;
export function liveIds(root: string): Set<string>;
export function loadLabs(root?: string): { spec: any; capabilities: any[]; labs: Lab[]; evidence: Evidence | null; live: Set<string>; algorithms: Set<string> };
export function sha256(s: string): string;
export const PUBLISHED: string;
export function published(root?: string, revision?: string | null): any;
