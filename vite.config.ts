/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';
import { chainFacts } from './scripts/lib/chain-facts.mjs';
import { catalogue } from './scripts/lib/vite-catalogue.mjs';
import { contracts } from './scripts/lib/vite-contracts.mjs';
import { diagramChunks } from './scripts/lib/vite-diagrams.mjs';
import { formulasPlugin } from './scripts/lib/formulas.mjs';
import { installChannel } from './scripts/lib/vite-install.mjs';
import { mcpRoutes } from './scripts/lib/vite-mcp-routes.mjs';
import { lessons } from './scripts/lib/vite-lessons.mjs';
import { localesPlugin } from './scripts/lib/vite-locales.mjs';
import { offline } from './scripts/lib/vite-offline.mjs';
import { pacing } from './scripts/lib/vite-pacing.mjs';
import { papersPlugin } from './scripts/lib/vite-papers.mjs';
import { sitePagesPlugin } from './scripts/lib/vite-site-pages.mjs';
import { siteFilesPlugin } from './scripts/lib/vite-site-files.mjs';
import { sources } from './scripts/lib/vite-sources.mjs';
import { sourceMaps } from './scripts/lib/vite-sourcemaps.mjs';
import { webmcp } from './scripts/lib/vite-webmcp.mjs';
import { CERTIFIED, UNCERTIFIED } from './scripts/lib/mcp-certificates.mjs';
import { loadLabs, published, PUBLISHED } from './scripts/lib/certified-labs-data.mjs';
import { testWorkers } from './scripts/lib/test-workers.mjs';

/** The commit a build is made from: CI's GITHUB_SHA, else HEAD. */
function gitRevision(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
}

// The test files the suite runs (every *.test.ts under test/ and under algorithms/*/tests/, ADR
// 0021), counted by the build for the home page's proof (src/landing/proof.ts), so no count is
// typed (rule project.derived-facts).
function testFiles(): number {
  const count = (dir: string, keep: (f: string) => boolean) => {
    try {
      return readdirSync(resolve(process.cwd(), dir), { recursive: true }).map(String)
        .filter((f) => f.endsWith('.test.ts') && keep(f.split('\\').join('/'))).length;
    } catch {
      return 0;
    }
  };
  return count('test', () => true) + count('algorithms', (f) => /^[^/]+\/tests\//.test(f));
}

/** A build plugin that writes `file` beside the built site, wherever this build puts it (--outDir). */
function writes(name: string, file: string, text: () => string): Plugin {
  let out = '';
  return {
    name,
    apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    closeBundle() {
      mkdirSync(out, { recursive: true });
      writeFileSync(resolve(out, file), `${text()}\n`);
    },
  };
}

// The deployed site proves which commit it was built from: pages.yml polls revision.txt.
const revision = () => writes('algoglyph-revision', 'revision.txt', gitRevision);

// the certified labs' data at a stable public path (docs/ARCHITECTURE.md "Certified labs", ADR 0027)
const certifiedFile = () => writes('algoglyph-certified', PUBLISHED, () => JSON.stringify(published(process.cwd(), gitRevision())));

export default defineConfig({
  base: process.env.ALGOGLYPH_BASE ?? './',
  // the offline service worker (src/sw.ts), cache named by the same revision; WebMCP's
  // origin-trial token from config/webmcp.yaml (ADR 0016); the install channel (install.sh, the
  // MCP host and its manifest) from the same build (ADR 0017); the MCP routes (the server card,
  // tools.json, one file per tool, mcp/index.html) from the same lab module (ADR 0018), emitted
  // before the worker's precache list is derived, so the worker answers them offline as well;
  // the sources of every plate (the manifest, the files, the wasm listings) after the MCP routes,
  // whose tool files a plate's sources name (ADR 0019); the papers and the blog (ADR 0041); robots.txt, sitemap.xml, llms.txt and
  // 404.html from the written output, before the worker's list (scripts/lib/site-files.mjs)
  plugins: [
    tailwindcss(), catalogue(), contracts(), lessons(), formulasPlugin(), pacing(), webmcp(), revision(), certifiedFile(),
    installChannel({ revision: gitRevision }), mcpRoutes({ revision: gitRevision }),
    sources({ revision: gitRevision }), papersPlugin(), localesPlugin(), sitePagesPlugin(), siteFilesPlugin({ later: ['revision.txt', PUBLISHED] }),
    offline({ revision: gitRevision }), sourceMaps(),
  ],
  // the same commit inside the bundle: a workflow link's reference names the build that made it
  // (src/flow/build.ts); the number of test files for the home page's proof (src/landing/proof.ts)
  define: {
    __ALGOGLYPH_REVISION__: JSON.stringify(gitRevision()),
    __ALGOGLYPH_TEST_FILES__: JSON.stringify(testFiles()),
    // the capability manifest this build serves, by digest (src/livebook/manifest.ts)
    __ALGOGLYPH_MANIFEST__: JSON.stringify(`sha256:${createHash('sha256').update(readFileSync('public/capabilities.json')).digest('hex')}`),
    // the delivery chain's facts for the home page (src/landing/chain.ts, ADR 0025)
    __ALGOGLYPH_CHAIN__: JSON.stringify(chainFacts(process.cwd())),
    // the certified MCP tools and the named candidates (ADR 0026), for the home page's proof
    // the certified labs resolved against this commit (config/certified-labs.yaml, ADR 0027); the
    // evidence they show is docs/evidence/certified-labs.json, loaded with the labs
    __ALGOGLYPH_LABS__: JSON.stringify({ labs: loadLabs().labs, evidence: null }),
    __ALGOGLYPH_CERTIFIED__: JSON.stringify({ certified: Object.keys(CERTIFIED).length,
      candidates: Object.values(UNCERTIFIED).filter((u) => u.status === 'candidate').length }),
  },
  build: {
    target: 'es2022',
    // maps for the line-coverage gate, written outside dist by sourceMaps() (scripts/coverage.mjs)
    sourcemap: 'hidden',
    chunkSizeWarningLimit: 1600,
    // Mermaid's chunks under assets/diagrams/, read on demand and kept out of the precache
    rolldownOptions: { output: { chunkFileNames: diagramChunks(process.cwd()) } },
  },
  // the workflow's Web Worker (src/workflow/worker.ts) loads the wasm with a top-level await
  worker: { format: 'es' },
  test: {
    // the folders' benchmarks run only when asked (`just algo bench <id>` sets ALGO_BENCH)
    include: process.env.ALGO_BENCH ? ['algorithms/*/benches/**/*.bench.ts'] : ['test/**/*.test.ts', 'algorithms/*/tests/**/*.test.ts'],
    globalSetup: ['test/setup/wasm.ts'],
    environment: 'node',
    // Correctness tests are judged on their result, not on wall-clock time: speed is the budget
    // gate's job (test/budget/, CPU time, calibrated). The default 5 s timeout failed a
    // boids invariant test that takes under 2 s here on the shared runner while the other
    // files ran beside it (Pages run 43128794427).
    testTimeout: 120_000,
    // capped on a shared self-hosted runner (ci.yml sets VITEST_MAX_WORKERS when a runner is named)
    maxWorkers: testWorkers(),
  },
});
