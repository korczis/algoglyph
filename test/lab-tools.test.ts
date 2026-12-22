// Which comparison labs are callable and why the others are not (scripts/lib/lab-tools.mjs,
// scripts/labs.mjs, ADR 0038): the runtime's data is derived and refused when an entry has no
// kernel, and a lab has a tool or a reason that is still true, never both and never neither.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DATA, judgeLabs, labsData, labTools, typescriptOnly } from '../scripts/lib/lab-tools.mjs';

const live = (id: string, lab: string) => ({ id, title: id, status: 'live', labs: [lab] });
const model = {
  labs: [{ id: 'sorting', title: 'Sorting lab' }, { id: 'shapes-lab', title: 'Hulls' }],
  // heapsort has a compiled kernel and a package, tim a compiled one, quickhull neither
  entries: [live('heapsort', 'sorting'), live('tim', 'sorting'), live('graham-scan', 'shapes-lab'), live('quickhull', 'shapes-lab'),
    { ...live('later', 'shapes-lab'), status: 'planned' }],
  sidecar: { tim: { kernel: 'timsort' } },
};
const heap = { heapsort: { kernel: 'd-ary-heapsort', options: { k: 2 } } };

describe('the labs\' derived data', () => {
  it('gives each live entry its kernel: the sidecar\'s, the configured one, or its package', () => {
    const { data, errors } = labsData('.', model, { labs: { sorting: { kernels: heap } } });
    expect(errors).toEqual([]);
    expect(data.labs[0].members).toEqual([
      { entry: 'heapsort', title: 'heapsort', kernel: 'd-ary-heapsort', options: { k: 2 } },
      { entry: 'tim', title: 'tim', kernel: 'timsort' }]);
  });

  it('refuses an unknown lab, an entry without a kernel, and a name the data contradicts', () => {
    const { errors } = labsData('.', model, { labs: {
      nowhere: {}, 'shapes-lab': { packages: true, differs: 'x' },
      sorting: { kernels: { quickhull: { kernel: 'heapsort' }, tim: { kernel: 'no-such-kernel' } } } } });
    expect(errors.join('\n')).toMatch(/nowhere is not a lab/);
    expect(errors.join('\n')).toMatch(/shapes-lab: quickhull has no algorithms\/quickhull\/algorithm\.rhai/);
    expect(errors.join('\n')).toMatch(/sorting names quickhull, which is not a live entry/);
    expect(errors.join('\n')).toMatch(/no compiled kernel stands for heapsort/);
    expect(errors.join('\n')).toMatch(/names a kernel for tim, which its sidecar already does/);
    expect(errors.join('\n')).toMatch(/tim names the kernel no-such-kernel/);
    const odd = labsData('.', model, { labs: { sorting: { kernels: { heapsort: { kernel: 'heapsort', options: { base: 4 } } } } } });
    expect(odd.errors).toEqual([expect.stringMatching(/heapsort sets base, which the kernel heapsort does not read/)]);
  });

  it('is current in this tree, and a stale file or a missing kernel fails the check', () => {
    const root = mkdtempSync(join(tmpdir(), 'labs-'));
    try {
      for (const f of readdirSync('.')) if (!['crates', 'config', '.git'].includes(f)) symlinkSync(resolve(f), join(root, f));
      cpSync('config', join(root, 'config'), { recursive: true });
      for (const f of [DATA, 'crates/algoglyph-kernels/src/sorting/kernels.json']) {
        mkdirSync(join(root, f, '..'), { recursive: true });
        cpSync(f, join(root, f));
      }
      const labs = (...args: string[]) => {
        const r = spawnSync('node', ['scripts/labs.mjs', ...args], { encoding: 'utf8', env: { ...process.env, LABS_ROOT: root } });
        return { status: r.status, text: r.stdout + r.stderr };
      };
      const sizes = JSON.parse(readFileSync(DATA, 'utf8')).labs.map((l: { id: string; members: unknown[] }) => `${l.id} (${l.members.length} entries)`);
      expect(labs('--check')).toEqual({ status: 0, text: `labs: ${sizes.join(', ')}
` });
      writeFileSync(join(root, DATA), '{}');
      expect(labs('--check')).toMatchObject({ status: 1, text: expect.stringContaining('is stale') });
      expect(labs().status).toBe(0);
      expect(readFileSync(join(root, DATA), 'utf8')).toBe(readFileSync(DATA, 'utf8'));
      const config = join(root, 'config/callable-labs.yaml');
      writeFileSync(config, readFileSync(config, 'utf8').replace(/^ +heapsort: .*\n/m, ''));
      expect(labs('--check')).toMatchObject({ status: 1, text: expect.stringContaining('no compiled kernel stands for heapsort') });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60000);
});

describe('a lab has a tool or a true reason', () => {
  const tool = (id: string, lab?: string) => ({ id, cell: { origin: { kind: 'rust', ...(lab ? { lab } : {}) } } });
  const only = (lab: string) => typescriptOnly('.', model, lab);
  const { tools } = labTools(model.labs, [tool('algoglyph.lab.sorting', 'sorting'), tool('algoglyph.other')]);
  const judge = (reasons: Record<string, string>, t = tools) => judgeLabs(model.labs, t, new Map(Object.entries(reasons)), only);
  const good = 'TypeScript only: quickhull. The scan has a package.';

  it('links a tool by the lab its origin names, and refuses a lab the catalogue does not hold', () => {
    expect(tools.get('sorting')).toEqual(['algoglyph.lab.sorting']);
    expect(labTools(model.labs, [tool('algoglyph.lab.x', 'x')]).errors).toEqual([expect.stringContaining('names the lab x')]);
  });

  it('measures the entries that run only in TypeScript', () => {
    expect([only('shapes-lab'), only('sorting')]).toEqual([['quickhull'], []]);
  });

  it('accepts the true reason and refuses each false state', () => {
    expect(judge({ 'shapes-lab': good })).toEqual([]);
    expect(judge({})).toEqual(['the lab shapes-lab has no MCP tool and no reason']);
    expect(judge({ 'shapes-lab': good, sorting: good })).toEqual([expect.stringContaining('stale reason for the lab sorting: it has a tool now')]);
    expect(judge({ 'shapes-lab': good, gone: good })).toEqual([expect.stringContaining('stale reason for the lab gone')]);
    expect(judge({ 'shapes-lab': 'later' })).toEqual([expect.stringContaining('is not "TypeScript only')]);
    expect(judge({ 'shapes-lab': 'TypeScript only: graham-scan, quickhull. Both.' })).toEqual([expect.stringContaining('it lists graham-scan, quickhull, and the entries with no package or compiled kernel are quickhull')]);
    expect(judge({ 'shapes-lab': good, sorting: good }, new Map())).toEqual([expect.stringContaining('are none')]);
  });
});
