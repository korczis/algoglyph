// The MCP routes (ADR 0018, docs/ARCHITECTURE.md "MCP routes"), built with the site: the server
// card at .well-known/mcp.json (and mcp/server.json, the copy the service worker precaches),
// mcp/tools.json, mcp/tools/<name>.json and mcp/index.html. Every byte is derived here from the
// lab module the page itself emits (found among the bundle's assets, never copied): the files are
// the native server's own answers (src/mcp-routes/routes.ts), the examples are its capabilities'
// own (the lab's manifest), the revision is the build's. Production builds only.
// scripts/mcp-routes-check.mjs holds the built files to `algoglyph capabilities mcp`.
import { CapabilityHost, labText } from '../../src/core/capability-host.ts';
import { installLine } from '../../src/mcp/manifest.ts';
import { routeFiles } from '../../src/mcp-routes/routes.ts';
import { SITE } from '../../src/core/site.ts';
import { commandBlock } from './highlight.mjs';
import { czechWords } from './tool-words.mjs';

/** Each tool's examples, by tool name, from the lab module's own manifest. */
export function labExamples(exports) {
  const env = JSON.parse(labText(exports)(JSON.stringify({ op: 'manifest' })));
  if (!env.ok) throw new Error(`mcp-routes: the lab refused its manifest: ${env.error?.message}`);
  return Object.fromEntries(env.result.capabilities.map((c) => [c.id.replaceAll('.', '_'), c.examples ?? []]));
}

/** Every route file from the lab module's bytes and the build's facts, as { fileName: text }. */
export function mcpRouteFiles({ lab, labUrl, revision, site = SITE, css = '' }) {
  const exports = new WebAssembly.Instance(new WebAssembly.Module(lab), {}).exports;
  const server = new CapabilityHost(exports);
  return routeFiles(server, { revision, site, lab: labUrl, install: installLine(site), examples: labExamples(exports), css, code: commandBlock, words: czechWords() });
}

/**
 * @param {{ revision: () => string, site?: string }} opts
 *   revision: the build's revision (revision.txt); site: the URL the site is published at
 */
export function mcpRoutes({ revision, site = SITE }) {
  return {
    name: 'algoglyph-mcp-routes',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.values(bundle).filter((o) => o.type === 'asset');
      const labs = assets.filter((o) => /(^|\/)algoglyph_lab[^/]*\.wasm$/.test(o.fileName));
      if (labs.length !== 1) this.error(`mcp-routes: the build emits ${labs.length} lab modules; the routes need exactly one`);
      const css = assets.find((o) => /^assets\/index-[^/]*\.css$/.test(o.fileName))?.fileName ?? '';
      const files = mcpRouteFiles({ lab: Buffer.from(labs[0].source), labUrl: labs[0].fileName, revision: revision(), site, css });
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
      this.info?.(`mcp-routes: ${Object.keys(files).length} files for ${revision()}`);
    },
  };
}
