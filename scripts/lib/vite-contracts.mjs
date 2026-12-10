// The compiled contracts in the build (ADR 0031): every algorithms/<id>/contract.json is emitted
// unchanged as contracts/<id>.json beside an index, so a reader, a script or an agent can fetch the
// contract the gate checked and the IDE shows, content-addressed by its own `digest`. Nothing is
// listed here: the files are found by path. Production builds only; dev serves the IDE's own copy.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const CONTRACTS_DIR = 'contracts';
export const INDEX_SCHEMA = 'algoglyph.contracts/v1';

/** `{ fileName: text }` for every compiled contract under `root`, plus the index. */
export function contractFiles(root) {
  const dir = join(root, 'algorithms');
  const out = {};
  const index = [];
  for (const id of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const file = join(dir, id, 'contract.json');
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    const c = JSON.parse(text);
    out[`${CONTRACTS_DIR}/${id}.json`] = text;
    index.push({ id, version: c.version, digest: c.digest, epistemics: c.epistemics.relation_to_rhai, file: `${CONTRACTS_DIR}/${id}.json` });
  }
  out[`${CONTRACTS_DIR}/index.json`] = `${JSON.stringify({ schema: INDEX_SCHEMA, contracts: index }, null, 2)}\n`;
  return out;
}

export function contracts() {
  let root = process.cwd();
  return {
    name: 'algoglyph-contracts',
    apply: 'build',
    configResolved(c) { root = c.root; },
    generateBundle() {
      for (const [fileName, source] of Object.entries(contractFiles(root))) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}
