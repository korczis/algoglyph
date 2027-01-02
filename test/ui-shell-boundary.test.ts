// The rule project.code-surfaces-use-the-shell (ADR 0024), checked: every code or Markdown surface
// of the page is the terminal shell (src/ui/shell.ts, src/ui/shell-model.ts). A second
// implementation is refused by file and line: a <pre> made outside the shell, the highlighter or
// the Markdown renderer called around it, another highlighting or Markdown library. Each exemption
// carries its reason and is printed on every run; the check is proven on planted defects.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfigFromFile } from 'vite';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { blockFor, COPY_SCRIPT } from '../scripts/lib/highlight.mjs';

interface Finding { path: string; line: number; what: string; text: string }

/** What may do each thing, by path. */
const SHELL = ['src/ui/shell.ts', 'src/ui/shell-model.ts'];
const ALLOWED: Record<string, readonly string[]> = {
  pre: SHELL,
  json: SHELL,
  highlight: [...SHELL, 'src/ide/languages.ts'],
  // the pages of docs/ are written by the build, with the app's own renderer (issue #55)
  markdown: ['src/ui/shell.ts', 'src/ide/markdown.ts', 'scripts/lib/records.mjs'],
  // the formulas' gate finds a document's fences with the lexer, and renders nothing
  marked: ['src/ide/markdown.ts', 'scripts/lib/formulas.mjs'],
  formula: ['scripts/lib/formulas.mjs'],
  // the grammar that colours a heading, and the outline of a document's headings
  parser: ['src/ide/languages.ts', 'src/ide/model.ts'],
};

const RULES: { what: keyof typeof ALLOWED | 'library'; re: RegExp; label: string }[] = [
  { what: 'pre', re: /\bh\(\s*['"]pre['"]|createElement\(\s*['"]pre['"]|<pre[\s>]/, label: 'a <pre> outside the shell' },
  { what: 'highlight', re: /\b(highlightToHtml|highlightCode)\s*\(/, label: 'code highlighted outside the shell' },
  { what: 'markdown', re: /\brenderMarkdown\s*\(/, label: 'Markdown rendered outside the shell' },
  { what: 'json', re: /\b(codeBlock|codeBlockHtml|codeLinesHtml)\([^;]*,\s*['"]json['"]/, label: 'JSON shown as a static block, not in the JSON view' },
  { what: 'marked', re: /from\s+['"]marked['"]/, label: 'the Markdown library imported outside its renderer' },
  { what: 'parser', re: /#\{\d(,\d?)?\}/, label: 'a Markdown parser of its own (a heading\'s pattern)' },
  { what: 'formula', re: /from\s+['"](temml|katex|mathjax)[^'"]*['"]|<math[\s>]/, label: 'a formula typeset outside scripts/lib/formulas.mjs (ADR 0056)' },
  { what: 'library', re: /from\s+['"](highlight\.js|prismjs|shiki|markdown-it|remark|micromark|showdown|@shikijs\/[\w-]+)['"]/, label: 'a second highlighter or Markdown library' },
];

/**
 * Exemptions: a path, how many findings of one kind it may hold (a new one still fails), and why.
 * Each is printed on every run.
 */
const EXEMPT: { path: string; what: string; count: number; because: string }[] = [
  {
    path: 'scripts/lib/papers-html.mjs', what: 'marked', count: 1,
    because: 'the papers and the blog are pages without the bundle whose links lead out of papers/ to the site and the repository, and whose names are linked block by block; the renderer differs from the app\'s in links, tables and raw HTML, and takes its code block, its formulas, its diagrams and its linker from the app',
  },
];

/** The landing's install command, read before any script runs: the component's own HTML, byte for byte. */
const INSTALL = blockFor('en')('claude mcp get algoglyph', 'shell', { label: 'Terminal', numbers: false }).trim();

/** The hero's install line: the same block, its one line filled in by the page. */
const HERO = blockFor('en')('x', 'shell', { label: 'Terminal', numbers: false, wrap: true, attrs: { 'data-landing-install-code': '' } }).trim()
  .replace(/<code>.*<\/code>/, '<code><span class="ag-shell-line" x-text="install.line"></span></code>');

/** Every finding in `files` (path to text), exemptions not yet applied. */
export function scan(files: Record<string, string>): Finding[] {
  const out: Finding[] = [];
  for (const [path, text] of Object.entries(files)) {
    text.split('\n').forEach((l, i) => {
      // a comment that names a <pre> is not one
      const code = path.endsWith('.ts') ? l.replace(/^\s*(\/\/|\*|\/\*).*$/, '') : l.replace(/<!--.*?-->/g, '');
      for (const r of RULES) {
        if (!r.re.test(code)) continue;
        if (r.what !== 'library' && ALLOWED[r.what].includes(path)) continue;
        out.push({ path, line: i + 1, what: r.what, text: `${r.label}: ${l.trim().slice(0, 120)}` });
      }
    });
  }
  return out;
}

/** The findings no exemption covers. */
export function refused(findings: Finding[]): Finding[] {
  return findings.filter((f) => {
    const ex = EXEMPT.find((e) => e.path === f.path && e.what === f.what);
    return !ex || findings.filter((g) => g.path === f.path && g.what === f.what).length > ex.count;
  });
}

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = join(dir, d.name);
  return d.isDirectory() ? walk(p) : /\.(ts|mts|js|mjs|html)$/.test(d.name) ? [p] : [];
});

const page = (): Record<string, string> => Object.fromEntries(
  // the build's own pages too: scripts/ writes the papers, the blog and the static pages; its
  // audits (audit-*.mjs) read such markup and plant defects of it, and write no page
  [...walk('src'), ...walk('scripts').filter((p) => !/[\\/]audit-[^\\/]*$/.test(p)), 'index.html'].map((p) => [p.split('\\').join('/'), readFileSync(p, 'utf8').replace(p === 'index.html' ? INSTALL : '\0', '').replace(p === 'index.html' ? HERO : '\0', '')]),
);

describe('every code or Markdown surface uses the terminal shell', () => {
  it('writes the landing\'s install command as the component writes it', () => {
    expect(readFileSync('index.html', 'utf8')).toContain(INSTALL);
    expect(readFileSync('index.html', 'utf8')).toContain(HERO);
    expect(COPY_SCRIPT).toMatch(/^<script>\(function copyOnClick\(doc\s*\)/);
  });

  it('writes the Copy script with the same bytes in the build as in the check of the build', async () => {
    // the build loads the module through Vite's bundled config, the check through Node
    const dir = mkdtempSync(join('test', '.copy-script-'));
    try {
      const file = join(dir, 'vite.config.mjs');
      writeFileSync(file, "import { copyOnClick } from '../../src/ui/copy.ts';\nimport { COPY_SCRIPT } from '../../scripts/lib/highlight.mjs';\nexport default { define: { COPY_SCRIPT, used: String(copyOnClick) } };\n");
      const built = (await loadConfigFromFile({ command: 'build', mode: 'production' }, file))!.config.define!;
      const checked = execFileSync(process.execPath, ['--input-type=module', '-e', "process.stdout.write((await import('./scripts/lib/highlight.mjs')).COPY_SCRIPT)"], { encoding: 'utf8' });
      expect(built.COPY_SCRIPT).toBe(checked);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('finds no second implementation in src/, scripts/ or index.html', () => {
    for (const e of EXEMPT) console.log(`code-surfaces: exempt ${e.path} (${e.count} ${e.what}): ${e.because}`);
    const bad = refused(scan(page()));
    expect(bad.map((f) => `${f.path}:${f.line} ${f.text}`)).toEqual([]);
  });

  it('adds no highlighting or Markdown library beside marked and the CodeMirror grammars', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => /^(highlight\.js|prismjs|shiki|@shikijs\/.*|markdown-it|remark|micromark|showdown|react-syntax-highlighter)$/.test(d))).toEqual([]);
  });

  it('is reused: the IDE, the plate page, the MCP page and the certified labs mount it, and the livebooks, the workflow and the flow studio use its block', () => {
    const files = page();
    const mounts = Object.keys(files).filter((p) => !SHELL.includes(p) && /\bmountShell\s*\(/.test(files[p])).sort();
    expect(mounts).toEqual(['src/ide/page.ts', 'src/ide/try.ts', 'src/landing/labs/mount.ts', 'src/mcp-routes/page.ts']);
    const blocks = Object.keys(files).filter((p) => !SHELL.includes(p) && /\bcodeBlock\s*\(/.test(files[p])).sort();
    expect(blocks).toEqual(['src/flow/studio.ts', 'src/ide/hooks-panel.ts', 'src/ide/page.ts', 'src/livebook/views.ts', 'src/workflow/screen.ts']);
    const docs = Object.keys(files).filter((p) => !SHELL.includes(p) && /\brenderDoc\s*\(/.test(files[p])).sort();
    expect(docs).toEqual(['src/ide/page.ts', 'src/livebook/prose.ts']);
    expect(files['src/ide/markdown.ts']).toMatch(/codeBlockHtml\(/);
    // the second renderer brings no part of its own that the app has
    for (const part of [/blockFor\(ui\)\(/, /diagramHtml\(/, /\bformulas\(\{/, /\banchor\(/]) expect(files['scripts/lib/papers-html.mjs']).toMatch(part);
  });

  it('shows JSON in the one JSON view on every surface (src/ui/json-view.ts)', () => {
    const files = page();
    const users = Object.keys(files).filter((p) => p !== 'src/ui/json-view.ts' && /\b(new JsonView|mountJsonView)\s*\(|import\('\.\/ui\/json-view'\)/.test(files[p])).sort();
    expect(users).toEqual([
      'src/ide/hooks-panel.ts', 'src/ide/page.ts', 'src/landing/labs/mount.ts', 'src/livebook/smart.ts', 'src/livebook/view.ts', 'src/livebook/views.ts',
      'src/main.ts', 'src/ui/schema-editor.ts', 'src/ui/shell.ts', 'src/workflow/screen.ts',
    ]);
    // no JSON is cut short for display any more: the views render it whole, lazily
    for (const p of users) expect(files[p]).not.toMatch(/more characters/);
    // the navbar's switch and the landing's panels are in the page
    expect(files['index.html']).toMatch(/id="json-mode"[^>]*data-json-global/);
    expect(files['index.html']).toMatch(/jsonView\(\$refs\.callJson/);
    expect(files['index.html']).toMatch(/jsonView\(\$refs\.resultJson/);
  });

  it('refuses each kind of second implementation it is meant to (negative controls)', () => {
    const planted = {
      'src/x/a.ts': "const p = h('pre', {});\nconst q = document.createElement('pre');\nel.innerHTML = '<pre>x</pre>';",
      'src/x/b.ts': "import { marked } from 'marked';\nhighlightToHtml(code, 'rust');\nrenderMarkdown(md, {});",
      'src/x/c.ts': "import hljs from 'highlight.js';\n// a comment naming h('pre') is not one",
      'src/x/d.ts': "box.append(codeBlock(JSON.stringify(v, null, 2), 'json', { label: 'value' }));\ncodeBlock(text, 'rust');",
      'src/x/f.ts': "import katex from 'katex';\nel.innerHTML = '<math><mi>x</mi></math>';",
      'src/x/e.ts': 'const head = /^(#{3,6})\\s+(.*)$/.exec(line);\nconst rhai = "#{ x: 1 }";',
      'src/ui/shell.ts': "const ok = h('pre', {});",
      'index.html': '<pre>1</pre>\n<pre>2</pre>\n<!-- <pre> in a comment -->',
    };
    const bad = refused(scan(planted));
    expect(bad.map((f) => `${f.path}:${f.line}:${f.what}`)).toEqual([
      'src/x/a.ts:1:pre', 'src/x/a.ts:2:pre', 'src/x/a.ts:3:pre',
      'src/x/b.ts:1:marked', 'src/x/b.ts:2:highlight', 'src/x/b.ts:3:markdown',
      'src/x/c.ts:1:library',
      'src/x/d.ts:1:json',
      'src/x/f.ts:1:formula', 'src/x/f.ts:2:formula',
      'src/x/e.ts:1:parser',
      // the landing holds none of its own
      'index.html:1:pre', 'index.html:2:pre',
    ]);
  });
});
