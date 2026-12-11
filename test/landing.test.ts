// The landing (src/landing): the wing gallery's cards, the demo's tool call and answer, and
// the proof's derived numbers. The demo is held to the WebAssembly runtime: the text the page
// shows is the text the MCP server prints for the same request. The page itself, in a real
// browser, is scripts/lib/audit-landing.mjs (node scripts/audit-ui.mjs --only landing).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { heroCards, moveCard, share, wingCards, wingHref, type WingEntry } from '../src/landing/wings';
import { columnsOf } from '../src/ui/wing-gallery';
import { DEMO_TOOL, demo, serde } from '../src/landing/demo';
import { built, CERTIFIED_RULE, proofCards, REPO } from '../src/landing/proof';
import { CERTIFIED, UNCERTIFIED } from '../scripts/lib/mcp-certificates.mjs';

const fixture = (path: string) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${path}`, 'utf8'));

const e = (id: string, wing: string, status: 'live' | 'planned' = 'live', capability: string | null = null): WingEntry =>
  ({ id, title: id.toUpperCase(), summary: `${id} summary`, status, path: [wing, 'shelf'], capability });

describe('the wing gallery', () => {
  const wings = [{ key: 'a', title: 'A', summary: 'a wing', live: 3, planned: 1 },
    { key: 'b', title: 'B', summary: 'b wing', live: 1, planned: 0 },
    { key: 'c', title: 'C', summary: 'c wing', live: 0, planned: 1 }];

  it('has a card for every wing, in the wings\' order, featuring a plate with a capability first', () => {
    const cards = wingCards([e('b1', 'b'), e('a0', 'a', 'planned'), e('a1', 'a'), e('a2', 'a', 'live', 'x.y'),
      e('c1', 'c', 'planned')], wings, { a2: ['algoglyph_x_y'] });
    expect(cards.map((c) => c.key)).toEqual(['a', 'b', 'c']);
    expect(cards[0]).toEqual({ key: 'a', title: 'A', summary: 'a wing', live: 3, planned: 1, total: 4, percent: 75,
      featured: { id: 'a2', title: 'A2', capability: 'x.y', tools: ['algoglyph_x_y'] } });
    expect(cards[1].featured).toEqual({ id: 'b1', title: 'B1', capability: null, tools: [] });
  });

  it('keeps a wing with nothing live, without a plate', () => {
    const c = wingCards([e('c1', 'c', 'planned')], wings)[2];
    expect([c.featured, c.percent, c.total]).toEqual([null, 0, 1]);
  });

  it('offers the hero the fullest wings that have a plate, most live first, the wings\' order breaking a tie', () => {
    const card = (key: string, live: number, plate = true) => ({ key, title: key, summary: '', live, planned: 0, total: live,
      percent: 100, featured: plate ? { id: `${key}1`, title: key, capability: null, tools: [] } : null });
    const cards = [card('a', 2), card('b', 9, false), card('c', 5), card('d', 5), card('e', 7), card('f', 1)];
    expect(heroCards(cards).map((c) => c.key)).toEqual(['e', 'c', 'd', 'a']);
    expect(heroCards(cards, 2).map((c) => c.key)).toEqual(['e', 'c']);
    expect(heroCards([card('x', 3, false)])).toEqual([]);
  });

  it('derives the progress bar\'s share, never dividing by zero', () => {
    expect([share(1, 4), share(2, 3), share(0, 0), share(5, 5)]).toEqual([25, 67, 0, 100]);
  });

  it('moves between cards by arrows, a row at a time, stopping at the ends', () => {
    // a grid three columns wide, its last row short
    expect([moveCard(0, 'ArrowRight', 3, 7), moveCard(0, 'ArrowLeft', 3, 7), moveCard(1, 'ArrowDown', 3, 7),
      moveCard(5, 'ArrowDown', 3, 7), moveCard(4, 'ArrowUp', 3, 7), moveCard(1, 'ArrowUp', 3, 7),
      moveCard(3, 'Home', 3, 7), moveCard(3, 'End', 3, 7), moveCard(3, 'x', 3, 7)]).toEqual([1, 0, 4, 6, 1, 0, 0, 6, 3]);
  });

  it('counts the grid\'s columns from the cards that share the first row', () => {
    expect([columnsOf([10, 10, 10, 300, 300]), columnsOf([5, 400, 800]), columnsOf([])]).toEqual([3, 1, 1]);
  });

  it('addresses a wing\'s full view in the URL, and none as the home page', () => {
    expect([wingHref('math'), wingHref('a b'), wingHref('')]).toEqual(['#/?wing=math', '#/?wing=a%20b', '#/']);
  });
});

describe('the demo', () => {
  it('shows the text the MCP server answers the reference request with, byte for byte', async () => {
    const host = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
    const d = demo();
    expect(d.tool).toBe('algoglyph_pathfinding_compare');
    expect(DEMO_TOOL).toBe(d.tool);
    const request = fixture('pathfinding/reference.json');
    expect(JSON.parse(d.args)).toEqual(request);
    expect(d.text).toBe(host.call(d.tool, request).text);
    expect(d.text).toBe(serde(fixture('pathfinding/reference.summary.json').result));
  });

  it('reads every number it states from the fixture', () => {
    const d = demo();
    const r = fixture('pathfinding/reference.summary.json').result;
    const g = fixture('pathfinding/reference.json').grid;
    expect(d.prompt).toContain(`${g.width} × ${g.height}`);
    expect(d.rows).toEqual([
      { name: 'Dijkstra', cost: r.dijkstra.cost, processed: r.dijkstra.processed, pushed: r.dijkstra.pushed, dash: false },
      { name: 'A*', cost: r.astar.cost, processed: r.astar.processed, pushed: r.astar.pushed, dash: true },
    ]);
    expect(d.readout).toBe(`Both found the goal, at the same cost of ${r.astar.cost}; A* processed `
      + `${r.findings.processed_difference} fewer cells than Dijkstra.`);
    expect(d.routes.dijkstra.startsWith(`M${r.dijkstra.path[0][0] + 0.5} ${r.dijkstra.path[0][1] + 0.5}`)).toBe(true);
    expect(d.routes.astar.split('L')).toHaveLength(r.astar.path.length);
    expect(d.routes.walls.split('M').filter(Boolean)).toHaveLength(g.walls.length);
  });

  it('says so when the searches disagree', () => {
    const req = fixture('pathfinding/reference.json');
    const env = fixture('pathfinding/reference.summary.json');
    const result = { ...env.result, findings: { both_found: false, same_cost: false, fewer_processed: 'dijkstra',
      processed_difference: 3 } };
    expect(demo(req, { result }).readout).toBe('Not both found the goal; Dijkstra processed 3 fewer cells than A*.');
  });

  it('prints values as serde_json does: compact, keys in byte order', () => {
    expect(serde({ b: 1, a: [true, null, 'x'], B: { d: 2, c: 1 } })).toBe('{"B":{"c":1,"d":2},"a":[true,null,"x"],"b":1}');
  });
});

describe('the proof', () => {
  it('derives every card and leads each to what it counts', () => {
    const rev = 'a'.repeat(40);
    // made-up inputs: the cards carry whatever the catalogue and the build give them
    const [capabilities, live, labs, tests] = [3, 5, 7, 11];
    const cards = proofCards({ capabilities, live, labs, tests, revision: rev, toolsHref: './capabilities.json', certified: { certified: 2, candidates: 13 } });
    expect(cards.map((c) => [c.key, c.value, c.href])).toEqual([
      ['tools', String(capabilities), './capabilities.json'],
      ['certified', '2', CERTIFIED_RULE],
      ['live', String(live), '#/collection?status=live'],
      ['labs', String(labs), '#/collection?status=all'],
      ['tests', String(tests), `${REPO}/tree/main/test`],
      ['revision', 'aaaaaaa', `${REPO}/commit/${rev}`],
    ]);
    expect(proofCards({ capabilities, live, labs, tests: null, revision: null, toolsHref: 'x' })
      .map((c) => c.key)).toEqual(['tools', 'live', 'labs']);
  });

  it('carries the build\'s test count and commit', () => {
    const b = built();
    expect(b.tests).toBeGreaterThan(0);
    expect(b.revision === null || /^[0-9a-f]{40}$/.test(b.revision)).toBe(true);
    // the certified card counts what scripts/lib/mcp-certificates.mjs holds (ADR 0026)
    expect(b.certified).toEqual({ certified: Object.keys(CERTIFIED).length,
      candidates: Object.values(UNCERTIFIED).filter((u) => u.status === 'candidate').length });
    // made-up catalogue inputs: only the certified card's text is under test here
    const [capabilities, live, labs] = [3, 5, 7];
    expect(proofCards({ capabilities, live, labs, tests: null, revision: null, toolsHref: 'x', certified: b.certified })[1].detail)
      .toBe(`every answer checked by a proof certificate on every commit; ${b.certified!.candidates} more tools have one named`);
  });
});

describe('the wing route', () => {
  it('opens a wing\'s full view from the home page address, and ignores a key that is no wing', async () => {
    const { parseRoute } = await import('../src/core/route');
    const { roots } = await import('../src/core/catalogue');
    const key = roots()[0].key;
    expect(parseRoute(`#/?wing=${key}`)).toMatchObject({ view: 'browse', wing: key });
    expect(parseRoute(`#/?status=live&wing=${key}`)).toMatchObject({ status: 'live', wing: key });
    expect(parseRoute('#/?wing=no-such-wing').wing).toBeUndefined();
    expect(parseRoute('#/').wing).toBeUndefined();
  });
});
