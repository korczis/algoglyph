export interface Page { status: number; missing: boolean; bytes: Uint8Array; text(): string }
export type Read = (url: string, init?: RequestInit) => Promise<Page>;
export function retryAfter(value: string | null | undefined, now?: number): number;
export function productionReader(bounds?: {
  tries?: number; first?: number; longest?: number; total?: number; patience?: number; log?: (said: string) => void;
}): Read;
export function productionFile(base: string, read?: Read): {
  (path: string, as?: 'text'): Promise<string>;
  (path: string, as: 'bytes'): Promise<Uint8Array>;
};
