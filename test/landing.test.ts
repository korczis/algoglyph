// The landing (src/landing): the carousel's slides and clock, the demo's tool call and answer, and
// the proof's derived numbers. The demo is held to the WebAssembly runtime: the text the page
// shows is the text the MCP server prints for the same request. The page itself, in a real
// browser, is scripts/lib/audit-landing.mjs (node scripts/audit-ui.mjs --only landing).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { Autoplay, nodeStrip, share, showcase, SLIDE_MS, slideLabel, wrap, type SlideEntry } from '../src/landing/carousel';
import { DEMO_TOOL, demo, serde } from '../src/landing/demo';
import { built, CERTIFIED_RULE, proofCards, REPO } from '../src/landing/proof';
import { CERTIFIED, UNCERTIFIED } from '../scripts/lib/mcp-certificates.mjs';

const fixture = (path: string) => JSON.parse(readFileSync(`crates/algoglyph-kernels/fixtures/${path}`, 'utf8'));

const e = (id: string, wing: string, status: 'live' | 'planned' = 'live', capability: string | null = null): SlideEntry =>
  ({ id, title: id.toUpperCase(), summary: `${id} summary`, status, path: [wing, 'shelf'], capability });

describe('the carousel', () => {
  it('shows one live plate per wing, in the wings\' order, preferring one with a capability', () => {
    const wings = [{ key: 'a', title: 'A', live: 3, planned: 1 }, { key: 'b', title: 'B', live: 1, planned: 0 },
      { key: 'c', title: 'C', live: 0, planned: 1 }];
    const slides = showcase([e('b1', 'b'), e('a0', 'a', 'planned'), e('a1', 'a'), e('a2', 'a', 'live', 'x.y'),
      e('c1', 'c', 'planned')], wings, { a2: ['algoglyph_x_y'] });
    expect(slides).toEqual([
      { id: 'a2', title: 'A2', summary: 'a2 summary', wing: 'A', wingKey: 'a', live: 3, total: 4, capability: 'x.y', tools: ['algoglyph_x_y'] },
      { id: 'b1', title: 'B1', summary: 'b1 summary', wing: 'B', wingKey: 'b', live: 1, total: 1, capability: null, tools: [] },
    ]);
  });

  it('puts every live plate of a node on its strip, in catalogue order, with the node\'s fraction', () => {
    const wing = { key: 'a', title: 'A', live: 2, planned: 1 };
    const strip = nodeStrip([e('a1', 'a'), e('a0', 'a', 'planned'), e('a2', 'a', 'live', 'x.y')], wing);
    expect(strip.map((s) => [s.id, s.wingKey, s.live, s.total, s.tools])).toEqual([
      ['a1', 'a', 2, 3, []], ['a2', 'a', 2, 3, []]]);
    expect(nodeStrip([e('a0', 'a', 'planned')], wing)).toEqual([]);
  });

  it('derives the progress bar\'s share, never dividing by zero', () => {
    expect([share(1, 4), share(2, 3), share(0, 0), share(5, 5)]).toEqual([25, 67, 0, 100]);
  });

  it('wraps at both ends and names each slide', () => {
    expect([wrap(0, -1, 5), wrap(4, 1, 5), wrap(2, 7, 5), wrap(0, 0, 0)]).toEqual([4, 0, 4, 0]);
    expect(slideLabel(2, 8)).toBe('3 of 8');
  });

  it('plays unless the reader asked for reduced motion, and holds while pointed at', () => {
    vi.useFakeTimers();
    try {
      let ticks = 0;
      const a = new Autoplay(() => ticks++, false);
      a.resume();
      vi.advanceTimersByTime(SLIDE_MS * 2);
      expect(ticks).toBe(2);
      a.hold(true);
      expect(a.ticking).toBe(false);
      vi.advanceTimersByTime(SLIDE_MS * 3);
      expect(ticks).toBe(2);
      a.hold(false);
      vi.advanceTimersByTime(SLIDE_MS);
      expect(ticks).toBe(3);
      expect(a.toggle()).toBe(false);
      vi.advanceTimersByTime(SLIDE_MS * 3);
      expect(ticks).toBe(3);
      a.stop();

      const still = new Autoplay(() => ticks++, true);
      still.resume();
      expect(still.playing).toBe(false);
      expect(still.ticking).toBe(false);
      expect(still.toggle()).toBe(true);
      vi.advanceTimersByTime(SLIDE_MS);
      expect(ticks).toBe(4);
      still.stop();
      expect(still.ticking).toBe(false);
    } finally {
      vi.useRealTimers();
    }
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
