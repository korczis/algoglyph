// Source inventories (ADR 0028): catalogue/sources/<source-id>.yaml lists, chapter by chapter and
// section by section, the algorithms a cited work contains and the one catalogue entry each is.
// Nothing about the work is typed anywhere else: the citation an entry shows ("Ch. 11, §11.4.2
// EM for GMMs") is derived from the rows, the Sources page (#/sources) and its coverage counts
// are derived from them, and a row whose entry does not exist is refused here. Chapter and
// section numbers and names only; no text of the work (ADR 0004 §8).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

export const INVENTORY_DIR = 'catalogue/sources';

/** The ref an entry carries for one inventory row, the one definition (the page reads the same). */
export const citationRef = (chapter, row) => (row.section ? `Ch. ${chapter}, §${row.section} ${row.name}` : `Ch. ${chapter}, ${row.name}`);

/**
 * Read every inventory, check it against the declared sources and the known entries, and give
 * each entry the citation its rows imply. Returns the inventories for the model.
 * `entries` are mutated (their `sources` grow); `errors` collects every refusal.
 */
export function loadInventories(root, entries, sources, errors) {
  const dir = join(root, INVENTORY_DIR);
  if (!existsSync(dir)) return [];
  const byId = new Map(entries.map((e) => [e.id, e]));
  const out = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.yaml')).sort()) {
    const rel = `${INVENTORY_DIR}/${f}`;
    let doc;
    try { doc = parseYaml(readFileSync(join(dir, f), 'utf8')) ?? {}; } catch (e) {
      errors.push(`${rel}: ${String(e.message).split('\n')[0]}`);
      continue;
    }
    const id = f.replace(/\.yaml$/, '');
    if (doc.source !== id) errors.push(`${rel}: source is ${doc.source ?? '(missing)'}, the file name says ${id}`);
    if (!sources.has(id)) { errors.push(`${rel}: ${id} is not declared in sources.yaml`); continue; }
    const chapters = [];
    const seenChapter = new Set();
    const seenRow = new Set();
    for (const c of doc.chapters ?? []) {
      if (!Number.isInteger(c.n) || c.n < 1) errors.push(`${rel}: chapter n ${c.n} must be a positive integer`);
      else if (seenChapter.has(c.n)) errors.push(`${rel}: duplicate chapter ${c.n}`);
      seenChapter.add(c.n);
      if (typeof c.title !== 'string' || !c.title.trim()) errors.push(`${rel}: chapter ${c.n} has no title`);
      const rows = [];
      for (const r of c.algorithms ?? []) {
        const section = r.section === undefined ? '' : r.section;
        const at = `${rel}: chapter ${c.n} ${section ? `§${section}` : `row ${r.name}`}`;
        // a row may cite the chapter only: a section number nobody has checked is never invented
        if (section !== '' && (typeof section !== 'string' || !/^\d+(\.\d+)*$/.test(section) || !section.startsWith(`${c.n}.`))) {
          errors.push(`${at}: section must be a dotted number inside chapter ${c.n}`);
        }
        if (typeof r.name !== 'string' || r.name.trim().length < 3) errors.push(`${at}: name is missing`);
        const e = byId.get(r.entry);
        if (!e) { errors.push(`${at}: maps to ${r.entry}, which is not an entry of the catalogue`); continue; }
        const key = `${section}\u0000${r.name}\u0000${r.entry}`;
        if (seenRow.has(key)) { errors.push(`${at}: ${r.entry} is mapped twice at the same place`); continue; }
        seenRow.add(key);
        rows.push({ section, name: r.name, entry: r.entry });
        const ref = citationRef(c.n, { section, name: r.name });
        if (!e.sources.some((s) => s.id === id && s.ref === ref)) {
          e.sources.push({ id, ref, purpose: 'algorithm-reference' });
        }
      }
      chapters.push({ n: c.n, title: c.title, algorithms: rows });
    }
    out.push({ source: id, chapters });
  }
  return out;
}
