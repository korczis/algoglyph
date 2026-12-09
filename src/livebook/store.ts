// What a session keeps in this browser (IndexedDB, database `algoglyph-livebook`): results by
// fingerprint, so a reopened document shows what is still valid as cached; and local drafts of
// documents. Nothing here enters a link or a shared document. Without IndexedDB (a private window
// may refuse it) everything works the same and nothing is kept.
import type { Cache, Result } from './session';

const DB = 'algoglyph-livebook';
const VERSION = 1;
const STORES = ['results', 'drafts'] as const;
type StoreName = typeof STORES[number];

let opened: Promise<IDBDatabase | null> | null = null;

function db(): Promise<IDBDatabase | null> {
  opened ??= new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  });
  return opened;
}

async function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const d = await db();
  if (!d) return undefined;
  return new Promise((resolve) => {
    const t = d.transaction(store, mode);
    const r = fn(t.objectStore(store));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(undefined);
  });
}

/** Results by fingerprint, in IndexedDB. */
export const idbCache: Cache = {
  async get(fp) {
    return (await tx<Result>('results', 'readonly', (s) => s.get(fp))) ?? undefined;
  },
  async put(fp, r) {
    await tx('results', 'readwrite', (s) => s.put(r, fp));
  },
};

export interface Draft { key: string; text: string; saved: string; title: string }

export async function saveDraft(d: Draft): Promise<void> {
  await tx('drafts', 'readwrite', (s) => s.put(d, d.key));
}

export async function loadDraft(key: string): Promise<Draft | undefined> {
  return tx<Draft>('drafts', 'readonly', (s) => s.get(key));
}

export async function drafts(): Promise<Draft[]> {
  return (await tx<Draft[]>('drafts', 'readonly', (s) => s.getAll())) ?? [];
}

export async function dropDraft(key: string): Promise<void> {
  await tx('drafts', 'readwrite', (s) => s.delete(key));
}

/** A cache in memory, for tests and for a browser without IndexedDB. */
export function memoryCache(): Cache & { map: Map<string, Result> } {
  const map = new Map<string, Result>();
  return { map, async get(fp) { return map.get(fp); }, async put(fp, r) { map.set(fp, r); } };
}
