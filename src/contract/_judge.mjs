// Shared helpers of the per-algorithm registry modules (ADR 0032). A file whose name starts with an
// underscore is a helper, not a registry module: it is never discovered as one.

/** An oracle's `judge`: run the named properties, answer every violated one by id. Never calls the package's check(). */
export function judgeWith(PROPERTIES) {
  return function judge(input, output, properties) {
    const violations = [];
    for (const id of properties) {
      const p = PROPERTIES[id];
      if (!p) { violations.push({ property: id, message: 'no such property' }); continue; }
      let message;
      try { message = p.check(input, output ?? {}); } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
      if (message) violations.push({ property: id, message });
    }
    return { ok: violations.length === 0, violations };
  };
}

/**
 * Validate one trace event against its declared type: `events` maps a kind to `{ field: 'integer' | 'string' | [allowed] }`.
 * Returns null when it holds, else what is wrong. The declared types are the informative schema of
 * a traced tool's output; the gate and the adapter both enforce them.
 */
export function eventError(events, kind, ev, at) {
  const spec = events[kind];
  if (!spec) return `${at}: unknown event kind ${JSON.stringify(kind)}`;
  for (const [f, t] of Object.entries(spec)) {
    const v = ev?.[f];
    if (t === 'integer' ? !Number.isInteger(v) : t === 'number' ? typeof v !== 'number' || !Number.isFinite(v) : t === 'string' ? typeof v !== 'string' : !t.includes(v)) return `${at}: ${f} is ${JSON.stringify(v)}, not ${Array.isArray(t) ? t.join('|') : t}`;
  }
  return null;
}
