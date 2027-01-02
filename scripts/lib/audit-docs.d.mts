// Types for scripts/lib/audit-docs.mjs (the browser gate's document judge), for the tests.
import type { BrowserContext, Page } from 'playwright-core';

export interface DocName { text: string; href: string; code?: boolean }
export interface DocFinding { check: 'missing' | 'raw-markdown' | 'diagram' | 'formula' | 'unlinked-name' | 'misplaced-link'; what: string }

export function docNames(src: {
  entries: readonly { id: string; title: string }[];
  tools?: readonly string[];
  adrs: readonly { n: string; path: string }[];
  rules: readonly { id: string; path: string }[];
}): DocName[];
export function judgeDoc(args: { sel: string; names: readonly DocName[]; self?: string; each?: boolean }): DocFinding[];
export function settled(p: Page, sel: string): Promise<void>;
export const PLANTED: readonly { check: DocFinding['check']; body: string }[];
export const PLANTED_PAPERS: readonly { check: DocFinding['check']; body: string }[];
export function paperControl(context: BrowserContext, fail: (where: string, what: string) => void, where?: string): Promise<void>;
export function negativeControl(context: BrowserContext, fail: (where: string, what: string) => void, where?: string): Promise<void>;
