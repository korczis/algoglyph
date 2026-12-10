// The trusted registries of the Algorithm Contract (ADR 0031): every id a catalogue entry's
// `contract` block names resolves here to a real implementation, or the entry is refused. These
// functions are the independent judges: they live outside every editable `algorithm.rhai`, so a
// `check()` rewritten to return true cannot make a wrong `run()` pass. Plain ES module with a
// declaration file, so the build tools (Node), the tests and the IDE (browser) share one copy.
// Per-algorithm entries live in src/contract/<id>.mjs, each exporting VALIDATORS, PROPERTIES,
// ORACLES and ADAPTERS, merged below; an id defined twice is refused when the module loads.
import * as dijkstra from './dijkstra.mjs';

/** Largest list the binary-search preconditions accept (the package's own `max_items`). */
export const MAX_KEYS = 4096;

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** Floor of lg(n) plus one, by halving: the probe bound of a search over n keys. */
export const probeBound = (n) => {
  let bound = 0;
  for (let m = n; m > 0; m = Math.floor(m / 2)) bound++;
  return bound;
};

/** Validators: a precondition on the request; null when it holds, else what is wrong. */
export const VALIDATORS = {
  'keys-are-integers': {
    title: 'keys is a list of integers, at most 4096',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      if (!a.every(isInt)) return 'every key must be an integer';
      if (!isInt(input.key)) return 'key must be an integer';
      return null;
    },
  },
  'sorted-ascending': {
    title: 'keys are in ascending order',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      for (let i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return `keys are not ascending at index ${i}`;
      return null;
    },
  },
};

/** The reference answer, by a linear scan: independent of any binary search. */
export const linearScan = (keys, key) => {
  const at = keys.indexOf(key);
  return { found: at >= 0, indices: keys.flatMap((v, i) => (v === key ? [i] : [])) };
};

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'found-index-holds-key': {
    title: 'a found index holds the key',
    check(input, out) {
      if (!out.found) return null;
      const a = input.keys;
      if (!isInt(out.index) || out.index < 0 || out.index >= a.length) return `index ${out.index} is outside the list`;
      return a[out.index] === input.key ? null : `a[${out.index}] = ${a[out.index]}, not the key ${input.key}`;
    },
  },
  'miss-is-real': {
    title: 'a miss means the key is absent, and its index is -1',
    check(input, out) {
      if (out.found) return null;
      if (out.index !== -1) return `a miss must report index -1, not ${out.index}`;
      const at = input.keys.indexOf(input.key);
      return at < 0 ? null : `reported absent, but a[${at}] = ${input.key}`;
    },
  },
  'agrees-with-linear-scan': {
    title: 'found or missed exactly as a linear scan says',
    check(input, out) {
      const ref = linearScan(input.keys, input.key);
      return ref.found === Boolean(out.found) ? null : `a linear scan says ${ref.found ? 'present' : 'absent'}, the run says ${out.found ? 'found' : 'missed'}`;
    },
  },
  'probes-within-bound': {
    title: 'at most floor(lg n) + 1 probes, and the count equals the trace length',
    check(input, out) {
      const most = probeBound(input.keys.length);
      if (!isInt(out.probes) || out.probes > most) return `${out.probes} probes exceed the bound ${most} for ${input.keys.length} keys`;
      const steps = Array.isArray(out.steps) ? out.steps.length : -1;
      return out.probes === steps ? null : `probes = ${out.probes} but the trace has ${steps} steps`;
    },
  },
  'trace-replays': {
    title: 'the trace is a valid binary search: each probe is the middle of an interval the last one left',
    check(input, out) {
      const a = input.keys;
      const steps = out.steps;
      if (!Array.isArray(steps)) return 'the output has no trace';
      let lo = 0;
      let hi = a.length - 1;
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i];
        if (lo > hi) return `step ${i + 1} probes after the interval is empty`;
        if (s.lo !== lo || s.hi !== hi) return `step ${i + 1} reports the interval ${s.lo}..${s.hi}, the replay has ${lo}..${hi}`;
        const mid = Math.floor((lo + hi) / 2);
        if (s.mid !== mid) return `step ${i + 1} probes ${s.mid}, the middle of ${lo}..${hi} is ${mid}`;
        if (s.value !== a[mid]) return `step ${i + 1} reads ${s.value} at ${mid}, the list holds ${a[mid]}`;
        const went = input.key === a[mid] ? 'found' : input.key < a[mid] ? 'left' : 'right';
        if (s.went !== went) return `step ${i + 1} went ${s.went}, the key ${input.key} against ${a[mid]} goes ${went}`;
        if (went === 'found') return i === steps.length - 1 && out.found && out.index === mid ? null : `the trace ends at its hit ${mid}, but the output disagrees`;
        if (went === 'left') hi = mid - 1; else lo = mid + 1;
      }
      return lo > hi && !out.found ? null : 'the trace ends before the interval is empty or the key found';
    },
  },
};

/**
 * Oracles: the independent judge of a package. `judge(input, output, properties)` runs the named
 * properties and answers every violated invariant by id, so a broken variant is named, not just
 * refused. It never calls the package's own `check`.
 */
export const ORACLES = {
  'binary-search-reference': {
    title: 'a linear scan and a replay of the trace, both written apart from the package',
    judge(input, output, properties) {
      const violations = [];
      for (const id of properties) {
        const p = PROPERTIES[id];
        if (!p) { violations.push({ property: id, message: 'no such property' }); continue; }
        let message;
        try { message = p.check(input, output ?? {}); } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
        if (message) violations.push({ property: id, message });
      }
      return { ok: violations.length === 0, violations };
    },
    /** null when a reference case agrees with a linear scan (the case is itself checked), else why not. */
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys)) return 'the case has no keys';
      const ref = linearScan(keys, c.input.key);
      const e = c.expect ?? {};
      if (e.found !== ref.found) return `expects found = ${e.found}, a linear scan says ${ref.found}`;
      if (ref.found) {
        const given = e.index_in ?? [e.index];
        if (!given.every((i) => ref.indices.includes(i))) return `expects index ${JSON.stringify(given)}, the key sits at ${JSON.stringify(ref.indices)}`;
      } else if (e.index !== -1) return 'a miss expects index -1';
      if (e.probes !== undefined && (!isInt(e.probes) || e.probes > probeBound(keys.length))) return `expects ${e.probes} probes, over the bound ${probeBound(keys.length)}`;
      return null;
    },
    /** null when a run's output is what a reference case expects, else why not. */
    matchesCase(c, out) {
      const e = c.expect;
      if (Boolean(out.found) !== e.found) return `found = ${out.found}, expected ${e.found}`;
      if (e.found && !(e.index_in ?? [e.index]).includes(out.index)) return `index ${out.index}, expected ${JSON.stringify(e.index_in ?? [e.index])}`;
      if (!e.found && out.index !== -1) return `index ${out.index}, expected -1`;
      if (e.probes !== undefined && out.probes !== e.probes) return `${out.probes} probes, expected ${e.probes}`;
      return null;
    },
  },
};

/** Trace adapters: turn the algorithm's own structured trace into frames; never invent a step. */
export const ADAPTERS = {
  'probe-interval': {
    title: 'one probe per frame: the interval lo..hi, the middle, the key read there and the way it went',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        for (const k of ['probe', 'lo', 'hi', 'mid', 'value']) if (!isInt(s?.[k])) throw new Error(`trace step ${i + 1}: ${k} is not an integer`);
        if (!['found', 'left', 'right'].includes(s.went)) throw new Error(`trace step ${i + 1}: went is ${JSON.stringify(s.went)}`);
        return { probe: s.probe, lo: s.lo, hi: s.hi, mid: s.mid, value: s.value, went: s.went };
      });
    },
  },
};

/** Add a per-algorithm module's entries to a registry; an id defined twice is refused. */
export function mergeRegistry(into, from) {
  for (const [id, v] of Object.entries(from)) {
    if (Object.hasOwn(into, id)) throw new Error(`contract registry: ${id} is defined twice`);
    into[id] = v;
  }
  return into;
}
for (const m of [dijkstra]) {
  mergeRegistry(VALIDATORS, m.VALIDATORS);
  mergeRegistry(PROPERTIES, m.PROPERTIES);
  mergeRegistry(ORACLES, m.ORACLES);
  mergeRegistry(ADAPTERS, m.ADAPTERS);
}

/** What runtime modes mean: `live` recomputes on every edit, `run-only` only when asked. */
export const RUNTIME_MODES = ['live', 'run-only'];
/** How an algorithm's formal file relates to its Rhai: never claimed beyond this. */
export const RELATIONS = ['none', 'model-only', 'bridged'];

export const REGISTRIES = { validator: VALIDATORS, property: PROPERTIES, oracle: ORACLES, adapter: ADAPTERS };

/** The ids a registry holds. */
export const idsOf = (kind) => Object.keys(REGISTRIES[kind] ?? {});

/** null when `id` resolves in the `kind` registry, else the refusal. */
export function resolveError(kind, id) {
  const reg = REGISTRIES[kind];
  if (!reg) return `unknown registry ${kind}`;
  return Object.hasOwn(reg, id) ? null : `unknown ${kind} id ${JSON.stringify(id)} (known: ${idsOf(kind).join(', ')})`;
}

/** The precondition ids of a request that fail, with their messages. */
export function preconditionFailures(ids, input) {
  const out = [];
  for (const id of ids) {
    const m = VALIDATORS[id]?.check(input);
    if (m) out.push({ validator: id, message: m });
  }
  return out;
}

/** The epistemic status the IDE shows, from what the contract and the run establish. */
export function epistemicStatus({ formal, oracleOk }) {
  if (formal && formal.relation_to_rhai === 'bridged' && formal.proved) return { id: 'model-proved', label: 'Proved (Lean), bridged to this Rhai' };
  if (oracleOk === true) {
    return formal?.proved
      ? { id: 'conformance-tested', label: 'Implementation conformance-tested; Lean proves the model, not this Rhai' }
      : { id: 'conformance-tested', label: 'Implementation conformance-tested (oracle and properties)' };
  }
  return { id: 'not-verified', label: oracleOk === false ? 'Implementation violates the contract' : 'Implementation not formally verified' };
}
