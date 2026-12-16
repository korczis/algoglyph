// The #/coverage page (issue #75): its route, its state in the URL, its counts derived from the
// published matrix (public/capability-coverage.json), the links each row and cell lead to, and the
// README figure build-readme derives from the same file. The page itself is judged in a real
// browser by the browser gate's coverage section (scripts/lib/audit-capability-coverage.mjs).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../src/core/catalogue';
import { parseRoute } from '../src/core/route';
import {
  cellText, columnsOf, coverageHref, evidenceHref, kindsOf, parseCoverage, rowHref, summary, visibleRows, type Coverage,
} from '../src/capability-coverage/model';

const REAL = JSON.parse(readFileSync('public/capability-coverage.json', 'utf8')) as Coverage;

const ok = (n = 1) => ({ ok: true, n, d: 1, evidence: ['test/x.test.ts'] });
const gap = { ok: false, n: 0, d: 1, evidence: [] };
const na = { ok: null, na: 0 };
// a real lab, so the link the fixture asks for resolves
const LAB = CATALOGUE.labs[0].id;
const FIX: Coverage = {
  states: ['DECLARED', 'TESTED'],
  columns: { tests: { state: 'TESTED', holds: 'a test names it' }, 'mcp-tool': { state: 'DECLARED', holds: 'a tool names it' } },
  not_applicable: [{ rows: ['algorithm'], columns: ['tests'], reason: 'judged elsewhere' }, { rows: ['capability', 'lab'], columns: ['mcp-tool'], reason: 'not a folder' }],
  rows: [
    { id: 'fx.one.first', kind: 'capability', title: 'First', cells: { tests: ok(3), 'mcp-tool': na } },
    { id: 'fx.two.second', kind: 'capability', title: 'Second', cells: { tests: gap, 'mcp-tool': na } },
    { id: `lab.${LAB}`, kind: 'lab', title: 'A lab', cells: { tests: ok(), 'mcp-tool': na } },
    { id: 'algorithms/fx-folder', kind: 'algorithm', title: 'A folder', cells: { tests: na, 'mcp-tool': gap } },
  ],
  gaps: { tests: 1, 'mcp-tool': 1 },
  applicable: { tests: 3, 'mcp-tool': 1 },
  ceilings: { tests: { max: 1, reason: 'one is open' }, 'mcp-tool': { max: 2, reason: 'folders move' } },
} as Coverage;

describe('the #/coverage route', () => {
  it('opens the coverage view with its query, and nothing below it', () => {
    expect(parseRoute('#/coverage')).toEqual({ view: 'coverage', key: '', id: '', query: '' });
    expect(parseRoute('#/coverage?kind=lab&gaps=any')).toMatchObject({ view: 'coverage', query: 'kind=lab&gaps=any' });
    expect(parseRoute('#/coverage/extra').view).toBe('browse');
  });
});

describe('the page state', () => {
  it('reads a kind, a gap filter and an open cell, and writes them back', () => {
    const s = parseCoverage('kind=capability&gaps=tests&row=fx.two.second&col=tests', FIX);
    expect(s).toEqual({ kind: 'capability', gaps: 'tests', row: 'fx.two.second', col: 'tests' });
    expect(coverageHref(s)).toBe('#/coverage?kind=capability&gaps=tests&row=fx.two.second&col=tests');
    expect(parseCoverage(coverageHref(s).split('?')[1], FIX)).toEqual(s);
  });
  it('drops what does not resolve: an unknown kind, column, row, or a cell that does not apply', () => {
    const plain = { kind: 'all', gaps: '', row: '', col: '' };
    expect(parseCoverage('kind=planet&gaps=nope&row=fx.one.first&col=nope', FIX)).toEqual(plain);
    expect(parseCoverage('row=no.such.row&col=tests', FIX)).toEqual(plain);
    expect(parseCoverage('row=fx.one.first&col=mcp-tool', FIX)).toEqual(plain);
    expect(parseCoverage('row=fx.one.first&col=toString', FIX)).toEqual(plain);
    expect(coverageHref(plain as never)).toBe('#/coverage');
    expect(parseCoverage('gaps=any', FIX).gaps).toBe('any');
  });
  it('shows the rows of a kind, and only those with a gap where asked', () => {
    const ids = (q: string) => visibleRows(FIX, parseCoverage(q, FIX)).map((r) => r.id);
    expect(ids('')).toEqual(FIX.rows.map((r) => r.id));
    expect(ids('kind=lab')).toEqual([`lab.${LAB}`]);
    expect(ids('gaps=any')).toEqual(['fx.two.second', 'algorithms/fx-folder']);
    expect(ids('gaps=mcp-tool')).toEqual(['algorithms/fx-folder']);
    expect(ids('kind=capability&gaps=mcp-tool')).toEqual([]);
  });
});

describe('the matrix as the page counts it', () => {
  it('lists each kind once and judges each by the columns that apply to it', () => {
    expect(kindsOf(FIX)).toEqual(['capability', 'lab', 'algorithm']);
    expect(columnsOf(FIX, 'capability')).toEqual(['tests']);
    expect(columnsOf(FIX, 'algorithm')).toEqual(['mcp-tool']);
  });
  it('counts every column from the rows, beside its ceiling', () => {
    expect(summary(FIX)).toEqual([
      { col: 'tests', state: 'TESTED', holds: 'a test names it', held: 2, applicable: 3, gaps: 1, max: 1, reason: 'one is open' },
      { col: 'mcp-tool', state: 'DECLARED', holds: 'a tool names it', held: 0, applicable: 1, gaps: 1, max: 2, reason: 'folders move' },
    ]);
  });
  it('agrees with the published matrix: its gaps, what each column judges, and the ceilings', () => {
    const s = summary(REAL);
    expect(s.map((m) => m.col)).toEqual(Object.keys(REAL.columns));
    for (const m of s) {
      expect(m.gaps).toBe(REAL.gaps[m.col]);
      expect(m.applicable).toBe(REAL.applicable[m.col]);
      expect(m.gaps).toBeLessThanOrEqual(m.max);
    }
    expect(Object.keys(REAL.ceilings).sort()).toEqual(Object.keys(REAL.columns).sort());
  });
  it('words a cell as docs/CAPABILITY-COVERAGE.md does', () => {
    expect(cellText({ ok: true, n: 3, d: 1 }, 'tests')).toBe('3 of 1');
    expect(cellText({ ok: false, n: 40960, d: 30720 }, 'perf')).toBe('40.0 KiB of 30');
  });
});

describe('where rows and cells lead', () => {
  it('a capability to its MCP tool, a lab to its page, a folder to its live plate or else its source', () => {
    expect(rowHref(FIX.rows[0])).toBe('#/mcp?tool=fx_one_first');
    expect(rowHref(FIX.rows[2])).toBe(`#/lab/${LAB}`);
    expect(rowHref(FIX.rows[3])).toBe('https://github.com/korczis/algoglyph/tree/main/algorithms/fx-folder');
    const live = REAL.rows.find((r) => r.kind === 'algorithm' && CATALOGUE.entries.some((e) => e.id === r.id.slice(11) && e.status === 'live'));
    expect(live && rowHref(live)).toBe(`#/p/${live?.id.slice(11)}`);
    expect(evidenceHref('test/x.test.ts')).toBe('https://github.com/korczis/algoglyph/blob/main/test/x.test.ts');
  });
  it('every published row resolves: a tool of the registry, a lab of the catalogue', () => {
    const tools = new Set((JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities as { id: string }[]).map((c) => c.id.replaceAll('.', '_')));
    const labs = new Set(CATALOGUE.labs.map((l) => l.id));
    for (const r of REAL.rows) {
      const href = rowHref(r);
      if (r.kind === 'capability') expect(tools.has(decodeURIComponent(href.split('tool=')[1]))).toBe(true);
      if (r.kind === 'lab') expect(labs.has(decodeURIComponent(href.slice(6)))).toBe(true);
    }
  });
});

describe('the README figure and the links to the page', () => {
  const readme = readFileSync('README.md', 'utf8');
  it('README carries the derived region with the figure, linked to the page', () => {
    const region = readme.slice(readme.indexOf('<!-- algoglyph:derived:begin capability-coverage -->'), readme.indexOf('<!-- algoglyph:derived:end capability-coverage -->'));
    expect(region).toContain('(docs/capability-coverage.svg)](https://korczis.github.io/algoglyph/#/coverage)');
    for (const m of summary(REAL)) expect(region).toContain(`| \`${m.col}\` | ${m.state} | ${m.held} of ${m.applicable} |`);
    expect(existsSync('docs/capability-coverage.svg')).toBe(true);
  });
  it('the sidebar and the landing link the page', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<a href="#/coverage" data-nav-coverage');
    expect(html).toContain('<a href="#/coverage?kind=capability" data-coverage-link');
    expect(html).toContain('<div id="coverage-host" data-coverage-host></div>');
  });
});
