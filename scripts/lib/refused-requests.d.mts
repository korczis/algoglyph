import type { Control } from './refusals.mjs';
export const WITHOUT: string;
export function refusedCounts(root: string): Map<string, number>;
export function broughtOne(list: string[], counts: Map<string, number>): string[];
export function judgeWithout(counts: Map<string, number>, list: string[], base?: string[] | null): string[];
export function listAt(root: string, rev: string): string[] | null;
export function withoutErrors(root: string, rev?: string | null): string[];
export function shrinkWithout(root: string): string[];
export function withoutControls(root: string): Control[];
