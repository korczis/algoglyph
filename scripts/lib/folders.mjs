// The algorithm folders on disk (ADR 0021): algorithms/<id>/ holds everything of one algorithm,
// its parts declared by catalogue/schema/algorithm.yaml. This module only reads the tree: which
// folders exist, which of their README files is a catalogue entry, which parts each one has. The
// catalogue loader (./catalogue.mjs) and the folder tooling (./algo.mjs) both read it, so the
// two cannot disagree about where an entry lives.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';

export const ALGORITHMS = 'algorithms';
export const SCHEMA_FILE = 'catalogue/schema/algorithm.yaml';
/** The first line of a package README written whole by `just algorithms readme` (before ADR 0021). */
export const DERIVED_README = '# Derived by `just algorithms readme`';
/** The markers of the region `just algorithms readme` writes inside an entry README. */
export const REGION_BEGIN = '<!-- algorithms readme: begin; derived from algorithm.rhai, edit the script -->';
export const REGION_END = '<!-- algorithms readme: end -->';

export function loadFolderSchema(root) {
  const doc = parseYaml(readFileSync(join(root, SCHEMA_FILE), 'utf8'));
  // the manifest's parts map has one boolean per declared part: derived here, never listed twice;
  // a part declared `manifest: when_present` may be left out
  doc.fields.parts.fields = Object.fromEntries(Object.keys(doc.parts)
    .map((p) => [p, { type: 'boolean', required: doc.parts[p].manifest !== 'when_present', doc: doc.parts[p].doc }]));
  return doc;
}

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();

/** Every folder under algorithms/, sorted: a directory that holds at least one file. */
export function folderIds(root) {
  const dir = join(root, ALGORITHMS);
  if (!isDir(dir)) return [];
  return readdirSync(dir).filter((f) => isDir(join(dir, f))).sort();
}

/** True when a README is a catalogue entry: front matter that is not the old derived README's. */
export function isEntryReadme(text) {
  return /^---\r?\n/.test(text) && !text.replace(/^---\r?\n/, '').startsWith(DERIVED_README);
}

/** The entry files the folders hold: [{ id, rel }] for each README that is an entry. */
export function folderEntries(root) {
  const out = [];
  for (const id of folderIds(root)) {
    const rel = `${ALGORITHMS}/${id}/README.md`;
    const file = join(root, rel);
    if (existsSync(file) && isEntryReadme(readFileSync(file, 'utf8'))) out.push({ id, rel });
  }
  return out;
}

/** An entry's body without the derived package region, which is not the entry's prose. */
export function withoutRegion(body) {
  const a = body.indexOf(REGION_BEGIN);
  if (a < 0) return body;
  const b = body.indexOf(REGION_END, a);
  return body.slice(0, a) + (b < 0 ? '' : body.slice(b + REGION_END.length));
}

/** Files of a directory, recursively, as paths relative to it, sorted. */
export function filesUnder(dir) {
  if (!isDir(dir)) return [];
  return readdirSync(dir, { recursive: true }).map(String)
    .filter((f) => statSync(join(dir, f)).isFile()).map((f) => f.split('\\').join('/')).sort();
}

/** Whether the folder has a part, as its declaration in the schema says it is recognised. */
export function hasPart(root, id, spec) {
  const at = join(root, ALGORITHMS, id, spec.path);
  if (spec.kind === 'file') return existsSync(at) && statSync(at).isFile();
  const files = filesUnder(at);
  if (spec.match) return spec.match.some((m) => files.includes(m));
  return files.some((f) => f.endsWith(spec.suffix ?? ''));
}

/** The parts of one folder: { <part>: boolean } in the schema's order. */
export function partsOf(root, id, schema) {
  return Object.fromEntries(Object.entries(schema.parts).map(([p, spec]) => [p, hasPart(root, id, spec)]));
}

/** The parts as a manifest names them: one declared `manifest: when_present` only when it is there. */
export function manifestParts(root, id, schema) {
  return Object.fromEntries(Object.entries(partsOf(root, id, schema))
    .filter(([p, has]) => has || schema.parts[p].manifest !== 'when_present'));
}

/** Folders whose plate is a custom plate: algorithms/<id>/plate/plate.ts. */
export function folderPlates(root) {
  return folderIds(root).filter((id) => existsSync(join(root, ALGORITHMS, id, 'plate', 'plate.ts')));
}
