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
      if (p.needs) { violations.push({ property: id, message: `needs ${p.needs.capability}: judge it with judgeAsync and a capability runtime` }); continue; }
      try { message = p.check(input, output ?? {}); } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
      if (message) violations.push({ property: id, message });
    }
    return { ok: violations.length === 0, violations };
  };
}

/**
 * The asynchronous judge: like judgeWith, and a property that `needs` another capability
 * (`needs: { capability, request(input) }`, check(input, output, reference)) is answered by calling it
 * through `ctx.invoke(capabilityId, request)`, the same runtime every surface uses. A synchronous
 * `judge` refuses such a property loudly instead of skipping it; no ctx is a violation, not a pass.
 */
export function judgeAsyncWith(PROPERTIES) {
  return async function judgeAsync(input, output, properties, ctx) {
    const violations = [];
    for (const id of properties) {
      const p = PROPERTIES[id];
      if (!p) { violations.push({ property: id, message: 'no such property' }); continue; }
      let message;
      try {
        if (!p.needs) message = p.check(input, output ?? {});
        else {
          const request = p.needs.request(input);
          if (request === null) message = null;
          else if (!ctx?.invoke) message = `needs ${p.needs.capability}, and no capability runtime was given`;
          else message = p.check(input, output ?? {}, await ctx.invoke(p.needs.capability, request));
        }
      } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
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
