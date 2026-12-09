// The delivery chain (ADR 0021, rule project.delivery-chain): Rust → WebAssembly → derived Pages
// (MCP) → GitHub Pages. The facts are read from the repository (scripts/lib/chain-facts.mjs), the
// stages and the check are pure (src/landing/chain.ts), and every public explanation (the README's
// derived region, docs/ARCHITECTURE.md, the home page) shows all four stages in order and links
// Chrome's WebMCP documentation. The home page in a real browser is scripts/lib/audit-landing.mjs.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chainFacts } from '../scripts/lib/chain-facts.mjs';
import { builtChain, chainMermaid, chainStages, checkChain, WEBMCP_DOCS, type ChainFacts } from '../src/landing/chain';

const ROUTES = { manifest: 'capabilities.json', card: '.well-known/mcp.json', tools: 'mcp/tools.json',
  toolsDir: 'mcp/tools', endpoint: 'mcp' };
const FACTS: ChainFacts = { crates: ['a-cli', 'a-kernels'], rust: 3, rhai: 2, wasm: ['a_kernels.wasm'],
  deploy: ['.github/workflows/pages.yml'], guards: [{ path: '.github/actions/fwd', name: 'Only a newer commit deploys' }] };
const COMPLETE = `Rust, then WebAssembly, then Derived Pages (MCP), then GitHub Pages: ${WEBMCP_DOCS}`;

describe('the facts, read from the repository', () => {
  const f = chainFacts(process.cwd());
  const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));

  it('names every crate, counts every capability as Rust or Rhai, and keeps the modules a crate builds', () => {
    const dirs = readdirSync('crates').filter((d) => existsSync(join('crates', d, 'Cargo.toml')));
    expect(f.crates).toHaveLength(dirs.length);
    expect(f.rust + f.rhai).toBe(manifest.capabilities.length);
    expect(f.wasm).toContain('algoglyph_lab.wasm');
    for (const m of f.wasm) expect(readFileSync('scripts/wasm.sh', 'utf8')).toContain(`src/wasm/${m}`);
    expect(f.deploy.length).toBeGreaterThan(0);
    for (const w of f.deploy) expect(readFileSync(w, 'utf8')).toMatch(/uses:\s*actions\/deploy-pages@/);
    // every deploy here is gated, and each gate is a local action whose own name the chain shows
    expect(f.guards.length).toBeGreaterThan(0);
    for (const g of f.guards) expect(readFileSync(join(g.path, 'action.yml'), 'utf8')).toContain(`name: ${g.name}`);
  });

  it('is what the build carries to the home page', () => {
    expect(builtChain()).toEqual(f);
  });

  it('drops a module no crate builds, a workflow that does not deploy, and derives a missing lib name', () => {
    const root = mkdtempSync(join(tmpdir(), 'chain-'));
    try {
      const put = (path: string, text: string) => {
        mkdirSync(join(root, path, '..'), { recursive: true });
        writeFileSync(join(root, path), text);
      };
      put('crates/x-kernels/Cargo.toml', '[package]\nname = "x-kernels"\n\n[lib]\nname = "xk"\n');
      put('crates/x-lab/Cargo.toml', '[package]\nname = "x-lab"\nversion = "0.1.0"\n');
      mkdirSync(join(root, 'crates/not-a-crate'));
      put('scripts/wasm.sh', 'OUT=src/wasm/xk.wasm\nLAB_OUT=src/wasm/x_lab.wasm\nOTHER=src/wasm/stray.wasm\n');
      put('public/capabilities.json', JSON.stringify({ capabilities: [
        { cell: { origin: { kind: 'rust' } } }, { cell: { origin: { kind: 'rhai' } } }, { cell: {} }] }));
      put('.github/workflows/pages.yml', 'jobs:\n  d:\n    steps:\n      - name: Guard\n        id: fwd\n'
        + '        uses: ./.github/actions/fwd\n      - name: Deploy\n        if: steps.fwd.outputs.forward == \'true\'\n'
        + '        uses: actions/deploy-pages@v5\n');
      put('.github/actions/fwd/action.yml', 'name: Only a newer commit deploys\nruns:\n  using: composite\n');
      put('.github/workflows/plain.yml', 'jobs:\n  d:\n    steps:\n      - uses: actions/deploy-pages@v5\n');
      put('.github/workflows/ci.yml', 'jobs:\n  t:\n    steps:\n      - run: npm test\n');
      put('.github/workflows/notes.txt', 'uses: actions/deploy-pages@v5');
      expect(chainFacts(root)).toEqual({ crates: ['x-kernels', 'x-lab'], rust: 1, rhai: 1,
        wasm: ['xk.wasm', 'x_lab.wasm'], deploy: ['.github/workflows/pages.yml', '.github/workflows/plain.yml'],
        guards: [{ path: '.github/actions/fwd', name: 'Only a newer commit deploys' }] });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('the four stages', () => {
  const stages = chainStages(FACTS, ROUTES, 'https://site/', 'https://repo');

  it('come in one order, each with its derived value and a link', () => {
    expect(stages.map((s) => [s.step, s.key, s.title, s.value])).toEqual([
      [1, 'rust', 'Rust', '2 crates'], [2, 'wasm', 'WebAssembly', '1 module'],
      [3, 'pages', 'Derived Pages (MCP)', '5 tools'], [4, 'github', 'GitHub Pages', '1 workflow']]);
    expect(stages[0].detail).toContain(`${FACTS.rust} kernels in Rust and ${FACTS.rhai} Rhai packages`);
    expect(stages[0].detail).toContain('(a-cli and a-kernels)');
    expect(stages[1].detail.startsWith('a_kernels.wasm, compiled')).toBe(true);
    expect(stages[2].detail).toContain('capabilities.json, .well-known/mcp.json, mcp/tools.json and mcp/tools/');
    expect(stages[2].href).toBe('https://site/.well-known/mcp.json');
    expect(stages[3].detail).toBe('pages.yml deploy to GitHub Pages, gated by only a newer commit deploys '
      + '(.github/actions/fwd); production serves revision.txt and is verified in a real browser after every deploy');
    const ungated = chainStages({ ...FACTS, guards: [] }, ROUTES, '', '');
    expect(ungated[3].detail.startsWith('pages.yml deploy to GitHub Pages; production')).toBe(true);
    expect(stages[3].href).toBe('https://repo/deployments/github-pages');
  });

  it('lists three or more names with commas and "and"', () => {
    const three = chainStages({ ...FACTS, crates: ['p', 'q', 'r'] }, ROUTES, '', '');
    expect(three[0].detail).toContain('(p, q and r)');
  });

  it('draw as a Mermaid flowchart, each stage linked to the next, the Pages to WebMCP', () => {
    const m = chainMermaid(stages);
    expect(m.startsWith('```mermaid\nflowchart LR\n')).toBe(true);
    expect(m).toContain('rust["1. Rust<br/>2 crates"]');
    expect(m).toContain('  rust --> wasm\n  wasm --> pages\n  pages --> github');
    expect(m).toContain('pages -.-> webmcp');
  });
});

describe('the check', () => {
  it('accepts an explanation with every stage in order and the WebMCP link', () => {
    expect(checkChain(COMPLETE)).toEqual([]);
  });

  it('refuses a missing stage, a stage out of order and a missing link (negative controls)', () => {
    expect(checkChain(COMPLETE.replace('WebAssembly', 'wasm'))).toEqual(['no stage "WebAssembly" after "Rust"']);
    expect(checkChain(`GitHub Pages first. ${COMPLETE.replace('GitHub Pages', 'Pages')}`))
      .toEqual(['no stage "GitHub Pages" after "Derived Pages (MCP)"']);
    expect(checkChain(COMPLETE.replace('Rust', 'C'))).toEqual(['no stage "Rust"']);
    expect(checkChain(COMPLETE.replace(WEBMCP_DOCS, ''))).toEqual([`no link to ${WEBMCP_DOCS}`]);
    expect(checkChain('', ['A'])).toEqual(['no stage "A"', `no link to ${WEBMCP_DOCS}`]);
  });
});

describe('every public explanation shows the chain', () => {
  const region = (text: string, name: string) => {
    const begin = `<!-- algoglyph:derived:begin ${name} -->`;
    return text.slice(text.indexOf(begin), text.indexOf(`<!-- algoglyph:derived:end ${name} -->`));
  };

  it('the README, in its derived region, with the stages this repository gives', () => {
    const chain = region(readFileSync('README.md', 'utf8'), 'chain');
    expect(checkChain(chain)).toEqual([]);
    for (const s of chainStages(chainFacts(process.cwd()), ROUTES, '', '')) expect(chain).toContain(`**: ${s.value}.`);
  });

  it('the architecture, in its delivery-chain section', () => {
    const doc = readFileSync('docs/ARCHITECTURE.md', 'utf8');
    const at = doc.indexOf('## Delivery chain');
    expect(at).toBeGreaterThan(0);
    expect(checkChain(doc.slice(at, doc.indexOf('\n## ', at + 1)))).toEqual([]);
  });

  it('the home page, rendered from the stages', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('data-landing-chain');
    expect(html).toContain('x-for="s in chain"');
    expect(html).toContain(':href="webmcpDocs"');
  });
});
