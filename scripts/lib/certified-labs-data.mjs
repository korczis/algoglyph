// The certified labs' data as Node reads it (ADR 0027): the spec, the served capabilities, the
// live plates and algorithm folders, and the committed evidence. The build (vite.config.ts), the
// evidence script, the README figure, the browser gate and the tests share this one reader.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { resolveLabs } from './certified-labs.mjs';

export const SPEC = 'config/certified-labs.yaml';
export const EVIDENCE = 'docs/evidence/certified-labs.json';

/** Ids of the live catalogue entries (front matter `status: live`). */
export function liveIds(root) {
  const dir = join(root, 'catalogue/entries');
  return new Set(readdirSync(dir).filter((f) => f.endsWith('.md'))
    .filter((f) => /^status:\s*live\s*$/m.test(readFileSync(join(dir, f), 'utf8').split(/^---\s*$/m)[1] ?? ''))
    .map((f) => f.slice(0, -3)));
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
