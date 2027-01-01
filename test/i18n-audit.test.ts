// The browser gate's i18n judge (scripts/lib/audit-i18n.mjs): a walk that kept the algorithm, the
// input, the mode, the step and the result across a language switch passes, and each doctored
// observation is refused by name: a remount, a lost input or step, an English fallback shown as
// Czech, a URL that forgets the language.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { auditI18n, expected, judge } from '../scripts/lib/audit-i18n.mjs';

const ROOT = resolve(__dirname, '..');
const want = expected(ROOT, 'binary-search');
const state = { algorithm: 'binary-search', inputs: { key: '23', keys: '[2,3]' }, mode: 'step', step: 2, fresh: 'true', shown: 2 };
const after = (l: 'cs' | 'en') => ({
  ...state, sameIde: true, lang: l, title: want[l].title, file: `algorithms/binary-search/i18n/README.${l}.md`,
  text: `${want[l].title} ${want[l].summary}`, pressed: l, hash: `#/ide/binary-search?file=x&mode=step&step=2&lang=${l}`,
});
const good = () => ({
  deep: { lang: 'en', title: want.en.title },
  before: { ...state, hash: '#/ide/binary-search?mode=step&step=2&lang=en' },
  cs: after('cs'), en: after('en'), viaUrl: after('cs'),
  reload: { lang: 'cs', title: want.cs.title, mode: 'step' },
});

describe('the i18n walk', () => {
  it('reads what each locale must show from the model', () => {
    expect(want.cs.title).toBe('Binární vyhledávání');
    expect(want.en.title).toBe('Binary search');
    // a package that has not opted in: planted, for in the repository every package has its i18n/
    const root = mkdtempSync(join(tmpdir(), 'i18n-audit-'));
    try {
      mkdirSync(join(root, 'algorithms/plain'), { recursive: true });
      writeFileSync(join(root, 'algorithms/plain/algorithm.rhai'), '//! # Plain\n');
      expect(expected(root, 'plain')).toBeNull();
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('passes a switch that kept everything', () => expect(judge(good(), want)).toEqual([]));
  const doctored: [string, (o: ReturnType<typeof good>) => void, RegExp][] = [
    ['the IDE remounted', (o) => { o.cs.sameIde = false; }, /remounted the IDE/],
    ['the input was lost', (o) => { o.cs.inputs = { key: '31', keys: '[2,3]' }; }, /changed the input/],
    ['the step was lost', (o) => { o.en.step = 0; }, /moved the execution/],
    ['the mode was lost', (o) => { o.cs.mode = 'run'; }, /moved the execution/],
    ['the result was lost', (o) => { o.cs.fresh = 'none'; }, /lost the result/],
    ['another algorithm', (o) => { o.cs.algorithm = 'quicksort'; }, /changed the algorithm/],
    ['an English fallback under Czech', (o) => { o.cs.text = `${want.cs.title} ${want.en.summary}`; }, /fallback, not a translation/],
    ['the wrong lang attribute', (o) => { o.cs.lang = 'en'; }, /says lang="en"/],
    ['the English title under Czech', (o) => { o.cs.title = want.en.title; }, /title is "Binary search"/],
    ['the wrong document', (o) => { o.cs.file = 'algorithms/binary-search/README.md'; }, /IDE shows algorithms\/binary-search\/README.md/],
    ['the switch marks the old language', (o) => { o.cs.pressed = 'en'; }, /marks en as the language/],
    ['the URL forgets the language', (o) => { o.cs.hash = '#/ide/binary-search?mode=step&step=2'; }, /does not hold the language/],
    ['the deep link opened Czech', (o) => { o.deep.lang = 'cs'; }, /lang=en opened cs/],
    ['no run before the switch', (o) => { o.before.fresh = 'false'; }, /not a fresh run at probe 2/],
    ['a language link that remounted', (o) => { o.viaUrl.sameIde = false; }, /a link naming lang=cs inside the IDE/],
    ['a language link that lost the step', (o) => { o.viaUrl.step = 1; }, /a link naming lang=cs inside the IDE/],
    ['a reload lost the language', (o) => { o.reload.lang = 'en'; }, /reload of the Czech link/],
  ];
  for (const [name, plant, msg] of doctored) {
    it(`refuses ${name}`, () => {
      const o = good();
      plant(o);
      const out = judge(o, want);
      expect(out.some((m: string) => msg.test(m)), out.join(' | ')).toBe(true);
    });
  }
  it('refuses a walk that observed nothing', () => expect(judge({}, want).length).toBeGreaterThan(10));
});

describe('the section', () => {
  it('gives every package a page of its own, so a crashed tab is one finding and the rest are still judged', async () => {
    const ids = ['binary-search', 'heapsort', 'quicksort'];
    const opened: string[] = [], closed: string[] = [], failed: string[] = [], judged: string[] = [];
    const page = async (_: unknown, label: string) => {
      const id = label.split(' ').pop()!;
      opened.push(id);
      return {
        addInitScript: async () => undefined,
        goto: async () => { if (id === 'heapsort') throw new Error('page.goto: Page crashed\nmore'); },
        waitForFunction: async () => undefined, waitForSelector: async () => undefined,
        evaluate: async () => 0, close: async () => { closed.push(id); },
      };
    };
    const done = await auditI18n({
      context: {}, base: '/', label: 'dark 390px', page, theme: 'dark', width: 390, ids, shots: null,
      fail: (where: string, what: string) => failed.push(`${where}: ${what}`), log: () => undefined,
      axe: async (_: unknown, where: string) => { judged.push(where); }, overflow: async () => undefined,
    });
    expect(done).toEqual(ids);
    expect(opened).toEqual(ids);
    expect(closed).toEqual(ids);
    expect(failed.filter((f) => f.includes('stopped'))).toEqual(['dark 390px i18n heapsort: stopped: page.goto: Page crashed']);
    expect(judged).toEqual(['dark 390px i18n binary-search cs', 'dark 390px i18n quicksort cs']);
  });
});
