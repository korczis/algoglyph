// The certified labs (ADR 0027, rule project.certified-labs-on-landing): the spec against the
// served tools, the evidence pipeline (a fresh run equals the committed file; each way the file
// can be stale or lie is refused), the model a lab page runs (state in the link, an evaluation, the
// lie, every certificate view) and every link a lab, a plate and a comparison lab give each other.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { CATALOGUE, entry, lab as findLab } from '../src/core/catalogue';
import { proofCards } from '../src/landing/proof';
import { labHref, labsOfComparison, labsOfPlate, PARAMS } from '../src/landing/labs/links';
import { certView, evaluate, evidenceChart, parseState, stateQuery, type Call } from '../src/landing/labs/model';
import { boundPoints, buildEvidence, checkEvidence, checkSpec, forge, presetRequest, reasonOf, resolveLabs, RESTS_ON, SEEDS, traceDijkstra, traceState } from '../scripts/lib/certified-labs.mjs';
import { loadLabs, published, sha256 } from '../scripts/lib/certified-labs-data.mjs';
import { CERTIFIED } from '../scripts/lib/mcp-certificates.mjs';

const host = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const call: Call = async (tool, args) => host.call(tool, args);
const { spec, capabilities, labs, evidence, live } = loadLabs();

describe('the spec', () => {
  it('resolves against the served tools, and every lab is a certified tool with a live plate', () => {
    expect(labs.map((l) => l.id)).toEqual(['dijkstra', 'topo', 'euclid', 'dijkstra-package']);
    for (const l of labs) {
      expect(CERTIFIED[l.tool], l.id).toBeDefined();
      expect(live.has(l.plate), l.id).toBe(true);
      expect(l.presets[0].refused).toBeNull();
    }
    expect(checkSpec(spec, capabilities, live)).toEqual([]);
  });

  it('refuses each way a spec can be wrong', () => {
    const clone = () => structuredClone(spec);
    const problem = (edit: (s: any) => void, live2: Set<string> | null = live) => { const s = clone(); edit(s); return checkSpec(s, capabilities, live2); };
    expect(problem((s) => { s.labs[0].tool = 'algoglyph_heapsort'; })).toContain('lab dijkstra: algoglyph_heapsort is not in CERTIFIED');
    expect(problem((s) => { s.labs[0].tool = 'nope'; }).join()).toContain('is not served');
    expect(problem((s) => { s.labs[0].kind = 'pie'; })).toContain('lab dijkstra: unknown kind pie');
    expect(problem((s) => { s.labs[1].id = 'dijkstra'; })).toContain('lab dijkstra: the id is used twice');
    expect(problem((s) => { s.labs[0].id = 'Dijkstra!'; }).join()).toContain('the id is not one lowercase word');
    expect(problem((s) => { s.labs[0].chart.x = 'bananas'; })).toContain('lab dijkstra: the chart\'s x and y must be measures');
    expect(problem((s) => { s.labs[2].chart.bounds = ['pi']; })).toContain('lab euclid: unknown bound pi');
    expect(problem((s) => { s.labs[0].presets[0].example = 'nope'; }).join()).toContain('has no example nope');
    expect(problem((s) => { delete s.labs[0].presets[1].example; }).join()).toContain('give exactly one of example, request or seed');
    expect(problem((s) => { s.labs[0].presets[0].seed = 3; }).join()).toContain('give exactly one');
    expect(problem((s) => { s.labs[0].presets[4].seed = -1; }).join()).toContain('the seed is not a positive integer');
    expect(problem((s) => { s.labs[0].presets[0].refused = 'x'; })).toContain('lab dijkstra: the default preset must be answered, not refused');
    expect(problem((s) => { s.labs[0].presets = []; })).toContain('lab dijkstra: no presets');
    expect(problem((s) => { s.labs[0].claim = ' '; })).toContain('lab dijkstra: no claim');
    expect(problem(() => {}, new Set(['euclid-gcd']))).toContain('lab dijkstra: no live plate dijkstra for algoglyph.graph.dijkstra');
    // the link is what the registry names, never the last segment of the id
    const unlinked = capabilities.map((c: any) => (c.id === 'algoglyph.graph.dijkstra' ? { ...c, catalogue: [] } : c));
    expect(checkSpec(spec, unlinked, live)).toEqual(['lab dijkstra: algoglyph.graph.dijkstra names no catalogue entry']);
    expect(checkSpec({ labs: [] }, capabilities)).toEqual(['the spec has no labs']);
    expect(() => resolveLabs({ labs: [] }, capabilities)).toThrow(/no labs/);
  });
});

describe('the evidence', () => {
  it('is what a fresh run gives, with the native text of every call (the lab module)', async () => {
    const fresh = await buildEvidence(labs, call, sha256);
    expect(fresh.seeds).toBe(SEEDS);
    expect(checkEvidence(evidence, fresh, labs)).toEqual([]);
    for (const t of Object.values(fresh.tools)) {
      expect([t.certified, t.predicted]).toEqual([t.answered, t.answered]);
      expect(t.mutants.refused).toBe(t.mutants.tried);
      expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  }, 600_000);

  it('is refused when stale, when a tool is missing or extra, and when a certificate or a lie fails', async () => {
    const small = await buildEvidence(labs, call, sha256, 20);
    const copy = () => structuredClone(small);
    expect(checkEvidence(null, small)[0]).toMatch(/missing/);
    expect(checkEvidence(small, small, labs)).toEqual([]);
    const stale = copy(); stale.tools.euclid.sha256 = '0'.repeat(64);
    expect(checkEvidence(stale, small, labs)).toEqual(['euclid: the committed evidence is stale (run node scripts/lab-evidence.mjs and commit the file)']);
    const missing = copy(); delete (missing.tools as any).topo;
    expect(checkEvidence(missing, small, labs)).toContain('topo: no evidence committed');
    const extra = copy(); (extra.tools as any).ghost = small.tools.topo;
    expect(checkEvidence(extra, small, labs)).toContain('ghost: evidence for a lab that is not in the spec');
    const broken = copy(); broken.tools.topo.certified -= 1;
    expect(checkEvidence(broken, broken, labs)).toContain('topo: 1 of 20 answers failed their certificate');
    const lie = copy(); lie.tools.topo.mutants.refused -= 1;
    expect(checkEvidence(lie, lie, labs)).toContain(`topo: 1 lies passed the checker`);
    const drift = copy(); drift.tools.dijkstra.predicted -= 1;
    expect(checkEvidence(drift, drift, labs)).toContain('dijkstra: 1 answers differ from the documented strategy');
    const preset = copy(); preset.tools.euclid.presets.zero = { certified: true } as never;
    expect(checkEvidence(preset, preset, labs).join()).toContain('euclid/zero: the kernel answered, the spec expects a refusal (out_of_range)');
    const wrong = copy(); wrong.tools.euclid.presets.reference = { certified: false } as never;
    expect(checkEvidence(wrong, wrong, labs).join()).toContain('euclid/reference: the preset\'s answer failed its certificate');
  }, 120_000);

  it('records the kernel\'s refusal reasons for the presets the spec says it refuses', () => {
    expect(evidence!.tools.dijkstra.presets.negative).toEqual({ refused: 'missing_precondition' });
    expect(evidence!.tools.euclid.presets.zero).toEqual({ refused: 'out_of_range' });
    expect(reasonOf('{"reason":"x"}')).toBe('x');
    expect(reasonOf('plain text')).toBe('plain text');
  });

  it('records no time (a load-dependent number is never evidence)', () => {
    const text = JSON.stringify(evidence);
    expect(text).not.toMatch(/"(ms|latency|elapsed|duration)/i);
  });
});

describe('the link carries the state', () => {
  it('round-trips every part and leaves the defaults out', () => {
    const s = parseState('cert=dijkstra&preset=seed&seed=7&lie=1&step=3&max=1', labs)!;
    expect(s).toEqual({ lab: 'dijkstra', preset: 'seed', seed: 7, lie: true, step: 3, max: true });
    expect(stateQuery(s, labs)).toBe('cert=dijkstra&preset=seed&seed=7&lie=1&step=3&max=1');
    expect(stateQuery({ lab: 'topo', preset: 'reference', seed: null, lie: false, step: -1, max: false }, labs)).toBe('cert=topo');
    expect(parseState('cert=topo', labs)).toEqual({ lab: 'topo', preset: 'reference', seed: null, lie: false, step: -1, max: false });
  });

  it('refuses what it does not know: an unknown lab, preset, seed on a preset without one, a bad step', () => {
    expect(parseState('cert=nope', labs)).toBeNull();
    expect(parseState('', labs)).toBeNull();
    expect(parseState('cert=euclid&preset=nope', labs)!.preset).toBe('reference');
    expect(parseState('cert=euclid&preset=reference&seed=9', labs)!.seed).toBeNull();
    expect(parseState('cert=euclid&preset=seed&seed=-3', labs)!.seed).toBeNull();
    expect(parseState('cert=euclid&preset=seed&seed=abc', labs)!.seed).toBeNull();
    expect(parseState('cert=euclid&step=-2', labs)!.step).toBe(-1);
    expect(parseState('?cert=euclid&lie=0', labs)!.lie).toBe(false);
  });

  it('is what labHref writes', () => {
    for (const l of labs) expect(parseState(labHref(l.id).split('?')[1], labs)!.lab).toBe(l.id);
    expect(labHref('euclid', { preset: 'fibonacci', lie: true })).toBe('#/?cert=euclid&preset=fibonacci&lie=1');
    expect(PARAMS.lab).toBe('cert');
  });
});

describe('a lab evaluates', () => {
  for (const l of labs) {
    it(`${l.id}: every preset certifies or is refused as the spec says; a lie is refused with a reason; no lie certifies`, async () => {
      for (const p of l.presets) {
        const base = { lab: l.id, preset: p.id, seed: null, lie: false, step: -1, max: false };
        const honest = await evaluate(l, base, call);
        if (p.refused) {
          expect(honest.refusal).toBe(p.refused);
          expect(honest.verdict).toBeNull();
          expect(certView(honest, -1)).toBeNull();
          expect(evidenceChart(l, evidence, honest)!.series.at(-1)!.name).not.toBe('this request');
          continue;
        }
        expect(honest.verdict!.ok, `${p.id}: ${honest.verdict!.reasons}`).toBe(true);
        expect(honest.forged).toBeNull();
        const view = certView(honest, -1)!;
        expect(view.tables[0].rows.length).toBeGreaterThan(0);
        expect(view.tables[0].rows.every((r) => r.state !== 'bad')).toBe(true);
        const lie = await evaluate(l, { ...base, lie: true }, call);
        if (lie.forged) {
          expect(lie.verdict!.ok, `${p.id}: ${lie.forged.name}`).toBe(false);
          expect(lie.verdict!.reasons.length).toBeGreaterThan(0);
          expect(lie.shownText).not.toBe(honest.text);
        }
        expect(evidenceChart(l, evidence, honest)!.series.at(-1)!.name).toBe('this request');
      }
    });
  }

  it('a seed preset follows its seed, and the lie of a shown mutant is the declared one when the answer admits it', async () => {
    const l = labs.find((x) => x.id === 'euclid')!;
    const a = await evaluate(l, { lab: 'euclid', preset: 'seed', seed: 5, lie: false, step: -1, max: false }, call);
    const b = await evaluate(l, { lab: 'euclid', preset: 'seed', seed: 6, lie: false, step: -1, max: false }, call);
    expect(a.request).toEqual(CERTIFIED[l.tool].gen(5));
    expect(a.request).not.toEqual(b.request);
    const f = forge(l, a.request, a.answer)!;
    expect(f.name).toBe('gcd + 1');
    expect(forge(l, a.request, a.answer, 'no such lie')!.name).toBe(f.names[0]);
    const unreachable = labs[0];
    const p = unreachable.presets.find((x) => x.id === 'unreachable')!;
    const r = await evaluate(unreachable, { lab: 'dijkstra', preset: p.id, seed: null, lie: true, step: -1, max: false }, call);
    expect(r.forged!.name).toBe('fake path');
    expect(r.verdict!.ok).toBe(false);
  });

  it('the trace the stepper shows is the strategy the checker predicts, event by event', async () => {
    const l = labs[0];
    for (const p of l.presets.filter((x) => !x.refused)) {
      const req = presetRequest(l, p);
      const answer = JSON.parse((await call(l.tool, req)).text);
      const t = traceDijkstra(req);
      expect([t.expansions, t.pushed, t.stale_skipped]).toEqual([answer.expansions, answer.pushed, answer.stale_skipped]);
      expect(traceState(t.events, -1).k).toBe(t.events.length - 1);
      expect(traceState(t.events, 0).frontier.size).toBe(1);
      expect(traceState(t.events, 9999).k).toBe(t.events.length - 1);
    }
  });

  it('draws the stepper, the graph and the bounds', async () => {
    const l = labs[0];
    const e = await evaluate(l, { lab: l.id, preset: 'sample', seed: null, lie: false, step: 1, max: false }, call);
    const v = certView(e, 1)!;
    expect(v.events).toBeGreaterThan(3);
    expect(v.event).toMatch(/^(push|expand|stale) /);
    expect(v.graph!.nodes.some((n) => n.state === 'current')).toBe(true);
    expect(certView(e, -1)!.graph!.edges.some((x) => x.state === 'path')).toBe(true);
    const gcd = labs[2];
    const c = evidenceChart(gcd, evidence, null)!;
    expect(c.series.map((s) => s.name)).toEqual([`every seed 1..${SEEDS}`, 'Lamé: 5 × digits + 1', 'log_φ(√5 · n)']);
    expect(c.x.log).toBe(true);
    expect(evidenceChart(labs[1], evidence, null)!.series.map((s) => s.name)).toEqual(['acyclic', 'cyclic']);
    expect(evidenceChart(gcd, null, null)).toBeNull();
    const pts = boundPoints('lame', 1, 1e12, true, 8);
    expect(pts.length).toBe(8);
    expect(pts[0][0]).toBe(1);
  });
});

describe('the published data', () => {
  it('holds the evidence and a decision for every served tool', () => {
    const pub = published(process.cwd(), 'abc');
    expect(pub.schema).toBe('algoglyph.certified/v1');
    expect(pub.evidence).toEqual(evidence);
    expect(pub.tools.length).toBe(capabilities.length);
    // every lab is one certified tool; a certified tool the page shows no lab for carries lab null
    const certified = pub.tools.filter((t: { status: string }) => t.status === 'certified');
    expect(certified.map((t: { lab: string | null }) => t.lab).filter((l: string | null) => l !== null).sort()).toEqual(labs.map((l) => l.id).sort());
    const withoutLab = certified.filter((t: { lab: string | null }) => t.lab === null)
      .map((t: { tool: string }) => t.tool).sort();
    const inLab = new Set(labs.map((l) => l.tool));
    expect(withoutLab).toEqual(Object.keys(CERTIFIED).filter((id) => !inLab.has(id)).sort());
    expect(withoutLab).toEqual([
      'algoglyph_adsb-cpr', 'algoglyph_alias-method', 'algoglyph_allpass-filter', 'algoglyph_allpass-phaser', 'algoglyph_am-envelope-detector', 'algoglyph_bilinear-transform', 'algoglyph_bin-packing', 'algoglyph_butterworth-filter', 'algoglyph_chebyshev-filter', 'algoglyph_cic-decimator', 'algoglyph_comb-filter', 'algoglyph_dag-path-labels', 'algoglyph_damerau-levenshtein',
      'algoglyph_de-emphasis', 'algoglyph_digital-pll', 'algoglyph_direct-digital-synthesis', 'algoglyph_direction-optimizing-bfs', 'algoglyph_dominator-tree',
      'algoglyph_dynamic-range-compressor', 'algoglyph_dynamic-time-warping', 'algoglyph_evenly-spaced-lines', 'algoglyph_farrow-interpolator', 'algoglyph_flanger-chorus', 'algoglyph_floyd-rivest-selection',
      'algoglyph_gibbs-sampling', 'algoglyph_goertzel-algorithm', 'algoglyph_graph_astar', 'algoglyph_halfband-decimation', 'algoglyph_importance-sampling', 'algoglyph_introselect',
      'algoglyph_inverse-transform-sampling', 'algoglyph_kahn-waves', 'algoglyph_kepler-orbits', 'algoglyph_lms-adaptive-filter', 'algoglyph_matched-filter',
      'algoglyph_median-of-medians', 'algoglyph_metropolis-hastings', 'algoglyph_modulation-and-demodulation', 'algoglyph_moog-ladder-filter', 'algoglyph_nlms-adaptive-filter',
      'algoglyph_overlap-add-convolution', 'algoglyph_partial-quicksort', 'algoglyph_pcg-random', 'algoglyph_plucker-coordinates', 'algoglyph_poisson-grid', 'algoglyph_polyphase-resampler',
      'algoglyph_raised-cosine-pulse-shaping', 'algoglyph_rds-block-sync', 'algoglyph_rejection-sampling', 'algoglyph_running-median-filter', 'algoglyph_savitzky-golay',
      'algoglyph_schroeder-reverb', 'algoglyph_spectral-subtraction', 'algoglyph_state-variable-filter', 'algoglyph_tarjan-scc', 'algoglyph_tpdf-dither', 'algoglyph_welch-psd',
      'algoglyph_wiener-filter', 'algoglyph_zero-phase-filtfilt',
    ]);
    expect(certified.filter((t: { lab: string | null; plate: string | null }) => t.lab === null).every((t: { plate: string | null }) => t.plate === null)).toBe(true);
    expect(pub.tools.every((t: { status: string }) => ['certified', 'candidate', 'none'].includes(t.status))).toBe(true);
  });
});

describe('every link resolves, in both directions', () => {
  it('a lab names a live plate, its code and docs, its entry, its tool, its ADRs and rules', () => {
    for (const l of labs) {
      expect(entry(l.plate)?.status, l.id).toBe('live');
      expect(existsSync(`algorithms/${l.plate}/README.md`) || existsSync(`catalogue/entries/${l.plate}.md`)).toBe(true);
      expect(capabilities.some((c) => c.id.replaceAll('.', '_') === l.tool)).toBe(true);
      if (l.algorithm) expect(existsSync(`algorithms/${l.algorithm}`)).toBe(true);
    }
    for (const path of Object.values(RESTS_ON)) {
      if (path === RESTS_ON.evidence || !path.includes('/')) continue;
      expect(existsSync(path), path).toBe(true);
    }
    expect(existsSync(RESTS_ON.spec)).toBe(true);
    expect(existsSync(RESTS_ON.generator)).toBe(true);
    expect(existsSync(RESTS_ON.evidence)).toBe(true);
  });

  it('a plate and a comparison lab link back to the labs that certify them', () => {
    for (const l of labs) {
      expect(labsOfPlate(labs, l.plate).map((x) => x.id)).toContain(l.id);
      for (const id of entry(l.plate)!.labs) {
        const comparison = findLab(id)!;
        expect(comparison, `${l.plate}: the comparison lab ${id}`).toBeDefined();
        expect(labsOfComparison(labs, comparison.entries).map((x) => x.id), id).toContain(l.id);
      }
    }
    expect(labsOfPlate(labs, 'quicksort')).toEqual([]);
    expect(labsOfComparison(labs, [])).toEqual([]);
  });

  it('the existing certified card leads to the first lab, and is not duplicated', () => {
    const n = capabilities.length;
    const base = { capabilities: n, live: n, labs: n, tests: null, revision: null, toolsHref: 'x', certified: { certified: labs.length, candidates: n } };
    expect(proofCards(base).find((c) => c.key === 'certified')!.href).toMatch(/mcp-answers-certified/);
    const cards = proofCards({ ...base, certLabs: { count: labs.length, href: labHref(labs[0].id) } });
    expect(cards.filter((c) => c.key.startsWith('cert')).length).toBe(1);
    expect(cards.find((c) => c.key === 'certified')!.href).toBe('#/?cert=dijkstra');
    expect(cards.find((c) => c.key === 'certified')!.detail).toContain('forge an answer');
    expect(CATALOGUE.labs.length).toBeGreaterThan(0);
  });
});
