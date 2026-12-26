// What the IDE derives from a file without a browser (ADR 0019): the outline of a source, what a
// provenance means, the driver that runs a Rhai package on an input, and the commands that run
// the same script natively. Pure: test/ide-model.test.ts.
import type { Lang, Provenance } from './sources';

/** The ADRs and rules a rendered document links (scripts/lib/vite-sources.mjs NAMES_FILE). */
export const NAMES_FILE_PATH = 'sources/names.json';

export interface Symbol { name: string; kind: string; line: number; depth: number }

const RULES: Partial<Record<Lang, RegExp>> = {
  typescript: /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(function\*?|class|interface|type|enum|const|let)\s+([A-Za-z_$][\w$]*)/,
  rust: /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:unsafe\s+)?(?:extern\s+"C"\s+)?(fn|struct|enum|trait|mod|const|static|type|impl(?:<[^>]*>)?)\s+([A-Za-z_][\w]*(?:<[^>]*>)?(?:\s+for\s+[A-Za-z_][\w:]*)?)/,
  rhai: /^\s*(?:private\s+)?(fn)\s+([A-Za-z_]\w*)/,
  wat: /^\s*\((func)\s+\$([\w.]+)/,
  lean4: /^\s*(?:@\[[^\]]*\]\s*)?(?:private\s+|protected\s+|noncomputable\s+)*(theorem|lemma|def|abbrev|structure|inductive|instance|namespace)\s+([^\s(:{[]+)/,
  yaml: /^([A-Za-z_][\w.-]*):(?:\s|$)/,
};

/** The symbols a reader jumps to: declarations, functions, top-level keys, headings. */
export function outline(text: string, lang: Lang): Symbol[] {
  const out: Symbol[] = [];
  const lines = text.split('\n');
  if (lang === 'markdown') {
    let fence = false;
    let front = lines[0]?.trim() === '---';
    lines.forEach((l, i) => {
      if (front) { if (i > 0 && l.trim() === '---') front = false; return; }
      if (/^(```|~~~)/.test(l)) fence = !fence;
      const m = !fence && /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l);
      if (m) out.push({ name: m[2], kind: 'heading', line: i + 1, depth: m[1].length - 1 });
    });
    return out;
  }
  if (lang === 'json') {
    try {
      const v = JSON.parse(text) as unknown;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        for (const k of Object.keys(v)) {
          const at = lines.findIndex((l) => l.includes(`"${k}"`));
          out.push({ name: k, kind: 'key', line: at + 1 || 1, depth: 0 });
        }
      }
    } catch { /* not JSON: no outline */ }
    return out;
  }
  const re = RULES[lang];
  if (!re) return out;
  lines.forEach((l, i) => {
    if (lang === 'yaml' && /^\s/.test(l)) return;
    const m = re.exec(l);
    if (!m) return;
    if (lang === 'yaml') { out.push({ name: m[1], kind: 'key', line: i + 1, depth: 0 }); return; }
    const depth = Math.min(3, Math.floor((/^\s*/.exec(l)?.[0].length ?? 0) / (lang === 'rust' ? 4 : 2)));
    out.push({ name: m[2].replace(/\s+/g, ' '), kind: m[1].replace(/<.*$/, ''), line: i + 1, depth });
  });
  return out;
}

/** What each provenance means, as the inspector and the legend say it. */
export function provenanceNote(p: Provenance): string {
  switch (p) {
    case 'hand-written': return 'written by a person for this plate';
    case 'derived': return 'written by a generator; edit its source, never it';
    case 'dynamic': return 'computed at run time in this tab';
    case 'generic': return 'shared code this plate instantiates';
    case 'wasm': return 'the compiled module\'s exports, read from its bytes';
    case 'lean4': return 'a Lean 4 proof';
  }
}

/** The lines appended to a package to run it on `input`, the way the registry runs it. */
export function rhaiDriver(check: boolean): string {
  return [
    '// the IDE\'s driver: run the package on `input` and apply its own check, as the registry does',
    'let ide_output = run(input);',
    `#{ output: ide_output, check: ${check ? 'check(input, ide_output)' : '()'} }`,
  ].join('\n');
}

const shellQuote = (s: string) => `'${s.replaceAll("'", "'\\''")}'`;

/** The native commands: the edited script with the driver, and the registered package unedited. */
export function runCommands(id: string, rhaiPath: string, input: string): { file: string; native: string; invoke: string } {
  let compact = input.trim();
  try { compact = JSON.stringify(JSON.parse(input)); } catch { /* shown as typed */ }
  const pkg = rhaiPath.split('/').at(-2) ?? id;
  const file = `ide-${id}.rhai`;
  return {
    file,
    native: `echo ${shellQuote(compact)} | just capabilities rhai ${file} --input -`,
    invoke: `echo ${shellQuote(compact)} | just capabilities invoke algoglyph.${pkg} -`,
  };
}

/** The IDE's state in the URL. */
export interface IdeQuery {
  file: string; theme: 'dark' | 'light'; view: 'preview' | 'source'; max: boolean; h: string;
  /** The run panel's terminal shell (src/ui/shell.ts): its tab, theme and maximised state. */
  shell: string;
  /** The contract panel (ADR 0031): run, live or step; the probe shown; maximised. */
  mode: 'run' | 'live' | 'step'; step: number; cmax: boolean;
  /** The hook file the contract panel has open (ADR 0041); '' when none is. */
  hooks: string;
  /** The language of the package's documents (rule project.bilingual-algorithm-docs); '' is none chosen. */
  lang: string;
  /** The exercise a link opens (the contract's pedagogy, docs/ARCHITECTURE.md "Livebooks"); '' is none. */
  ex: string;
}

export function parseIdeQuery(query: string): IdeQuery {
  const q = new URLSearchParams(query);
  return {
    file: q.get('file') ?? '',
    theme: q.get('theme') === 'light' ? 'light' : 'dark',
    view: q.get('view') === 'source' ? 'source' : 'preview',
    max: q.get('max') === '1',
    h: q.get('h') ?? '',
    shell: q.get('shell') ?? '',
    mode: q.get('mode') === 'live' ? 'live' : q.get('mode') === 'step' ? 'step' : 'run',
    step: Math.max(0, Number.parseInt(q.get('step') ?? '0', 10) || 0),
    cmax: q.get('cmax') === '1',
    hooks: /^[a-z0-9-]+$/.test(q.get('hooks') ?? '') ? q.get('hooks')! : '',
    lang: /^[a-z]{2}$/.test(q.get('lang') ?? '') ? q.get('lang')! : '',
    ex: /^[a-z0-9-]{1,80}$/.test(q.get('ex') ?? '') ? q.get('ex')! : '',
  };
}

export function ideQueryString(s: IdeQuery): string {
  const q = new URLSearchParams();
  if (s.file) q.set('file', s.file);
  if (s.theme === 'light') q.set('theme', 'light');
  if (s.view === 'source') q.set('view', 'source');
  if (s.max) q.set('max', '1');
  if (s.h) q.set('h', s.h);
  if (s.shell) q.set('shell', s.shell);
  if (s.mode !== 'run') q.set('mode', s.mode);
  if (s.mode === 'step' && s.step) q.set('step', String(s.step));
  if (s.cmax) q.set('cmax', '1');
  if (s.hooks) q.set('hooks', s.hooks);
  if (s.lang) q.set('lang', s.lang);
  if (s.ex) q.set('ex', s.ex);
  return q.toString();
}

/** The language of a package's derived document (algorithms/<id>/i18n/README.<lang>.md), else null. */
export const docLang = (path: string): string | null => /\/i18n\/README\.([a-z]{2})\.md$/.exec(path)?.[1] ?? null;

/** The derived documents of a plate's files, by language, in the order the files list them. */
export function localeDocs(files: readonly string[]): { lang: string; path: string }[] {
  return files.flatMap((path) => {
    const lang = docLang(path);
    return lang ? [{ lang, path }] : [];
  });
}
