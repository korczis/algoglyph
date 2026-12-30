// Every proof a change adds or edits was read by another vendor's model (rule project.lean-proofs-are-reviewed).
// The compiler says that a theorem is proved. It cannot say that the theorem is about the algorithm,
// or that the header claims no more than the theorems do; the review answers that. Its record lies
// beside the proof and names the exact text it read by SHA-256, so an edited proof needs a new reading.
import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import { PROOF_ROOTS } from './lean.mjs';

export const VERDICTS = ['STRONG', 'WEAK', 'HOLLOW'];
/** Where a proof's record lies: `proof-review.yaml` in the proof's own folder, `<name>.proof-review.yaml` beside a file that shares its folder. */
export const recordOf = (path) => path.replace(/(?:(\/)(?:algorithm|proof)|(\/[^/]+))\.lean$/, (_, own, shared) => (own ? '/proof-review.yaml' : `${shared}.proof-review.yaml`));
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

/** Whether a path is a proof: every Lean file Lake builds, but for an algorithm's `cases.lean`, which scripts/contract.mjs derives from the reference cases. */
export const isProof = (path) =>
  path.endsWith('.lean') && PROOF_ROOTS.some((root) => path.startsWith(`${root}/`)) && !/^algorithms\/[^/]+\/cases\.lean$/.test(path);

const vendor = (model) => /^([a-z0-9-]+)\/\S+$/.exec(model ?? '')?.[1] ?? null;

/** Why one record does not cover the proof at `path`, as lines; `record` is the file's text or null. */
export function reviewErrors(path, proof, record) {
  const at = recordOf(path);
  if (record === null) return [`${at} is missing: the proof was changed and no other model has read it`];
  let r;
  try {
    r = parse(record) ?? {};
  } catch (e) {
    return [`${at} is not YAML: ${e.message.split('\n')[0]}`];
  }
  const out = [];
  if (r.proof !== sha256(proof)) out.push(`${at} is about another text of the proof; have the proof read again as it is now`);
  const [author, reviewer] = [vendor(r.author), vendor(r.reviewer)];
  if (!author || !reviewer) out.push(`${at}: author and reviewer are each written vendor/model`);
  else if (author === reviewer) out.push(`${at}: the author and the reviewer are both from ${author}; ask another vendor's model`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.reviewed ?? '')) out.push(`${at}: reviewed is a date, YYYY-MM-DD`);
  if (!VERDICTS.includes(r.verdict)) out.push(`${at}: verdict is one of ${VERDICTS.join(', ')}`);
  else if (r.verdict !== 'STRONG') out.push(`${at}: the verdict is ${r.verdict}; strengthen the proof and have it read again`);
  if (!r.says) out.push(`${at}: says is empty; it is what the reviewer found the main theorem to state`);
  for (const o of r.open ?? []) if (!o?.point || !o?.why) out.push(`${at}: each open point has a point and a why`);
  return out;
}

/** What a change is refused for. `read(path)` gives a file's text after the change, or null. */
export function judgeReviews(paths, read) {
  const present = [...new Set(paths.filter(isProof))].sort().filter((path) => read(path) !== null);
  return { judged: present, errors: present.flatMap((path) => reviewErrors(path, read(path), read(recordOf(path)))) };
}
