// The rule project.code-surfaces-use-the-shell (ADR 0024), checked: every code or Markdown surface
// of the page is the terminal shell (src/ui/shell.ts, src/ui/shell-model.ts). A second
// implementation is refused by file and line: a <pre> made outside the shell, the highlighter or
// the Markdown renderer called around it, another highlighting or Markdown library. Each exemption
// carries its reason and is printed on every run; the check is proven on planted defects.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface Finding { path: string; line: number; what: string; text: string }

/** What may do each thing, by path. */
const SHELL = ['src/ui/shell.ts', 'src/ui/shell-model.ts'];
const ALLOWED: Record<string, readonly string[]> = {
  pre: SHELL,
  highlight: [...SHELL, 'src/ide/languages.ts'],
  markdown: ['src/ui/shell.ts', 'src/ide/markdown.ts'],
  marked: ['src/ide/markdown.ts'],
};

const RULES: { what: keyof typeof ALLOWED | 'library'; re: RegExp; label: string }[] = [
  { what: 'pre', re: /\bh\(\s*['"]pre['"]|createElement\(\s*['"]pre['"]|<pre[\s>]/, label: 'a <pre> outside the shell' },
  { what: 'highlight', re: /\b(highlightToHtml|highlightCode)\s*\(/, label: 'code highlighted outside the shell' },
  { what: 'markdown', re: /\brenderMarkdown\s*\(/, label: 'Markdown rendered outside the shell' },
  { what: 'marked', re: /from\s+['"]marked['"]/, label: 'the Markdown library imported outside its renderer' },
  { what: 'library', re: /from\s+['"](highlight\.js|prismjs|shiki|markdown-it|remark|micromark|showdown|@shikijs\/[\w-]+)['"]/, label: 'a second highlighter or Markdown library' },
];

/**
 * Exemptions: a path, how many findings of one kind it may hold (a new one still fails), and why.
 * Each is printed on every run.
 */
export const EXEMPT: { path: string; what: string; count: number; because: string }[] = [
  {
    path: 'src/mcp-routes/routes.ts', what: 'pre', count: 1,
    because: 'the static tool index page (mcp/index.html) is written at build time by Node without the bundle and runs no script; its one <pre> is the install command as text',
  },
  {
    path: 'index.html', what: 'pre', count: 3,
    because: 'the landing\'s install card and live demo (src/landing, owned by a parallel branch on 2026-12-09); they move to the shell when that branch lands',
  },
];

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
  [...walk('src'), 'index.html'].map((p) => [p.split('\\').join('/'), readFileSync(p, 'utf8')]),
);

describe('every code or Markdown surface uses the terminal shell', () => {
  it('finds no second implementation in src/ or index.html', () => {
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
    expect(blocks).toEqual(['src/flow/studio.ts', 'src/livebook/prose.ts', 'src/livebook/views.ts', 'src/workflow/screen.ts']);
    expect(files['src/ide/markdown.ts']).toMatch(/codeBlockHtml\(/);
  });

  it('refuses each kind of second implementation it is meant to (negative controls)', () => {
    const planted = {
      'src/x/a.ts': "const p = h('pre', {});\nconst q = document.createElement('pre');\nel.innerHTML = '<pre>x</pre>';",
      'src/x/b.ts': "import { marked } from 'marked';\nhighlightToHtml(code, 'rust');\nrenderMarkdown(md, {});",
      'src/x/c.ts': "import hljs from 'highlight.js';\n// a comment naming h('pre') is not one",
      'src/ui/shell.ts': "const ok = h('pre', {});",
      'index.html': '<pre>1</pre>\n<pre>2</pre>\n<pre>3</pre>\n<pre>4</pre>\n<!-- <pre> in a comment -->',
    };
    const bad = refused(scan(planted));
    expect(bad.map((f) => `${f.path}:${f.line}:${f.what}`)).toEqual([
      'src/x/a.ts:1:pre', 'src/x/a.ts:2:pre', 'src/x/a.ts:3:pre',
      'src/x/b.ts:1:marked', 'src/x/b.ts:2:highlight', 'src/x/b.ts:3:markdown',
      'src/x/c.ts:1:library',
      // the exemption covers three; a fourth makes all four count
      'index.html:1:pre', 'index.html:2:pre', 'index.html:3:pre', 'index.html:4:pre',
    ]);
  });
});
