// The install channel (docs/ARCHITECTURE.md, "Install channel"), built with the site: the MCP host
// bundled into one file, its manifest and install.sh, emitted into the build output so the tested
// build is the deployed one. Every value is derived here: the lab module is the one the page
// itself emits (found among the bundle's assets, never copied), the tools and the self-test's
// expected answers come from running the built host's code over that module, and the revision is
// the build's. Production builds only.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'vite';
import { CapabilityHost, labText } from '../../src/core/capability-host.ts';
import { SITE } from '../../src/core/site.ts';
import {
  HOST_FILE, INSTALL_SCRIPT, LAB_FILE, MANIFEST_FILE, MANIFEST_SCHEMA, MCP_DIR, NODE_MAJOR,
  SELF_TEST_CAPABILITY, SERVER_NAME, selfTestLines,
} from '../../src/mcp/manifest.ts';

export const HOST_ENTRY = 'src/mcp/cli.ts';
export const INSTALL_TEMPLATE = 'src/mcp/install.sh';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The host as one ES module for Node: its code and the files it imports, no dependency left. */
export async function bundleHost({ root, revision }) {
  const out = await build({
    configFile: false,
    root,
    mode: 'production',
    logLevel: 'warn',
    publicDir: false,
    define: { __ALGOGLYPH_REVISION__: JSON.stringify(revision) },
    build: {
      write: false,
      ssr: resolve(root, HOST_ENTRY),
      target: `node${NODE_MAJOR}`,
      minify: false,
      reportCompressedSize: false,
      rollupOptions: { output: { format: 'es', entryFileNames: HOST_FILE } },
    },
  });
  const outputs = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
  const chunks = outputs.filter((o) => o.type === 'chunk');
  if (chunks.length !== 1) throw new Error(`install: the host bundles into ${chunks.length} chunks; it must be one file`);
  return Buffer.from(chunks[0].code);
}

/** Everything the channel publishes, as { fileName: bytes }, from the host, the lab and the template. */
export function channelFiles({ revision, site, host, lab, labUrl, template, reference }) {
  const server = new CapabilityHost(new WebAssembly.Instance(new WebAssembly.Module(lab), {}).exports);
  const tools = server.tools().map((t) => t.name);
  const self_test = selfTestLines(reference).map(({ what, line }) => {
    const reply = server.reply(line);
    return { what, line, reply: reply === null ? null : { sha256: sha256(Buffer.from(reply)), bytes: Buffer.byteLength(reply) } };
  });
  const manifest = {
    schema: MANIFEST_SCHEMA,
    revision,
    server: SERVER_NAME,
    node: { min_major: NODE_MAJOR },
    files: [
      { name: HOST_FILE, url: `${MCP_DIR}/${HOST_FILE}`, sha256: sha256(host), size: host.length },
      { name: LAB_FILE, url: labUrl, sha256: sha256(lab), size: lab.length },
    ],
    tools,
    self_test,
  };
  const values = {
    SITE: site,
    REVISION: revision,
    SERVER: SERVER_NAME,
    HOST_FILE,
    NODE_MAJOR: String(NODE_MAJOR),
    MANIFEST_PATH: `${MCP_DIR}/${MANIFEST_FILE}`,
    SCHEMA: MANIFEST_SCHEMA,
  };
  const script = template.replace(/@([A-Z_]+)@/g, (m, k) => {
    if (!(k in values)) throw new Error(`install: ${INSTALL_TEMPLATE} names @${k}@, which the build does not derive`);
    return values[k];
  });
  return {
    [INSTALL_SCRIPT]: Buffer.from(script),
    [`${MCP_DIR}/${HOST_FILE}`]: host,
    [`${MCP_DIR}/${MANIFEST_FILE}`]: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`),
  };
}

/**
 * @param {{ revision: () => string, site?: string }} opts
 *   revision: the build's revision (revision.txt); site: the URL the site is published at
 */
export function installChannel({ revision, site = SITE }) {
  let root = process.cwd();
  return {
    name: 'algoglyph-install',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    async generateBundle(_options, bundle) {
      // the lab module the page emits for its livebooks: the channel serves that very file
      const labs = Object.values(bundle).filter((o) => o.type === 'asset' && /(^|\/)algoglyph_lab[^/]*\.wasm$/.test(o.fileName));
      if (labs.length !== 1) this.error(`install: the build emits ${labs.length} lab modules; the channel needs exactly one`);
      const lab = Buffer.from(labs[0].source);
      const rev = revision();
      const host = await bundleHost({ root, revision: rev });
      const template = readFileSync(resolve(root, INSTALL_TEMPLATE), 'utf8');
      const files = channelFiles({ revision: rev, site, host, lab, labUrl: labs[0].fileName, template, reference: labReference(lab) });
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source });
      this.info?.(`install: ${INSTALL_SCRIPT}, ${MCP_DIR}/${HOST_FILE} and ${MCP_DIR}/${MANIFEST_FILE} for ${rev}`);
    },
  };
}

/** The first example of the self-test's capability in the lab's own manifest (its reference request). */
export function labReference(lab) {
  const ask = labText(new WebAssembly.Instance(new WebAssembly.Module(lab), {}).exports);
  const env = JSON.parse(ask(JSON.stringify({ op: 'manifest' })));
  const c = env.ok ? env.result.capabilities.find((d) => d.id === SELF_TEST_CAPABILITY) : null;
  if (!c) throw new Error(`install: the lab registers no ${SELF_TEST_CAPABILITY}`);
  return c.examples[0].input;
}
