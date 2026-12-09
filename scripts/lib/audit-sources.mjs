// The browser gate's sources section (scripts/audit-ui.mjs --only sources, ADR 0028): the Sources
// page judged in a real browser against the catalogue, in both themes and both widths.
//   - #/sources lists one card per cited work and the sidebar links it, with the work count;
//   - an inventoried work's page shows every chapter, each with the counts the inventory implies,
//     every inventory row as a row whose entry link opens that entry; the lifecycle and chapter
//     filters are in the URL and narrow the rows exactly;
//   - every link the page shows resolves: an entry, a lab, an MCP tool or a work of the catalogue;
//   - an entry page lists its citations as links back to the work, at the chapter they name;
//   - axe and overflow pass on the list and on the work's page.
import { citationRef } from './inventory.mjs';

const enc = encodeURIComponent;

/** The works with an inventory, the first one with a cross-check of every row. */
export async function auditSources({ context, base, label, page, fail, axe, overflow, log, model, desktop }) {
  const where = `${label} sources`;
  const p = await page(context, where);
  const entries = new Map(model.entries.map((e) => [e.id, e]));
  const labs = new Set(model.labs.map((l) => l.id));
  const tools = new Set(model.capabilities.map((c) => c.id.replaceAll('.', '_')));
  const works = new Set(model.sources.map((s) => s.id));
  try {
    await p.goto(`${base}#/sources`, { waitUntil: 'load' });
    await p.waitForSelector('[data-sources-list]');
    const cards = await p.locator('[data-source-card]').count();
    const cited = new Set(model.entries.flatMap((e) => e.sources.map((s) => s.id)));
    for (const i of model.inventories ?? []) cited.add(i.source);
    if (cards !== cited.size) fail(where, `${cards} source card(s), the catalogue cites ${cited.size} work(s)`);
    if (desktop) {
      const n = await p.locator('[data-nav-sources] span').last().textContent();
      if (Number(n) !== cited.size) fail(where, `the sidebar says ${n} source(s), not ${cited.size}`);
    }
    await axe(p, `${where} list`);
    await overflow(p, `${where} list`);

    for (const inv of model.inventories ?? []) {
      const at = `${where} ${inv.source}`;
      await p.click(`[data-source-card="${inv.source}"]`);
      await p.waitForSelector(`[data-source-page="${inv.source}"]`);
      const chapters = await p.locator('[data-chapter]').count();
      if (chapters !== inv.chapters.length) fail(at, `${chapters} chapter(s), the inventory has ${inv.chapters.length}`);
      const rows = await p.locator('[data-algorithm]').count();
      const want = inv.chapters.reduce((n, c) => n + c.algorithms.length, 0);
      if (rows !== want) fail(at, `${rows} row(s), the inventory has ${want}`);
      for (const c of inv.chapters) {
        const ids = [...new Set(c.algorithms.map((a) => a.entry))];
        const live = ids.filter((id) => entries.get(id)?.status === 'live').length;
        const text = await p.locator(`[data-coverage="${c.n}"]`).textContent();
        const expect = `${ids.length} algorithm${ids.length === 1 ? '' : 's'}: ${live} live, ${ids.length - live} planned`;
        if (text?.trim() !== expect) fail(at, `chapter ${c.n} says "${text}", the inventory implies "${expect}"`);
      }
      // every link the page shows resolves
      const hrefs = await p.locator('[data-source-page] a[href^="#/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      for (const h of new Set(hrefs)) {
        const [path, query = ''] = h.slice(2).split('?');
        const [kind, id] = path.split('/');
        const ok = kind === 'p' ? entries.has(id)
          : kind === 'lab' ? labs.has(id)
            : kind === 'mcp' ? tools.has(new URLSearchParams(query).get('tool'))
              : kind === 'sources' ? !id || works.has(decodeURIComponent(id))
                : kind === 'collection';
        if (!ok) fail(at, `a link does not resolve: ${h}`);
      }
      // the filters live in the URL
      const first = inv.chapters[0];
      await p.goto(`${base}#/sources/${enc(inv.source)}?chapter=${first.n}&status=planned`, { waitUntil: 'load' });
      await p.waitForSelector(`[data-chapter="${first.n}"]`);
      const shown = await p.locator('[data-algorithm]').evaluateAll((trs) => trs.map((t) => t.getAttribute('data-algorithm')));
      const planned = first.algorithms.filter((a) => entries.get(a.entry)?.status === 'planned').map((a) => a.entry);
      if (JSON.stringify(shown) !== JSON.stringify(planned)) fail(at, `chapter ${first.n} planned shows ${shown.length} row(s), not ${planned.length}`);
      if ((await p.locator('[data-chapter]').count()) !== 1) fail(at, 'the chapter filter shows more than one chapter');
      await axe(p, `${at} page`);
      await overflow(p, `${at} page`);

      // an entry page cites the work, at the chapter, and the link leads back
      const a = first.algorithms[0];
      const ref = citationRef(first.n, a);
      await p.goto(`${base}#/p/${a.entry}`, { waitUntil: 'load' });
      const link = p.locator(`[data-citation-link][href="#/sources/${enc(inv.source)}?chapter=${first.n}"]`).first();
      await link.waitFor({ state: 'attached' }).catch(() => fail(at, `${a.entry} has no citation link to chapter ${first.n}`));
      const cite = await p.locator('[data-citation]').filter({ hasText: ref.replace(/^Ch\. \d+, /, '') }).count();
      if (!cite) fail(at, `${a.entry} does not show "${ref}"`);
      await link.evaluate((el) => el.click());
      await p.waitForSelector(`[data-chapter="${first.n}"]`).catch(() => fail(at, 'the citation does not open its chapter'));
      log(`${at}: ${chapters} chapter(s), ${rows} row(s)`);
    }
  } finally {
    await p.close();
  }
}
