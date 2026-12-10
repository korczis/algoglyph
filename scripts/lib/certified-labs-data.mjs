// The certified labs' data as Node reads it (ADR 0027): the spec, the served capabilities, the
// live plates and algorithm folders, and the committed evidence. The build (vite.config.ts), the
// evidence script, the README figure, the browser gate and the tests share this one reader.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { resolveLabs, toolOf } from './certified-labs.mjs';
import { CERTIFIED, UNCERTIFIED } from './mcp-certificates.mjs';

export const SPEC = 'config/certified-labs.yaml';
export const EVIDENCE = 'docs/evidence/certified-labs.json';

/** Ids of the live catalogue entries (front matter `status: live`): catalogue/entries/<id>.md and algorithms/<id>/README.md (ADR 0021). */
export function liveIds(root) {
  const live = (file) => existsSync(file) && /^status:\s*live\s*$/m.test(readFileSync(file, 'utf8').split(/^---\s*$/m)[1] ?? '');
  const flat = join(root, 'catalogue/entries'), dirs = join(root, 'algorithms');
  return new Set([
    ...(existsSync(flat) ? readdirSync(flat).filter((f) => f.endsWith('.md') && live(join(flat, f))).map((f) => f.slice(0, -3)) : []),
    ...(existsSync(dirs) ? readdirSync(dirs).filter((d) => live(join(dirs, d, 'README.md'))) : []),
  ]);
}

/** The labs resolved against this checkout, and the evidence committed beside them (null if none). */
export function loadLabs(root = process.cwd()) {
  const spec = parse(readFileSync(join(root, SPEC), 'utf8'));
  const capabilities = JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8')).capabilities;
  const algorithms = new Set(existsSync(join(root, 'algorithms')) ? readdirSync(join(root, 'algorithms')) : []);
  const live = liveIds(root);
  const labs = resolveLabs(spec, capabilities, { live, algorithms });
  const evidencePath = join(root, EVIDENCE);
  const evidence = existsSync(evidencePath) ? JSON.parse(readFileSync(evidencePath, 'utf8')) : null;
  return { spec, capabilities, labs, evidence, live, algorithms };
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

/** The path the build publishes the labs' data at, under the site's base (a stable, public API). */
export const PUBLISHED = 'certified.json';

/**
 * What the build publishes (dist/certified.json): the committed evidence, the labs, and the decision
 * for every served tool (certified with its lab, a candidate with its named certificate, or why
 * none exists), derived from the same data the page and the gate read.
 */
export function published(root = process.cwd(), revision = null) {
  const { labs, evidence, capabilities } = loadLabs(root);
  const tools = capabilities.map((c) => {
    const tool = toolOf(c.id), lab = labs.find((l) => l.tool === tool);
    if (CERTIFIED[tool]) return { tool, status: 'certified', lab: lab?.id ?? null, plate: lab?.plate ?? null };
    return { tool, ...UNCERTIFIED[tool] };
  });
  return { schema: 'algoglyph.certified/v1', revision, rule: 'project.mcp-answers-certified', adr: ['adr-0026', 'adr-0027'],
    labs: labs.map((l) => ({ id: l.id, tool: l.tool, kind: l.kind, title: l.title, claim: l.claim, plate: l.plate, capability: l.capability })),
    tools, evidence };
}
