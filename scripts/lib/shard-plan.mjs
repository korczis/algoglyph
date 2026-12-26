// How scripts/audit-ui.mjs --shard k/n splits the browser gate into n parts that together judge
// exactly what one run judges. A section that walks a list deals the list (audit-ui's share and
// shareBy); a section that runs once per pass is a unit (section, pass), and each unit runs in one
// part: the part with the fewest seconds placed so far, heaviest first. Part 1 used to run every
// such section, and with them it outran the job's 90 min (run 49513347253, part 1/4).

/** The items part `k` of `n` judges: every n-th of the list, so the parts together judge each once. */
export const deal = (list, k, n) => list.filter((_, i) => i % n === k - 1);

/**
 * Places every (section, pass) unit in one of `n` parts.
 * `seconds[section][i]` is the section's measured time in pass i.
 * Returns { part: Map<'<pass>|<section>', index>, load: seconds per part }.
 */
export function placeSolo({ passes, sections, seconds, n }) {
  const units = passes.flatMap((pass, i) => sections.map((s) => [`${pass}|${s}`, seconds[s][i]]));
  const load = Array(n).fill(0);
  const part = new Map();
  // a stable sort: equal units keep their order, so every part derives the same placement
  for (const [unit, secs] of units.sort((a, b) => b[1] - a[1])) {
    const j = load.indexOf(Math.min(...load));
    load[j] += secs;
    part.set(unit, j);
  }
  return { part, load };
}

/** The sections whose measured seconds are missing or malformed: one number >= 0 per pass. */
export function unmeasured({ passes, sections, seconds }) {
  return sections.filter((s) => !(Array.isArray(seconds?.[s]) && seconds[s].length === passes.length
    && seconds[s].every((x) => typeof x === 'number' && x >= 0)));
}
