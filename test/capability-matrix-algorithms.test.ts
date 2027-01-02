// The `mcp-tool` column of the capability coverage matrix (rule project.capability-coverage,
// scripts/capability-matrix.mjs, scripts/lib/algorithm-tools.mjs): every algorithm folder has a
// served MCP tool, linked by data the registry owns (a Rhai origin.path, a Rust catalogue), or a
// written reason; a missing reason, a stale reason and a ceiling one below today are refused.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readOwed } from '../scripts/lib/algo-complete.mjs';
import { folderTools, judgeFolders, judgeTools, labReasons, overCeilings, OWES_PACKAGE, parseReasons, withOwed } from '../scripts/lib/algorithm-tools.mjs';

const rhai = (id: string, path: string) => ({ id, cell: { origin: { kind: 'rhai', path } } });
const rust = (id: string, catalogue: string[] = []) => ({ id, catalogue, cell: { origin: { kind: 'rust' } } });

describe('algorithm folders: which served tool belongs to which folder', () => {
  const folders = ['euclid-gcd', 'one-euro-filter', 'kepler-orbits'];
  const caps = [
    rhai('algoglyph.euclid-gcd', 'algorithms/euclid-gcd/algorithm.rhai'),
    rust('algoglyph.filter.one-euro', ['one-euro-filter']),
    // named like a folder, linked to none: a similarity of names is never a link
    rust('algoglyph.kepler-orbits'),
    rust('algoglyph.maze.generate', ['maze-runner']),
  ];

  it('takes the reason of a folder with no tool from the completeness list, never of another', () => {
    const { tools } = folderTools(folders, caps);
    const owed = { 'kepler-orbits': ['rhai'], 'euclid-gcd': ['rhai'], 'one-euro-filter': ['lean'] };
    expect([...withOwed(new Map(), folders, tools, owed)]).toEqual([['kepler-orbits', OWES_PACKAGE]]);
    expect([...withOwed(new Map([['kepler-orbits', 'written']]), folders, tools, owed)]).toEqual([['kepler-orbits', 'written']]);
    // a folder the list does not name for its package stays without a reason, and is refused
    expect(judgeFolders(folders, tools, withOwed(new Map(), folders, tools, { 'kepler-orbits': ['lean'] })).missing).toEqual(['kepler-orbits']);
  });

  it('links a Rhai package by its origin.path and a Rust kernel by its catalogue, never by name', () => {
    const { tools, errors } = folderTools(folders, caps, new Map([['one-euro-filter', 'algoglyph.filter.one-euro']]));
    expect(errors).toEqual([]);
    expect(tools.get('euclid-gcd')).toEqual([{ id: 'algoglyph.euclid-gcd', via: 'origin.path', evidence: 'algorithms/euclid-gcd/algorithm.rhai' }]);
    expect(tools.get('one-euro-filter')).toEqual([{ id: 'algoglyph.filter.one-euro', via: 'catalogue', evidence: 'algorithms/one-euro-filter/README.md' }]);
    expect(tools.get('kepler-orbits')).toEqual([]);
  });

  it('refuses a Rhai origin outside a folder, a missing folder, and a README the registry contradicts', () => {
    const bad = [rhai('algoglyph.x', 'packages/x.rhai'), rhai('algoglyph.y', 'algorithms/gone/algorithm.rhai'), ...caps];
    const declared = new Map([['kepler-orbits', 'algoglyph.filter.one-euro'], ['euclid-gcd', 'algoglyph.unknown'], ['not-a-folder', 'algoglyph.x']]);
    const { errors } = folderTools(folders, bad, declared);
    expect(errors).toHaveLength(4);
    expect(errors[0]).toContain('is not algorithms/<folder>/algorithm.rhai');
    expect(errors[1]).toContain('algorithms/gone/ does not exist');
    expect(errors.find((e) => e.includes('kepler-orbits'))).toContain('does not name kepler-orbits');
    expect(errors.find((e) => e.includes('euclid-gcd/README'))).toContain('which the registry does not serve');
  });

  it('gives a tool the entries the registry names, and refuses one that only has the name of an entry', () => {
    const entries = new Set(['dijkstra', 'euclid-gcd', 'one-euro-filter', 'maze-runner']);
    const all = [...caps.filter((c) => c.id !== 'algoglyph.kepler-orbits'), rust('algoglyph.graph.dijkstra', ['dijkstra'])];
    expect(judgeTools(all, entries, new Map())).toEqual([]);
    // the last segment of its id is an entry; its catalogue is empty, so it names none
    const similar = [...all, rust('algoglyph.x.dijkstra')];
    expect(judgeTools(similar, entries, new Map())).toEqual(['algoglyph.x.dijkstra names no catalogue entry and has no reason']);
    expect(judgeTools(similar, entries, new Map([['algoglyph.x.dijkstra', 'a fixture']]))).toEqual([]);
    expect(judgeTools(all, entries, new Map([['algoglyph.graph.dijkstra', 'late'], ['algoglyph.gone', 'late']]))).toEqual([
      'stale reason for algoglyph.graph.dijkstra: it names dijkstra now', 'stale reason for algoglyph.gone: it is not served']);
    expect(judgeTools([rust('algoglyph.y', ['nobody'])], entries, new Map())).toEqual(['algoglyph.y names the entry nobody, which the catalogue does not have']);
    expect([...parseReasons('algoglyph.graph.import-csv: a parser\n').reasons]).toEqual([['algoglyph.graph.import-csv', 'a parser']]);
  });

  it('derives the reason of a tool that runs a lab, with the entries that owe a tool of their own, and lets nobody write it', () => {
    const lab = { id: 'algoglyph.lab.sorting', catalogue: [], cell: { origin: { kind: 'rust', lab: 'sorting' } } };
    const all = [...caps.filter((c) => c.id !== 'algoglyph.kepler-orbits'), lab], entries = new Set(['euclid-gcd', 'one-euro-filter', 'maze-runner', 'timsort']);
    const derived = labReasons(all, (id) => (id === 'sorting' ? ['euclid-gcd', 'timsort', 'pdqsort'] : []));
    expect([...derived]).toEqual([['algoglyph.lab.sorting',
      'runs every live entry of the lab sorting beside the others (cell.origin.lab); with a tool of its own: 1 of 3, owed: 2']]);
    expect(judgeTools(all, entries, new Map(), derived)).toEqual([]);
    expect(judgeTools(all, entries, new Map([['algoglyph.lab.sorting', 'each entry has its own tool']]), derived))
      .toEqual(['stale reason for algoglyph.lab.sorting: it runs a lab, and its reason is derived']);
    // the file of the repository states none of them
    expect([...parseReasons(readFileSync('config/tool-entry-reasons.txt', 'utf8')).reasons.keys()].filter((id) => id.startsWith('algoglyph.lab.'))).toEqual([]);
  });

  it('reads the reasons file and refuses a malformed or a repeated line', () => {
    const { reasons, errors } = parseReasons('# comment\n\nkepler-orbits: no kernel: plate only\nbad line\nkepler-orbits: twice\n');
    expect([...reasons]).toEqual([['kepler-orbits', 'no kernel: plate only']]);
    expect(errors).toEqual(['line 4: not "<folder>: <reason>": bad line', 'line 5: kepler-orbits has a second reason']);
  });

  it('refuses a folder with neither a tool nor a reason, and a stale reason', () => {
    const { tools } = folderTools(folders, caps);
    const ok = judgeFolders(folders, tools, new Map([['kepler-orbits', 'plate only']]));
    expect(ok).toEqual({ covered: ['euclid-gcd', 'one-euro-filter'], uncovered: [{ folder: 'kepler-orbits', reason: 'plate only' }], missing: [], stale: [] });
    // an extra folder without a reason
    expect(judgeFolders([...folders, 'planted'], tools, new Map([['kepler-orbits', 'p']])).missing).toEqual(['planted']);
    // a reason for a folder that has a tool now, and for one that no longer exists
    const stale = judgeFolders(folders, tools, new Map([['kepler-orbits', 'p'], ['euclid-gcd', 'p'], ['gone', 'p']])).stale;
    expect(stale).toEqual([
      { folder: 'euclid-gcd', why: 'it has a tool now (algoglyph.euclid-gcd)' },
      { folder: 'gone', why: 'algorithms/gone/ does not exist' },
    ]);
  });
});

describe('algorithm folders: the repository', () => {
  const coverage = JSON.parse(readFileSync('public/capability-coverage.json', 'utf8'));
  const cfg = readFileSync('config/capability-coverage.yaml', 'utf8');
  const ceiling = Number(/mcp-tool: \{ max: (\d+)/.exec(cfg)?.[1]);

  it('has one row per folder, and the gaps of mcp-tool are the folders the reasons file lists', () => {
    const folders = readdirSync('algorithms', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `algorithms/${e.name}`).sort();
    const rows = coverage.rows.filter((r: { kind: string }) => r.kind === 'algorithm');
    expect(rows.map((r: { id: string }) => r.id)).toEqual(folders);
    const gaps = rows.filter((r: { cells: Record<string, { ok: boolean | null }> }) => r.cells['mcp-tool'].ok === false).map((r: { id: string }) => r.id.slice('algorithms/'.length));
    const { reasons, errors } = parseReasons(readFileSync('config/algorithm-mcp-reasons.txt', 'utf8'));
    expect(errors).toEqual([]);
    // a gap has its written reason, or the completeness list says the folder owes its package
    const { owed } = readOwed('.')!;
    expect(gaps.filter((g: string) => !reasons.has(g) && !owed[g]?.includes('rhai'))).toEqual([]);
    expect([...reasons.keys()].filter((f) => !gaps.includes(f))).toEqual([]);
    expect(coverage.gaps['mcp-tool']).toBe(gaps.length);
    // a folder with a Rust kernel and a Rhai package holds both tools: the kernel by its catalogue, the package by its path
    const oneEuro = rows.find((r: { id: string }) => r.id === 'algorithms/one-euro-filter');
    expect(oneEuro.cells['mcp-tool']).toMatchObject({ ok: true, note: 'algoglyph.filter.one-euro, algoglyph.one-euro-filter' });
  });

  it('judges an algorithm row only by mcp-tool, and a capability or lab row never by it', () => {
    for (const r of coverage.rows as { kind: string; cells: Record<string, { ok: boolean | null; na?: number }> }[]) {
      for (const [col, c] of Object.entries(r.cells)) {
        const judged = r.kind === 'algorithm' ? col === 'mcp-tool' : col !== 'mcp-tool';
        expect(c.ok === null, `${r.kind} ${col}`).toBe(!judged);
        if (!judged) expect(coverage.not_applicable[c.na!].reason.length).toBeGreaterThan(20);
      }
    }
  });

  it('refuses a ceiling one below today, and passes today', () => {
    const gaps = { 'mcp-tool': Array.from({ length: coverage.gaps['mcp-tool'] }, (_, i) => String(i)) };
    expect(ceiling).toBe(coverage.gaps['mcp-tool']);
    expect(overCeilings(['mcp-tool'], gaps, { 'mcp-tool': { max: ceiling - 1 } })).toEqual(['mcp-tool']);
    expect(overCeilings(['mcp-tool'], gaps, { 'mcp-tool': { max: ceiling } })).toEqual([]);
  });

  it('ends by itself, so a slow pipe gets the whole list', () => {
    // process.exit() drops what the pipe has not taken; a loaded runner lost the reasons after the letter i
    const code = readFileSync('scripts/capability-matrix.mjs', 'utf8').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/process\.exit\(/);
  });

  it('passes --check, prints every reason, and its negative control refuses each planted defect', () => {
    const check = spawnSync('node', ['scripts/capability-matrix.mjs', '--check'], { encoding: 'utf8' });
    expect(check.status, check.stderr).toBe(0);
    // every reason in the file is printed, read from the file rather than named here
    const { reasons } = parseReasons(readFileSync('config/algorithm-mcp-reasons.txt', 'utf8'));
    expect(reasons.size).toBeGreaterThan(0);
    for (const [folder, reason] of reasons) expect(check.stdout).toContain(`coverage: mcp-tool  ${folder}: ${reason}`);
    expect(check.stdout).toContain('coverage: not applicable to algorithm rows');
    const control = spawnSync('node', ['scripts/capability-matrix.mjs', '--negative-control'], { encoding: 'utf8' });
    expect(control.status, control.stderr).toBe(0);
    for (const line of ['a new gap in mcp-tool refused', 'a folder with no tool and no reason refused', 'a reason for a folder that has a tool refused',
      'a reason for a folder that does not exist refused', 'a README naming a capability that does not name its folder refused']) {
      expect(control.stdout).toContain(`negative control: ${line}`);
    }
  }, 300_000);
});
