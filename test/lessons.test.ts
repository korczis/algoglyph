// The Academy's lessons are derived from the packages' contracts (scripts/lib/lessons.mjs,
// src/livebook/lessons.ts): every contract has its lesson, each link opens something that exists,
// and a contract that teaches nothing is refused by name.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { LESSONS_SCHEMA, lessonsJson, loadLessons } from '../scripts/lib/lessons.mjs';
import { lessons as plugin } from '../scripts/lib/vite-lessons.mjs';
import { parseIdeQuery } from '../src/ide/model';
import { book } from '../src/livebook/books';
import { booksOf, find, lessonHref, lessons } from '../src/livebook/lessons';

const tmp = mkdtempSync(join(tmpdir(), 'ag-lessons-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const contracted = readdirSync('algorithms').filter((id) => existsSync(`algorithms/${id}/contract.json`)).sort();

/** A repository of one package whose contract has this pedagogy. */
function repo(name: string, pedagogy: unknown): string {
  const root = join(tmp, name);
  mkdirSync(join(root, 'algorithms', 'x'), { recursive: true });
  mkdirSync(join(root, 'algorithms', 'no-contract'), { recursive: true });
  writeFileSync(join(root, 'algorithms', 'x', 'contract.json'), JSON.stringify({ declarations: pedagogy === undefined ? undefined : { pedagogy } }));
  return root;
}

describe('the lessons', () => {
  it('are one per compiled contract, whole, and none is missing', () => {
    const { lessons: list, errors, files } = loadLessons('.');
    expect(errors).toEqual([]);
    expect(list.map((l) => l.id)).toEqual(contracted);
    expect(files).toHaveLength(contracted.length);
    expect(lessons().map((l) => l.id).sort()).toEqual(contracted);
  });

  it('refuse a contract that teaches nothing, and name the package', () => {
    expect(loadLessons(repo('empty', undefined)).errors).toEqual([
      "algorithms/x/README.md: the contract's pedagogy states no objective",
      "algorithms/x/README.md: the contract's pedagogy has no exercise",
    ]);
    expect(loadLessons(repo('objective', { objectives: ['o'] })).errors).toEqual(["algorithms/x/README.md: the contract's pedagogy has no exercise"]);
    expect(loadLessons(join(tmp, 'nowhere'))).toEqual({ lessons: [], errors: [], files: [] });
  });

  it('carry a title and a wing of the catalogue, and links the editor reads back', () => {
    for (const l of lessons()) {
      expect(l.title, l.id).not.toBe(l.id);
      expect(l.wing, l.id).not.toBe('');
      expect(lessonHref(l.id)).toBe(`#/ide/${l.id}`);
      for (const x of l.exercises) expect(parseIdeQuery(lessonHref(l.id, x.id).split('?')[1]).ex, `${l.id}/${x.id}`).toBe(x.id);
    }
  });

  it('name the shipped livebooks that call the package, and those come first', () => {
    const b = book('pathfinding-laboratory')!;
    expect(booksOf('breadth-first-search')).toEqual([{ id: b.id, title: b.doc.title }]);
    expect(booksOf('breadth-first-search', [])).toEqual([]);
    const used = lessons([{ id: 'heapsort', objectives: [], misconceptions: [], exercises: [] }, { id: 'breadth-first-search', objectives: [], misconceptions: [], exercises: [] }]);
    expect(used.map((l) => l.id)).toEqual(['breadth-first-search', 'heapsort']);
    expect(lessons([{ id: 'not-a-plate', objectives: [], misconceptions: [], exercises: [] }])[0]).toMatchObject({ title: 'not-a-plate', wing: '' });
  });

  it('are found by every word of a query, in the title or the text', () => {
    const all = lessons();
    expect(find(all, '  ')).toHaveLength(all.length);
    expect(find(all, 'DIJKSTRA heap').map((l) => l.id)).toContain('dijkstra');
    expect(find(all, 'dijkstra no-such-word')).toEqual([]);
  });
});

describe('the build', () => {
  interface Hooks {
    configResolved(c: { root: string }): void;
    resolveId(id: string): string | null;
    load(this: { addWatchFile(f: string): void; error(m: string): never }, id: string): string | null;
    generateBundle(this: { emitFile(f: { fileName: string; source: string }): void }): void;
  }
  const at = (root: string) => { const p = plugin() as unknown as Hooks; p.configResolved({ root }); return p; };
  const watched: string[] = [];
  const ctx = { addWatchFile: (f: string) => { watched.push(f); }, error: (m: string): never => { throw new Error(m); } };

  it('serves the lessons as a module and as lessons.json', () => {
    const p = at('.');
    const id = p.resolveId('virtual:lessons')!;
    expect(p.resolveId('virtual:other')).toBeNull();
    expect(p.load.call(ctx, 'other')).toBeNull();
    const list = JSON.parse(p.load.call(ctx, id)!.replace(/^export default /, '').replace(/;$/, ''));
    expect(list).toHaveLength(contracted.length);
    expect(watched).toHaveLength(contracted.length);
    const files: { fileName: string; source: string }[] = [];
    p.generateBundle.call({ emitFile: (f) => { files.push(f); } });
    expect(files.map((f) => f.fileName)).toEqual(['lessons.json']);
    expect(JSON.parse(files[0].source)).toEqual({ schema: LESSONS_SCHEMA, lessons: list });
    expect(files[0].source).toBe(lessonsJson(list));
  });

  it('stops on a package that teaches nothing', () => {
    const root = join(tmp, 'broken');
    cpSync(repo('source', {}), root, { recursive: true });
    const p = at(root);
    expect(() => p.load.call(ctx, p.resolveId('virtual:lessons')!)).toThrow(/2 error\(s\)\n {2}algorithms\/x\/README.md/);
  });

  it('reads the contract as the gate compiled it', () => {
    const dijkstra = JSON.parse(readFileSync('algorithms/dijkstra/contract.json', 'utf8')).declarations.pedagogy;
    expect(loadLessons('.').lessons.find((l) => l.id === 'dijkstra')).toMatchObject({ objectives: dijkstra.objectives, misconceptions: dijkstra.misconceptions });
  });
});
