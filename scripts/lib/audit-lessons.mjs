// The browser gate's look at the Academy's derived lessons (src/livebook/lessons.ts): the index shows
// a card for every lesson the build derived, the search narrows them and says so when nothing
// matches, an exercise's link opens the editor with the change already made and the judge names a
// property the lesson says it breaks, a second link replaces the first exercise, and a reader's own
// draft is never replaced by a link. Returns the findings; an empty list is a pass.

const count = (p, s) => p.locator(s).count();

/** @param {{ page: import('playwright').Page, base: string, lessons: { id: string, exercises: { id: string, prompt: string, breaks: string[] }[] }[], timeout?: number, shots?: string, axe?: (p: import('playwright').Page, where: string) => Promise<void> }} o */
export async function auditLessons({ page: p, base, lessons, timeout = 60000, shots = '', axe }) {
  const found = [];
  const fail = (m) => found.push(m);
  await p.goto(`${base}#/book`, { waitUntil: 'load' });
  await p.waitForSelector('[data-lesson]', { timeout });
  const first = await count(p, '[data-lesson]');
  await p.click('[data-lessons-all]');
  const all = await count(p, '[data-lesson]');
  if (all !== lessons.length) fail(`the index shows ${all} lessons of ${lessons.length}`);
  if (first >= all) fail(`the index opens with all ${first} lessons`);
  const links = await p.$$eval('[data-exercise-link]', (as) => as.map((a) => a.dataset.exerciseLink));
  const want = lessons.flatMap((l) => l.exercises.map((x) => `${l.id}/${x.id}`));
  for (const x of want) if (!links.includes(x)) fail(`exercise ${x} has no link`);

  await p.fill('#lesson-search', 'dijkstra');
  if (!(await count(p, '[data-lesson="dijkstra"]')) || (await count(p, '[data-lesson]')) >= all) fail('the search does not narrow the lessons');
  await p.locator('[data-lesson-exercises="dijkstra"] summary').click();
  if (shots) await p.screenshot({ path: `${shots}/lessons.png` });
  if (axe) await axe(p, 'lessons');
  await p.fill('#lesson-search', 'no-lesson-says-this');
  if (await count(p, '[data-lesson]') || !/No lesson/.test(await p.textContent('[data-lesson-count]'))) fail('an empty search says nothing');

  // two broken variants of one lesson, one after the other, each as its link opens it
  const lesson = lessons.find((l) => l.exercises.filter((x) => x.breaks.length).length > 1);
  if (!lesson) return [...found, 'no lesson has two exercises that break a property'];
  for (const x of lesson.exercises.filter((e) => e.breaks.length).slice(0, 2)) {
    await p.goto('about:blank');
    await p.goto(`${base}#/ide/${lesson.id}?ex=${x.id}`, { waitUntil: 'load' });
    await p.waitForSelector('[data-ide-contract][data-contract-ready="true"]', { timeout });
    const state = await p.getAttribute('[data-contract-exercise-task]', 'data-contract-exercise-task');
    if (state !== x.id) { fail(`${lesson.id}?ex=${x.id} opened as '${state}'`); continue; }
    if (!(await p.textContent('[data-contract-exercise-task]')).startsWith(x.prompt)) fail(`${lesson.id}?ex=${x.id} does not say what to do`);
    if (!(await p.getAttribute('.cm-content', 'aria-label'))?.endsWith('algorithm.rhai')) fail(`${lesson.id}?ex=${x.id} does not show the script it changed`);
    if (!(await p.locator('[data-contract-exercise-task]').isVisible())) fail(`${lesson.id}?ex=${x.id}: the task is not visible`);
    if (shots) await p.screenshot({ path: `${shots}/exercise-${x.id}-open.png` });
    await p.click('[data-contract-run]');
    await p.waitForSelector('[data-contract-fresh="true"]', { timeout }).catch(() => undefined);
    const verdict = await p.textContent('[data-contract-verdict]');
    if (!x.breaks.some((b) => verdict.includes(b))) fail(`${lesson.id}?ex=${x.id}: the judge names none of ${x.breaks.join(', ')}: ${verdict}`);
    if (shots) await p.screenshot({ path: `${shots}/exercise-${x.id}.png` });
  }
  // the longest badge, of the unedited script, stays inside the panel
  await p.click('[data-contract-discard]');
  await p.click('[data-contract-run]');
  await p.waitForSelector('[data-ide-contract][data-contract-fresh="true"]', { timeout }).catch(() => fail('the unedited script does not run'));
  const cut = await p.$$eval('[data-epistemic] > *', (bs) => bs.filter((b) => b.getBoundingClientRect().right > b.closest('[data-ide-contract]').getBoundingClientRect().right).map((b) => b.textContent));
  for (const text of cut) fail(`the badge '${text}' runs past the panel`);
  await p.goto('about:blank');
  await p.goto(`${base}#/ide/${lesson.id}?ex=no-such-exercise`, { waitUntil: 'load' });
  await p.waitForSelector('[data-contract-exercise-task="unknown"]', { timeout }).catch(() => fail('an unknown exercise is not named as one'));

  // the reader's own edit stays when a link asks for an exercise
  await p.click('[data-contract-reset]');
  await p.locator('[data-ide-editor] .cm-content').focus();
  await p.keyboard.press('ControlOrMeta+Home');
  await p.keyboard.type('// mine\n');
  await p.waitForTimeout(900);
  await p.goto('about:blank');
  await p.goto(`${base}#/ide/${lesson.id}?ex=${lesson.exercises[0].id}`, { waitUntil: 'load' });
  await p.waitForSelector('[data-contract-exercise-task="kept-draft"]', { timeout }).catch(() => fail('a link replaced the reader\'s own draft'));
  await p.click('[data-contract-discard]').catch(() => undefined);
  return found;
}
