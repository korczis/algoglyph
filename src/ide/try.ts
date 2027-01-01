// A plate's "try it" shell (ADR 0024): the terminal shell (src/ui/shell.ts) on the plate page of
// every plate a Rhai package computes, with the package's source and its docs as tabs (each with
// the provenance and the links the build derived: MCP tool, API route, docs, IDE, Smart Cell,
// GitHub) and a prompt that runs the package in this tab. Nothing is listed here: the package, its
// files and their provenance come from the plate's record (sources/plates/<id>.json) and the
// build's facts (virtual:code-docs).
import codeDocs from 'virtual:code-docs';
import { LANG } from '../core/base';
import { CATALOGUE } from '../core/catalogue';
import { readInReach } from '../core/reach';
import { siteBase } from '../mcp/card';
import { mountShell, rhaiRunner, type Shell, type ShellFile } from '../ui/shell';
import { fileLinks } from '../ui/shell-model';
import { linker, nameIndex } from './links';
import { NAMES_FILE_PATH } from './model';
import { plateFile, type PlateSources } from './sources';

export interface TryOptions {
  id: string;
  /** The shell's state from the plate's link (`shell=…`). */
  state: string | null;
  onState(value: string): void;
  signal: AbortSignal;
}

/** The package a plate's shell runs, from the build's facts; null when no package computes it. */
export const tryPackage = (id: string): string | null => codeDocs.rhai?.[id] ?? null;

/** Said in place of the shell or the IDE while the plate's record cannot be read, and in a file's while the file cannot (issue #215). */
export const AWAY = {
  en: {
    record: 'You are offline and this code has not been read here before. It opens by itself once the network is back.',
    file: 'You are offline and this file has not been read here before. It opens by itself once the network is back.',
  },
  cs: {
    record: 'Jste bez sítě a tento kód tu ještě nebyl načten. Otevře se sám, jakmile bude síť zpět.',
    file: 'Jste bez sítě a tento soubor tu ještě nebyl načten. Otevře se sám, jakmile bude síť zpět.',
  },
};

/** Said when a record or a file cannot be read although there is a network, and on the button that reads it again. */
export const LOST = {
  en: { record: (id: string, why: string) => `No sources for ${id}: ${why}`, file: (path: string, why: string) => `Could not read ${path}: ${why}`, silent: 'no answer', again: 'Try again' },
  cs: { record: (id: string, why: string) => `Kód pro ${id} se nepodařilo načíst: ${why}`, file: (path: string, why: string) => `Nepodařilo se načíst ${path}: ${why}`, silent: 'bez odpovědi', again: 'Zkusit znovu' },
};

/** Mount the shell for plate `id` into `host`; null when the plate has no package or the fetch fails. */
export async function mountTryShell(host: HTMLElement, opts: TryOptions): Promise<Shell | null> {
  const rhai = tryPackage(opts.id);
  if (!rhai) return null;
  const base = siteBase();
  let note: HTMLElement | null = null;
  const away = () => {
    note = document.createElement('p');
    note.className = 'text-sm text-gray-600 dark:text-gray-400';
    note.setAttribute('role', 'status');
    note.dataset.tryAway = '';
    note.textContent = AWAY[LANG].record;
    host.replaceChildren(note);
    opts.signal.addEventListener('abort', () => note?.remove(), { once: true });
  };
  const get = async (url: string, waiting?: () => void) => {
    const href = new URL(url, base).href;
    const r = await readInReach(href, opts.signal, waiting);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r;
  };
  const rec = await (await get(plateFile(opts.id), away)).json() as PlateSources;
  const names = await get(NAMES_FILE_PATH).then((r) => r.json()).catch(() => ({ adrs: [], rules: [] }));
  if (opts.signal.aborted) return null;
  (note as HTMLElement | null)?.remove();
  const tools = rec.plate.tools.map((t) => t.name);
  const pkg = rhai.split('/').at(-2) ?? opts.id;
  const text = (path: string) => (waiting?: (says: string) => void) => get(rec.files[path].url, () => waiting?.(AWAY[LANG].file)).then((r) => r.text());
  const source = text(rhai);
  let cached: Promise<string> | null = null;
  const file = (id: string, path: string): ShellFile => {
    const f = rec.files[path];
    return {
      id, label: path.split('/').at(-1)!, path, lang: f.lang, provenance: f.provenance, why: f.why,
      links: fileLinks({ plate: opts.id, path, tools, docs: rec.plate.docs, pkg: f.role === 'rhai' ? pkg : null, repository: f.url.startsWith('sources/files/'), base }),
      load: text(path),
    };
  };
  const files: ShellFile[] = [file('source', rhai)];
  if (rec.files[rec.plate.docs]) {
    const docs = file('docs', rec.plate.docs);
    const all = nameIndex({ entries: CATALOGUE.entries, tools: [...new Set(Object.values(codeDocs.tools).flat())], adrs: names.adrs ?? [], rules: names.rules ?? [] });
    files.push({ ...docs, render: { path: rec.plate.docs, linker: linker(all, { self: `#/p/${opts.id}`, ids: CATALOGUE.entries.map((e) => e.id) }) } });
  }
  return mountShell(host, {
    id: 'plate', title: `algoglyph.${pkg} · try it`, files, height: 'h-96',
    runner: rhaiRunner(opts.id, `algoglyph.${pkg}`, () => (cached ??= source())),
    state: opts.state, onState: opts.onState,
    greeting: [
      `The package ${rhai}, run here in the lab module.`,
      'Type a JSON request, example (its reference input), examples, or help. ArrowUp recalls.',
    ],
  });
}
