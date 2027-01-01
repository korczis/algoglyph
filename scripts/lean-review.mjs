#!/usr/bin/env node
// The gate on independent readings of the proofs (scripts/lib/lean-review.mjs, rule project.lean-proofs-are-reviewed).
//   --base <ref>         judge the proofs changed from <ref> to HEAD (CI: HEAD^1, the merge's trunk side)
//   --negative-control   a missing, an outdated, a same-vendor and a WEAK review are refused, a good one passes,
//                        for a proof in each place where proofs lie
// Exit 0 ok, 1 a refusal, 2 a usage error or a base that cannot be read.
import { spawnSync } from 'node:child_process';
import { PROOF_ROOTS } from './lib/lean.mjs';
import { judgeReviews, recordOf, sha256 } from './lib/lean-review.mjs';

const args = process.argv.slice(2);
const say = (m) => console.log(`lean-review: ${m}`);
const git = (...a) => spawnSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });

if (args.includes('--negative-control')) {
  const proof = 'theorem t : 1 + 1 = 2 := rfl\n';
  const record = (over) => JSON.stringify({ proof: sha256(proof), author: 'anthropic/a', reviewer: 'openai/b', reviewed: '2026-12-27', verdict: 'STRONG', says: 'a sum', ...over });
  const trials = [
    ['a proof with no review', null, false],
    ['a review of an older text', record({ proof: sha256('') }), false],
    ["a review by the author's own vendor", record({ reviewer: 'anthropic/c' }), false],
    ['a WEAK verdict', record({ verdict: 'WEAK' }), false],
    ['a STRONG review of this text', record({}), true],
  ];
  let wrong = 0;
  for (const path of ['algorithms/x/algorithm.lean', 'proofs/x/proof.lean', 'proofs/x.lean']) {
    for (const [what, text, passes] of trials) {
      const { errors } = judgeReviews([path], (p) => (p === recordOf(path) ? text : proof));
      const right = (errors.length === 0) === passes;
      say(`${path}, ${what}: ${right ? (passes ? 'passes' : 'refused') : 'JUDGED WRONGLY'}`);
      if (!right) wrong++;
    }
  }
  process.exit(wrong ? 1 : 0);
}

const base = args[args.indexOf('--base') + 1];
if (!args.includes('--base') || !base) {
  console.error('lean-review: --base <ref> or --negative-control');
  process.exit(2);
}
const diff = git('diff', '--name-only', '--no-renames', base, 'HEAD', '--', ...PROOF_ROOTS);
if (diff.status !== 0) {
  console.error(`lean-review: ${diff.stderr.trim()}`);
  process.exit(2);
}
const v = judgeReviews(diff.stdout.split('\n'), (p) => {
  const r = git('show', `HEAD:${p}`);
  return r.status === 0 ? r.stdout : null;
});
say(`${v.judged.length} proof(s) changed`);
for (const e of v.errors) console.error(`lean-review: refused: ${e}`);
process.exit(v.errors.length ? 1 : 0);
