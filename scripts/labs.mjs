#!/usr/bin/env node
// What the runtime's comparison labs run (ADR 0038): crates/algoglyph-runtime/data/labs.json,
// derived from the catalogue (each lab's live entries), the sorting sidecar (the compiled kernel an
// entry's plate plays) and config/callable-labs.yaml (the kernel of an entry whose plate is
// TypeScript). Run it before building the runtime when a lab gains or loses an entry.
//
//   node scripts/labs.mjs            write it
//   node scripts/labs.mjs --check    fail when it is stale, or when a callable lab has a live entry
//                                    that no compiled or Rhai kernel stands for
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { loadCatalogue } from './lib/catalogue.mjs';
import { CONFIG, DATA, labsData } from './lib/lab-tools.mjs';

const ROOT = resolve(process.env.LABS_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const { errors: broken, model } = loadCatalogue(ROOT);
const { data, errors } = labsData(ROOT, model, parseYaml(readFileSync(join(ROOT, CONFIG), 'utf8')));
const file = join(ROOT, DATA);
const text = `${JSON.stringify(data, null, 1)}\n`;
const findings = [...(broken.length ? [`the catalogue has ${broken.length} error(s)`] : []), ...errors];
if (process.argv.includes('--check')) {
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) findings.push(`${DATA} is stale; run node scripts/labs.mjs`);
} else if (!findings.length) writeFileSync(file, text);
for (const f of findings) console.error(`labs: ${f}`);
if (!findings.length) console.log(`labs: ${data.labs.map((l) => `${l.id} (${l.members.length} entries)`).join(', ')}`);
process.exit(findings.length ? 1 : 0);
