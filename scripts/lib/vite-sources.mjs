// The sources of every plate (ADR 0019, docs/ARCHITECTURE.md "Code and docs"), built with the
// site: sources/manifest.json (src/ide/sources.ts buildManifest: which files make each plate and
// what each one is), sources/files/<path> (each repository file the manifest names, byte for
// byte), sources/wasm/<module>.<prefix>.wat (each wasm module's exports, read from its bytes),
// sources/names.json (the ADRs, rules and MCP tools a rendered document links) and the virtual module
// `virtual:code-docs` (each plate's MCP tools and docs, and each comparison lab's tool or the reason
// it has none, for the page's code-and-docs bar).
// Nothing is listed here: the catalogue, the import graphs, capabilities.json, the wasm modules
// and the tracked tree say it all. The dev server answers the same paths from the working tree.
// scripts/check-code-docs.mjs holds the built files to the repository.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildManifest, FILES_DIR, MANIFEST_FILE, plateFile, plateSources } from '../../src/ide/sources.ts';
import { NAMES_FILE_PATH } from '../../src/ide/model.ts';
import { wasmExports, watListing } from '../../src/ide/wasm-abi.ts';
import { parseReasons, toolName } from './algorithm-tools.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { labTools } from './lab-tools.mjs';

const ID = 'virtual:code-docs';
const RESOLVED = `\0${ID}`;
export const NAMES_FILE = NAMES_FILE_PATH;
const SKIP = new Set(['node_modules', 'dist', 'target', '.git', '.ai/local']);

/** The tracked files (git ls-files), else every file outside the build and dependency folders. */
export function trackedFiles(root) {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').split('\0').filter(Boolean);
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const d of readdirSync(join(root, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${d.name}` : d.name;
        if (SKIP.has(rel) || SKIP.has(d.name)) continue;
        if (d.isDirectory()) walk(rel); else out.push(rel);
      }
    };
    walk('');
    return out;
  }
}

/** The repository as src/ide/sources.ts reads it. */
export function repoTree(root, files = trackedFiles(root)) {
  const cache = new Map();
  return {
    read(path) {
      if (!cache.has(path)) {
        const abs = join(root, path);
        cache.set(path, existsSync(abs) && statSync(abs).isFile() ? readFileSync(abs, 'utf8') : null);
      }
      return cache.get(path);
    },
    list(dir) {
      const d = dir === '.' || dir === '' ? '' : `${dir.replace(/\/$/, '')}/`;
      return files.filter((f) => f.startsWith(d));
    },
  };
}

const front = (text) => /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
const field = (fm, key) => (new RegExp(`^${key}:\\s*"?(.*?)"?\\s*$`, 'm').exec(fm)?.[1] ?? '');

/** The ADRs and project rules, by what a document calls them, with the file that holds each. */
export function names(root, files = trackedFiles(root)) {
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const adrs = files.filter((f) => /^\.ai\/repo\/adrs\/\d{4}-.*\.md$/.test(f)).map((f) => {
    const fm = front(read(f));
    return { n: /(\d{4})-/.exec(f)[1], title: field(fm, 'title'), path: f };
  });
  const rules = files.filter((f) => /^\.ai\/repo\/rules\/project\/[^/]+\.v\d+\.md$/.test(f)).map((f) => {
    const fm = front(read(f));
    return { id: field(fm, 'id'), title: field(fm, 'title'), path: f };
  }).filter((r) => r.id);
  return { adrs, rules };
}

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/** The manifest and every file the build writes for it, from the tree and the wasm modules. */
export function sourcesBuild({ root, revision, wasm, tools }) {
  const { errors, model } = loadCatalogue(root);
  if (errors.length) throw new Error(`sources: the catalogue has ${errors.length} error(s)`);
  const files = trackedFiles(root);
  const tree = repoTree(root, files);
  const capabilities = JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8')).capabilities;
  const exports = Object.fromEntries(Object.entries(wasm).map(([name, bytes]) => [name, wasmExports(new Uint8Array(bytes))]));
  const built = buildManifest({
    revision, entries: model.entries, sidecar: model.sidecar ?? {}, capabilities, tools, wasm: exports, tree, sha256, listing: watListing,
  });
  return { ...built, tree, names: { ...names(root, files), tools: [...tools].sort() }, labs: labFacts(root, model, capabilities, tools) };
}

/** The emitted tool of each comparison lab one runs, and the written reason of each lab without one. */
function labFacts(root, model, capabilities, emitted) {
  const { tools } = labTools(model.labs, capabilities);
  const { reasons } = parseReasons(readFileSync(join(root, 'config/lab-mcp-reasons.txt'), 'utf8'));
  return {
    tools: Object.fromEntries([...tools].map(([lab, ids]) => [lab, ids.map(toolName).filter((t) => emitted.has(t))]).filter(([, t]) => t.length)),
    reasons: Object.fromEntries(reasons),
  };
}

/**
 * What the plate page's bar needs before any fetch (src/ide/links.ts CodeDocsFacts): the tools of
 * each plate a tool covers, the docs file of each plate whose docs are not its entry, and the Rhai
 * package of each plate one computes; and the tool or the reason of each comparison lab.
 */
export function codeDocsFacts({ manifest, labs }) {
  const plates = Object.values(manifest.plates);
  return {
    tools: Object.fromEntries(plates.filter((p) => p.tools.length).map((p) => [p.id, p.tools.map((t) => t.name)])),
    docs: Object.fromEntries(plates.filter((p) => p.docs !== `catalogue/entries/${p.id}.md`).map((p) => [p.id, p.docs])),
    // the plates whose package has the text a paper is made of (scripts/lib/papers.mjs, ADR 0041)
    papers: plates.filter((p) => p.files.includes(`algorithms/${p.id}/i18n/en.md`)).map((p) => p.id),
    // the plates a Rhai package computes: the page's "try it" shell (src/ide/try.ts, ADR 0024)
    rhai: Object.fromEntries(plates.filter((p) => p.rhai).map((p) => [p.id, p.rhai])),
    labs,
  };
}
export const codeDocsModule = (built) => `export default ${JSON.stringify(codeDocsFacts(built))};`;

const wasmFiles = (root) => Object.fromEntries(['algoglyph_kernels.wasm', 'algoglyph_lab.wasm']
  .filter((f) => existsSync(join(root, 'src/wasm', f)))
  .map((f) => [f, readFileSync(join(root, 'src/wasm', f))]));

/** The tool names the MCP routes will emit: the capability ids, as the server names them. */
const registryTools = (root) => new Set(JSON.parse(readFileSync(join(root, 'public/capabilities.json'), 'utf8'))
  .capabilities.map((c) => c.id.replaceAll('.', '_')));

/**
 * @param {{ revision: () => string }} opts  revision: the build's revision (revision.txt)
 */
export function sources({ revision }) {
  let root = process.cwd();
  let cached = null;
  const build = (tools) => {
    cached ??= sourcesBuild({ root, revision: revision(), wasm: wasmFiles(root), tools: tools ?? registryTools(root) });
    return cached;
  };
  return {
    name: 'algoglyph-sources',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      return codeDocsModule(build());
    },
    generateBundle(_options, bundle) {
      // the tool files the MCP routes plugin emitted in this same hook, before this one
      const emitted = new Set(Object.keys(bundle).flatMap((f) => (/^mcp\/tools\/(.+)\.json$/.exec(f)?.[1] ? [/^mcp\/tools\/(.+)\.json$/.exec(f)[1]] : [])));
      const b = build(emitted.size ? emitted : undefined);
      if (emitted.size) {
        for (const p of Object.values(b.manifest.plates)) {
          for (const t of p.tools) if (!emitted.has(t.name)) this.error(`sources: ${p.id} names the tool ${t.name}, which the build does not emit`);
        }
      }
      this.emitFile({ type: 'asset', fileName: MANIFEST_FILE, source: `${JSON.stringify(b.manifest)}\n` });
      this.emitFile({ type: 'asset', fileName: NAMES_FILE, source: `${JSON.stringify(b.names)}\n` });
      for (const id of Object.keys(b.manifest.plates)) {
        this.emitFile({ type: 'asset', fileName: plateFile(id), source: `${JSON.stringify(plateSources(b.manifest, id))}\n` });
      }
      for (const [fileName, source] of Object.entries(b.written)) this.emitFile({ type: 'asset', fileName, source });
      let n = 0;
      for (const f of Object.values(b.manifest.files)) {
        if (!f.url.startsWith(`${FILES_DIR}/`)) continue;
        this.emitFile({ type: 'asset', fileName: f.url, source: readFileSync(join(root, f.path)) });
        n++;
      }
      this.info?.(`sources: ${Object.keys(b.manifest.plates).length} plates, ${n} repository files`);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]).replace(/^\/+/, '');
        const at = path.indexOf('sources/');
        if (at < 0) return next();
        const rel = path.slice(at);
        const b = build();
        let body = null;
        if (rel === MANIFEST_FILE) body = JSON.stringify(b.manifest);
        else if (rel === NAMES_FILE) body = JSON.stringify(b.names);
        else if (b.written[rel]) body = b.written[rel];
        else if (/^sources\/plates\/[^/]+\.json$/.test(rel)) {
          const one = plateSources(b.manifest, rel.slice('sources/plates/'.length, -'.json'.length));
          if (one) body = JSON.stringify(one);
        }
        else if (rel.startsWith(`${FILES_DIR}/`)) {
          const repo = rel.slice(FILES_DIR.length + 1);
          if (b.manifest.files[repo]) body = readFileSync(join(root, repo));
        }
        if (body === null) return next();
        res.setHeader('content-type', rel.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8');
        res.end(body);
      });
    },
  };
}

