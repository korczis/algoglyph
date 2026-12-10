// The line-coverage gate for new code (scripts/coverage.mjs, scripts/lib/coverage-core.mjs): a
// source map decoded, V8's nested block ranges resolved innermost first, the runs of many pages
// merged, a diff's changed lines read, and each changed line of code judged by what ran.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { changedLines, decodeMappings, executed, glob, intervals, judge, lineHits, union, within } from '../scripts/lib/coverage-core.mjs';
import { repoSources, sourceMaps } from '../scripts/lib/vite-sourcemaps.mjs';

describe('coverage gate: the pure parts', () => {
  it('decodes a source map\'s mappings, relative fields and all', () => {
    // fields: generated column, source, original line, original column (each relative to the last);
    // CAAC moves one column; AACA, on the next generated line, one original line; gBAAE is column +16
    expect(decodeMappings('AAAA,CAAC;AACA,gBAAE;;A')).toEqual([[0, 0, 0, 0], [0, 1, 0, 0], [1, 0, 0, 1], [1, 16, 0, 1]]);
    expect(decodeMappings('AAAA,ACAA')).toEqual([[0, 0, 0, 0], [0, 0, 1, 0]]);
    expect(decodeMappings('AACAD,AADA')).toEqual([[0, 0, 0, 1], [0, 0, 0, 0]]);
    expect(() => decodeMappings('A!')).toThrow('not base64 VLQ');
  });

  it('gives each byte the count of the innermost range that holds it', () => {
    const fns = [
      { ranges: [{ startOffset: 0, endOffset: 100, count: 1 }, { startOffset: 10, endOffset: 20, count: 0 }] },
      { ranges: [{ startOffset: 30, endOffset: 60, count: 2 }, { startOffset: 40, endOffset: 50, count: 0 }] },
      { ranges: [{ startOffset: 70, endOffset: 90, count: 0 }] },
    ];
    expect(executed(100, fns)).toEqual([[0, 10], [20, 40], [50, 70], [90, 100]]);
    expect(executed(5, [{ ranges: [{ startOffset: 0, endOffset: 50, count: 3 }] }])).toEqual([[0, 5]]);
    expect(intervals(new Uint8Array([1, 1, 0, 1]))).toEqual([[0, 2], [3, 4]]);
  });

  it('merges the runs of many pages and answers whether a byte ran', () => {
    const u = union([[0, 5], [10, 12]], [[4, 8], [20, 30], [12, 14]]);
    expect(u).toEqual([[0, 8], [10, 14], [20, 30]]);
    expect([0, 7, 8, 13, 14, 25, 30].map((o) => within(u, o))).toEqual([true, true, false, true, false, true, false]);
    expect(within([], 3)).toBe(false);
  });

  it('reads the lines a diff adds or changes, on the new side', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts', '--- a/src/a.ts', '+++ b/src/a.ts',
      '@@ -3,0 +4,2 @@', '+x', '+y', '@@ -10 +12 @@', '-old', '+new', '@@ -20,2 +23,0 @@', '-gone', '-gone',
      'diff --git a/src/b.ts b/src/b.ts', 'deleted file mode 100644', '--- a/src/b.ts', '+++ /dev/null', '@@ -1,2 +0,0 @@',
    ].join('\n');
    const c = changedLines(diff);
    expect([...c.keys()]).toEqual(['src/a.ts']);
    expect([...c.get('src/a.ts')!]).toEqual([4, 5, 12]);
  });

  it('turns path globs into patterns', () => {
    expect(glob('src/flow/cli.ts').test('src/flow/cli.ts')).toBe(true);
    expect(glob('src/*/worker.ts').test('src/workflow/worker.ts')).toBe(true);
    expect(glob('src/*.ts').test('src/flow/cli.ts')).toBe(false);
    expect(glob('src/**.ts').test('src/flow/cli.ts')).toBe(true);
  });

  it('judges each changed line of code by what ran, and refuses a file no chunk holds', () => {
    // one chunk of two generated lines: `a();b();` on line 0, `c();` on line 1
    const code = 'a();b();\nc();';
    // a() ← src/x.ts line 1, b() ← line 2, c() ← line 4; line 3 (a type) has no mapping
    const map = { sources: ['src/x.ts'], mappings: 'AAAA,IACA;AAEA' };
    const hits = lineHits([{ code, map, ran: [[0, 4], [9, 13]] }]);
    expect([...hits.get('src/x.ts')!]).toEqual([[1, true], [2, false], [4, true]]);
    const never = lineHits([{ code, map, ran: null }, { code, map: { sources: [], mappings: 'AAAA' }, ran: null }]);
    expect([...never.get('src/x.ts')!.values()]).toEqual([false, false, false]);
    const changed = new Map([
      ['src/x.ts', new Set([1, 2, 3, 4])], ['src/node.ts', new Set([7, 8])], ['src/w.ts', new Set([1])],
      ['src/types.d.ts', new Set([1])], ['test/x.test.ts', new Set([1])],
    ]);
    const v = judge(changed, hits, [{ path: 'src/w.ts', reason: 'a worker' }]);
    expect(v).toEqual({
      tested: 2, untested: [{ file: 'src/x.ts', line: 2 }],
      unmeasured: [{ file: 'src/node.ts', lines: [7, 8] }], exempted: [{ file: 'src/w.ts', lines: 1, reason: 'a worker' }],
    });
    // a file no chunk holds is judged on the lines its own transpilation has code on: none, none asked
    const typed = judge(changed, hits, [{ path: 'src/w.ts', reason: 'a worker' }], undefined, new Map([['src/node.ts', new Set([8])]]));
    expect(typed.unmeasured).toEqual([{ file: 'src/node.ts', lines: [8] }]);
    expect(judge(new Map([['src/types.ts', new Set([3])]]), hits, [], undefined, new Map([['src/types.ts', new Set<number>()]])).unmeasured).toEqual([]);
  });
});

describe('coverage gate: the command', () => {
  // a built chunk, its map, a run, a diff and the exemptions, all in a scratch folder
  const fixture = (ran: number[][], exempt = 'exempt: []\n') => {
    const dir = mkdtempSync(join(tmpdir(), 'coverage-gate-'));
    mkdirSync(join(dir, 'dist/assets'), { recursive: true });
    mkdirSync(join(dir, 'maps/assets'), { recursive: true });
    mkdirSync(join(dir, 'v8'), { recursive: true });
    writeFileSync(join(dir, 'dist/assets/app.js'), 'a();b();\nc();');
    writeFileSync(join(dir, 'maps/assets/app.js.map'), JSON.stringify({ version: 3, sources: ['src/x.ts'], mappings: 'AAAA,IACA;AAEA' }));
    writeFileSync(join(dir, 'v8/v8-1.json'), JSON.stringify({ scripts: { 'assets/app.js': ran } }));
    writeFileSync(join(dir, 'change.diff'), '+++ b/src/x.ts\n@@ -0,0 +1,4 @@\n+a\n+b\n+type\n+c\n');
    writeFileSync(join(dir, 'exempt.yaml'), exempt);
    return (...extra: string[]) => spawnSync('node', ['scripts/coverage.mjs', '--diff', join(dir, 'change.diff'), '--v8', join(dir, 'v8'),
      '--maps', join(dir, 'maps'), '--dist', join(dir, 'dist'), '--exempt', join(dir, 'exempt.yaml'), ...extra], { encoding: 'utf8' });
  };

  it('passes when every changed line of code ran, and prints the exemptions', () => {
    const r = fixture([[0, 13]], 'exempt:\n  - path: src/flow/cli.ts\n    reason: runs in Node only\n')();
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('1 written exemption(s) in');
    expect(r.stdout).toContain('src/flow/cli.ts: runs in Node only');
    expect(r.stdout).toContain('3 changed line(s) of code in src/, 3 ran, 0 did not');
  });

  it('refuses a changed line of code in a file no chunk holds, and passes a changed type there', () => {
    const dir = mkdtempSync(join(tmpdir(), 'coverage-unheld-'));
    for (const d of ['src', 'dist/assets', 'maps/assets', 'v8']) mkdirSync(join(dir, d), { recursive: true });
    writeFileSync(join(dir, 'dist/assets/app.js'), 'a();');
    writeFileSync(join(dir, 'maps/assets/app.js.map'), JSON.stringify({ version: 3, sources: ['src/x.ts'], mappings: 'AAAA' }));
    writeFileSync(join(dir, 'v8/v8-1.json'), JSON.stringify({ scripts: { 'assets/app.js': [[0, 4]] } }));
    writeFileSync(join(dir, 'src/only-node.ts'), 'export interface A { x: number }\nexport const b = 1;\n');
    const judgeOf = (diff: string) => {
      writeFileSync(join(dir, 'change.diff'), diff);
      return spawnSync('node', [join(process.cwd(), 'scripts/coverage.mjs'), '--diff', 'change.diff', '--v8', 'v8', '--maps', 'maps', '--dist', 'dist', '--exempt', 'none.yaml'], { encoding: 'utf8', cwd: dir });
    };
    const both = judgeOf('+++ b/src/only-node.ts\n@@ -0,0 +1,2 @@\n+a\n+b\n');
    expect(both.status, both.stderr).toBe(1);
    expect(both.stderr).toContain('UNMEASURED src/only-node.ts: lines 2 (no built chunk holds this file');
    const typeOnly = judgeOf('+++ b/src/only-node.ts\n@@ -0,0 +1 @@\n+a\n');
    expect(typeOnly.status, typeOnly.stderr).toBe(0);
    expect(typeOnly.stdout).toContain('0 written exemption(s)');
  });

  it('refuses a line no test ran, by file and line', () => {
    const r = fixture([[0, 4], [9, 13]])();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('UNTESTED src/x.ts:2');
  });

  it('refuses inputs that are missing or of another build, and an exemption without a reason', () => {
    const run = fixture([[0, 13]]);
    expect(run('--v8', '/nonexistent').status).toBe(0);
    const none = spawnSync('node', ['scripts/coverage.mjs', '--diff', '/dev/null', '--v8', '/nonexistent'], { encoding: 'utf8' });
    expect(none.status).toBe(2);
    expect(none.stderr).toContain('no coverage was recorded');
    const other = fixture([[0, 13]]);
    expect(other('--dist', '/nonexistent').status).toBe(2);
    const bad = fixture([[0, 13]], 'exempt:\n  - path: src/x.ts\n')();
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('every exemption names a path and a written reason');
  });
});

describe('coverage gate: what feeds it', () => {
  it('records the union of every page\'s run of the site\'s own scripts, written when the browser closes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'v8-coverage-'));
    vi.stubEnv('AUDIT_COVERAGE', dir);
    vi.resetModules();
    const { cover } = await import('../scripts/lib/v8-coverage.mjs');
    const script = (url: string, ranges: { startOffset: number; endOffset: number; count: number }[]) => ({ url, source: 'x'.repeat(10), functions: [{ ranges }] });
    const runs = [
      [script('http://127.0.0.1:1/assets/app-1.js', [{ startOffset: 0, endOffset: 10, count: 1 }, { startOffset: 4, endOffset: 8, count: 0 }]), script('http://127.0.0.1:1/', [{ startOffset: 0, endOffset: 10, count: 1 }])],
      [script('http://127.0.0.1:1/assets/app-1.js?v=1', [{ startOffset: 0, endOffset: 10, count: 1 }, { startOffset: 6, endOffset: 9, count: 0 }])],
      [script('not a url', [{ startOffset: 0, endOffset: 10, count: 1 }])],
    ];
    const closed: string[] = [];
    const browser = { close: async () => { closed.push('browser'); } };
    const pages: unknown[] = [];
    const context = { pages: () => pages, browser: () => browser, close: async () => { closed.push('context'); } };
    const page = (entries: unknown[], fails = false) => {
      const p = {
        context: () => context, close: async () => { closed.push('page'); },
        coverage: { startJSCoverage: async () => {}, stopJSCoverage: async () => { if (fails) throw new Error('gone'); return entries; } },
      };
      pages.push(p);
      return p;
    };
    const [a, b, c, d] = [page(runs[0]), page(runs[1]), page(runs[2]), page([], true)];
    for (const p of [a, b, c, d]) await cover(p);
    await a.close();
    await a.close();
    await context.close();
    await browser.close();
    expect(closed).toEqual(['page', 'page', 'context', 'browser']);
    const [file, ...more] = readdirSync(dir);
    // one file per process, named so that two shards' files never overwrite each other
    expect(more).toEqual([]);
    expect(file).toMatch(new RegExp(`^v8-${process.pid}-[0-9a-f]{8}\\.json$`));
    // the first page skipped bytes 4..8, the second 6..9: only 6..8 ran on neither; the page's own
    // inline script, a URL that is none and a page whose coverage is gone are left out
    expect(JSON.parse(readFileSync(join(dir, file), 'utf8'))).toEqual({ scripts: { 'assets/app-1.js': [[0, 6], [8, 10]] } });
    vi.unstubAllEnvs();
  });

  it('keeps what a document ran when the gate reloads the page or opens another document', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'v8-coverage-'));
    vi.stubEnv('AUDIT_COVERAGE', dir);
    vi.resetModules();
    const { cover } = await import('../scripts/lib/v8-coverage.mjs');
    // each take hands back what the document ran since the last start: bytes [i, i + 1) the i-th time
    const calls: string[] = [];
    let taken = 0;
    let url = 'about:blank';
    const browser = { close: async () => {} };
    const context = { pages: () => [], browser: () => browser, close: async () => {} };
    const p = {
      context: () => context, url: () => url,
      goto: async (to: string) => { calls.push(`goto ${to}`); url = new URL(to, url === 'about:blank' ? to : url).href; },
      reload: async () => { calls.push('reload'); },
      goBack: async () => { calls.push('back'); },
      goForward: async () => { calls.push('forward'); },
      coverage: {
        startJSCoverage: async () => { calls.push('start'); },
        stopJSCoverage: async () => {
          calls.push('take');
          const i = taken++;
          return [{ url: 'http://h/assets/app.js', source: 'x'.repeat(10), functions: [{ ranges: [{ startOffset: 0, endOffset: 10, count: 0 }, { startOffset: i, endOffset: i + 1, count: 1 }] }] }];
        },
      },
    };
    await cover(p);
    await p.goto('http://h/#/a');
    // another fragment of the same document keeps it, and its coverage runs on
    await p.goto('#/b');
    await p.reload();
    await p.goBack();
    await p.goForward();
    await p.goto('http://h/other');
    await browser.close();
    expect(calls).toEqual(['start', 'take', 'start', 'goto http://h/#/a', 'goto #/b', 'take', 'start', 'reload', 'take', 'start', 'back',
      'take', 'start', 'forward', 'take', 'start', 'goto http://h/other', 'take']);
    const [file] = readdirSync(dir);
    expect(JSON.parse(readFileSync(join(dir, file), 'utf8'))).toEqual({ scripts: { 'assets/app.js': [[0, 6]] } });
    // a page gone before a navigation is dropped, and the navigation goes on
    const q = { ...p, coverage: { startJSCoverage: async () => {}, stopJSCoverage: async () => { throw new Error('gone'); } } };
    await cover(q);
    await q.reload();
    await q.reload();
    expect(calls.slice(-2)).toEqual(['reload', 'reload']);
    vi.unstubAllEnvs();
  });

  it('records nothing without AUDIT_COVERAGE', async () => {
    vi.stubEnv('AUDIT_COVERAGE', '');
    vi.resetModules();
    const { cover } = await import('../scripts/lib/v8-coverage.mjs');
    let started = false;
    await cover({ coverage: { startJSCoverage: async () => { started = true; } } });
    expect(started).toBe(false);
    vi.unstubAllEnvs();
  });

  it('moves each written map out of the site, its sources relative to the repository', () => {
    expect(repoSources(['../../src/a.ts', '../../node_modules/x/y.js'], '/repo/dist/assets', '/repo')).toEqual(['src/a.ts', 'node_modules/x/y.js']);
    const root = mkdtempSync(join(tmpdir(), 'sourcemaps-'));
    vi.stubEnv('ALGOGLYPH_SOURCEMAPS', 'maps');
    const plugin = sourceMaps({ root }) as unknown as { buildStart(): void; writeBundle(o: { dir?: string }): void };
    mkdirSync(join(root, 'maps/stale'), { recursive: true });
    plugin.buildStart();
    expect(readdirSync(root)).toEqual([]);
    mkdirSync(join(root, 'dist/assets'), { recursive: true });
    writeFileSync(join(root, 'dist/assets/app.js'), 'a();');
    writeFileSync(join(root, 'dist/assets/app.js.map'), JSON.stringify({ version: 3, sources: ['../../src/app.ts'], sourcesContent: ['code'], mappings: 'AAAA' }));
    writeFileSync(join(root, 'dist/sw.js.map'), JSON.stringify({ version: 3, mappings: '' }));
    plugin.writeBundle({ dir: join(root, 'dist') });
    expect(readdirSync(join(root, 'dist'), { recursive: true }).map(String).sort()).toEqual(['assets', 'assets/app.js']);
    expect(JSON.parse(readFileSync(join(root, 'maps/assets/app.js.map'), 'utf8'))).toEqual({ version: 3, sources: ['src/app.ts'], mappings: 'AAAA' });
    expect(JSON.parse(readFileSync(join(root, 'maps/sw.js.map'), 'utf8')).sources).toEqual([]);
    // without a folder named, the build's dist under the root is the one written
    writeFileSync(join(root, 'dist/late.js.map'), JSON.stringify({ version: 3, sources: [], mappings: '' }));
    plugin.writeBundle({});
    expect(readdirSync(join(root, 'maps')).sort()).toEqual(['assets', 'late.js.map', 'sw.js.map']);
    vi.unstubAllEnvs();
  });
});
