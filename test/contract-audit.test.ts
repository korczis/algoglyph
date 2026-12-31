// The browser gate's judge (scripts/lib/audit-contract.mjs): it passes what a correct IDE shows and
// refuses each doctored observation (a stale result shown as new, an edit that does not move the
// picture, an oracle that names nothing, a Lean label that overclaims, a draft that left the machine).
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { auditContract, contractSample, judge } from '../scripts/lib/audit-contract.mjs';

const snap = (o: object = {}) => ({ stamp: 's0', fresh: 'true', verdict: 'ok', violations: [] as string[], frames: 4, shown: 4, own: 'passed', epistemic: 'conformance-tested', previewFresh: 'true', stale: false, caption: '', ...o });
const good = () => ({
  panel: true, modes: ['run', 'live', 'step'],
  leanText: 'Lean: a model proof, no sorry. Lean proves a model, not this Rhai.',
  epistemicText: 'Implementation conformance-tested; Lean proves the model, not this Rhai',
  runtimeNote: 'Runtime: the script is re-executed as an AST. It is hot re-execution, not a JIT.',
  beforeRun: snap({ fresh: 'none', verdict: 'none', frames: undefined }),
  run: snap(),
  edit: { staleBeforeRun: true, previewFreshBeforeRun: 'false' },
  editRun: snap({ stamp: 's1', verdict: 'violated', violations: ['probes-within-bound', 'trace-replays'], frames: 11, epistemic: 'not-verified' }),
  draft: { saved: true, unchanged: true, restored: 'restored', sourceEdited: true, restoredRun: 'violated', keptOnLeave: true, discarded: true, leftTheBrowser: false },
  early: { early: true, fresh: 'true', verdict: 'violated' },
  live: snap(),
  lie: snap({ own: 'passed', verdict: 'violated', violations: ['miss-is-real', 'agrees-with-linear-scan', 'trace-replays'], epistemic: 'not-verified' }),
  step: { shown: 2, caption: 'Probe 2 of 4: the interval 8..14', hash: '#/ide/binary-search?mode=step&step=2' },
  captions: [1, 2, 3, 4].map((k) => ({ step: k, shown: k, text: `Probe ${k} of 4: the interval` })),
  before: { shown: 0, text: 'Before the first probe: the key may be anywhere.' },
  requestEdit: { stale: true, same: true },
  max: { filled: true, stillInIde: true },
  hooks: { linked: 'ok', total: 4, events: 4, own: '"hooked"', refused: `fn before takes ${1} parameter, not 0`, closed: true, room: { source: 128, over: 0, cut: 0 } },
  assist: { underlined: true, formatted: true, clean: true },
  cases: {
    summary: 'ok',
    cases: [{ id: 'a', state: 'ok' }, { id: 'b', state: 'ok' }],
    refusals: [{ id: 'r', state: 'ok' }],
    used: [{ id: 'a', fresh: 'true', verdict: 'ok' }, { id: 'b', fresh: 'true', verdict: 'ok' }],
  },
});
const want = { cases: 2, refusals: 1, probes: 4, lean: true, plantViolates: ['probes-within-bound'], editLabel: 'the probe bound', stepWord: 'Probe', lieViolates: ['miss-is-real', 'agrees-with-linear-scan', 'trace-replays'] };
type Obs = ReturnType<typeof good>;

describe('the browser gate judge', () => {
  it('passes what a correct IDE shows', () => expect(judge(good(), want)).toEqual([]));
  it('passes a package without Lean that says so, and refuses one that claims a proof', () => {
    const o = good();
    o.leanText = 'No Lean file. Lean proves a model, not this Rhai; the Rhai is conformance-tested.';
    o.epistemicText = 'Implementation conformance-tested (oracle and properties)';
    expect(judge(o, { ...want, lean: false })).toEqual([]);
    o.epistemicText = 'Proved (Lean)';
    expect(judge(o, { ...want, lean: false }).join()).toMatch(/conformance testing only/);
  });
  it('reads a caption that counts places from 0, and a run of one step', () => {
    const o = good();
    o.captions = [0, 1, 2, 3].map((k) => ({ step: k + 1, shown: k + 1, text: `Start ${k} (${k + 1} of 4), key 9` }));
    o.step.caption = 'Start 1 (2 of 4), key 9';
    expect(judge(o, { ...want, stepWord: 'Start' })).toEqual([]);
    o.captions[2].text = 'Start 3 (4 of 4), key 9';
    expect(judge(o, { ...want, stepWord: 'Start' }).join()).toMatch(/1 of 4 steps are not told/);
    const one = good();
    one.run.frames = 1; one.live.frames = 1;
    one.captions = [{ step: 1, shown: 1, text: 'Swap 1 of 1: call 4' }];
    one.step = { shown: 1, caption: 'Swap 1 of 1: call 4', hash: '#/ide/stooge-sort?mode=step&step=1' };
    expect(judge(one, { ...want, probes: 1, stepWord: 'Swap' })).toEqual([]);
  });
  const cases: [string, (o: Obs) => void, RegExp][] = [
    ['hooks that hide the source', (o) => { o.hooks.room.source = 0; }, /leave the source 0 px/],
    ['hooks that cut the file tabs', (o) => { o.hooks.room.cut = 1; }, /cut 1 bar\(s\) above the source/],
    ['a column over the status line', (o) => { o.hooks.room.over = 6; }, /6 px over the status line/],
    ['a stale result shown as new', (o) => { o.edit = { staleBeforeRun: false, previewFreshBeforeRun: 'true' }; }, /stale result is shown as new/],
    ['a hook file that misses an event', (o) => { o.hooks.total = 3; }, /3 of 4 events/],
    ['a hook the reader typed that did not run', (o) => { o.hooks.own = '{}'; }, /own hook reported/],
    ['a wrong hook that is not refused', (o) => { o.hooks.refused = ''; }, /not refused with its reason/],
    ['a broken hook without its error', (o) => { o.assist.underlined = false; }, /no underlined error/],
    ['a Format that does nothing', (o) => { o.assist.formatted = false; }, /Format did not indent/],
    ['a status line that finds a fault in a good script', (o) => { o.assist.clean = false; }, /has no problems/],
    ['closed hooks still in the URL', (o) => { o.hooks.closed = false; }, /left them in the URL/],
    ['a preview that stays fresh after an edit', (o) => { o.edit.previewFreshBeforeRun = 'true'; }, /preview still claims/],
    ['an edit that does not drive the picture', (o) => { o.editRun.stamp = 's0'; }, /did not follow the edit/],
    ['an oracle that names nothing', (o) => { o.editRun.violations = []; }, /did not name probes-within-bound \(the probe bound\)/],
    ['an edit that is not marked not-verified', (o) => { o.editRun.epistemic = 'conformance-tested'; }, /labelled conformance-tested/],
    ['a lying check() that passes the oracle', (o) => { o.lie.verdict = 'ok'; }, /passe?d? the oracle/],
    ['a lie the oracle does not name', (o) => { o.lie.violations = ['miss-is-real']; }, /did not name trace-replays/],
    ['Lean claimed as proof of the Rhai', (o) => { o.leanText = 'Lean proves this algorithm.'; }, /not labelled as a model proof/],
    ['a status that overclaims', (o) => { o.epistemicText = 'Verified'; }, /not that Lean proves the model/],
    ['a JIT claim', (o) => { o.runtimeNote = 'Compiled to native code by a JIT.'; }, /AST re-execution/],
    ['a draft that is not saved', (o) => { o.draft.saved = false; }, /not saved/],
    ['a draft that is not restored', (o) => { o.draft.restored = 'none'; }, /not restored/],
    ['a restored draft written back', (o) => { o.draft.unchanged = false; }, /wrote it back/],
    ['a restored draft that is not the edited script', (o) => { o.draft.restoredRun = 'ok'; }, /not the edited script/],
    ['a package without Lean that claims a model proof', (o) => { o.leanText = 'Lean proves this algorithm.'; }, /not labelled|must say so/],
    ['an edit lost when the page is left', (o) => { o.draft.keptOnLeave = false; }, /just before the page was left/],
    ['an early Run on an empty input', (o) => { o.early.verdict = 'precondition'; }, /before the panel was ready/],
    ['an early Run that was not early', (o) => { o.early.early = false; }, /before the panel was ready/],
    ['a draft that is not discarded', (o) => { o.draft.discarded = false; }, /did not clear/],
    ['a draft that left the machine', (o) => { o.draft.leftTheBrowser = true; }, /left the browser/],
    ['Live that needs Run', (o) => { o.live.fresh = 'false'; }, /Live did not recompute/],
    ['Step that does not seek', (o) => { o.step.shown = 4; }, /Step at 2/],
    ['a step whose caption tells another step', (o) => { o.captions[2].text = 'Probe 2 of 4: the interval'; }, /1 of 4 steps are not told .*step 3 shows 3/],
    ['a caption with a hole in it', (o) => { o.captions[3].text = 'Probe 4 of 4: vertex undefined'; }, /1 of 4 steps are not told/],
    ['a step the picture does not follow', (o) => { o.captions[1].shown = 1; }, /step 2 shows 1/],
    ['a caption of step 1 under an empty picture', (o) => { o.before.text = o.captions[0].text; }, /before the first step the caption tells step 1/],
    ['steps drawn before the first', (o) => { o.before.shown = 1; }, /before the first step/],
    ['an old result drawn with the edited request', (o) => { o.requestEdit.same = false; }, /an edited request redrew the old result/],
    ['an edited request that leaves the result fresh', (o) => { o.requestEdit.stale = false; }, /an edited request redrew/],
    ['a trace whose captions were never read', (o) => { o.captions = []; }, /0 of 0 steps/],
    ['a URL that forgets the probe', (o) => { o.step.hash = '#/ide/binary-search'; }, /URL does not hold/],
    ['a maximise that does not fill', (o) => { o.max.filled = false; }, /Maximise did not fill/],
    ['no panel', (o) => { o.panel = false; }, /no contract panel/],
    ['a result before anything ran', (o) => { o.beforeRun.fresh = 'true'; }, /before anything ran/],
    ['a wrong unedited picture', (o) => { o.run.frames = 9; }, /unedited picture/],
    ['reference cases that do not hold', (o) => { o.cases.summary = 'fail'; }, /do not all hold/],
    ['a case whose wrong expectation passes', (o) => { o.cases.cases[1].state = 'fail'; }, /1 of 2 reference cases are shown certified/],
    ['a case the panel does not show', (o) => { o.cases.cases.pop(); }, /1 of 2 reference cases/],
    ['a refused request let through', (o) => { o.cases.refusals[0].state = 'fail'; }, /0 of 1 refused requests/],
    ['a refused request not shown', (o) => { o.cases.refusals = []; }, /0 of 1 refused requests/],
    ['a Use that does not run its case', (o) => { o.cases.used[1].fresh = 'false'; }, /Use ran 1 of 2 .*b: false\/ok/],
    ['a Use whose case is not clean', (o) => { o.cases.used[0].verdict = 'precondition'; }, /Use ran 1 of 2 .*a: true\/precondition/],
  ];
  for (const [name, doctor, why] of cases) {
    it(`refuses ${name}`, () => {
      const o = good();
      doctor(o);
      expect(judge(o, want).join('\n')).toMatch(why);
    });
  }
  it('walks every contracted algorithm', () => expect(contractSample()).toContain('binary-search'));
});

describe('the contract section', () => {
  it('gives each algorithm a page of its own, closes it, and goes on when one dies', async () => {
    const opened: string[] = [], closed: string[] = [], failed: string[] = [], logged: string[] = [];
    const page = async (_: unknown, where: string) => {
      opened.push(where);
      if (where.endsWith('contract b')) throw new Error('no page');
      return { route: async () => {}, goto: async () => { throw new Error('Page crashed'); }, close: async () => { closed.push(where); } };
    };
    const ids = ['a', 'b', 'c'];
    const walked = await auditContract({ context: {}, base: '/', label: 'light 390px', page, fail: (w: string, m: string) => failed.push(`${w}: ${m}`), axe: async () => {}, overflow: async () => {}, log: (m: string) => logged.push(m), shots: '', theme: 'light', width: 390, ids });
    const names = ['a early run', 'a', 'b', 'c'].map((x) => `light 390px contract ${x}`);
    expect(walked).toEqual(ids);
    expect(opened).toEqual(names);
    expect(closed).toEqual(names.filter((n) => !n.endsWith(' b')));
    expect(failed).toEqual(names.map((n) => `${n}: stopped: ${n.endsWith(' b') ? 'no page' : 'Page crashed'}`));
    // each is named before it is walked, so the last line of a run that dies says where
    expect(logged.slice(0, 4)).toEqual(names);
    expect(logged.at(-1)).toContain(`: ${ids.length} algorithm(s)`);
  });
});
