// The browser gate's coverage section (scripts/audit-ui.mjs --only coverage, issue #75): the
// #/coverage page judged in a real browser against the matrix the build serves
// (capability-coverage.json, written by scripts/capability-matrix.mjs), in both themes and widths.
//   - the landing's link opens the page at the capabilities, and the sidebar links it;
//   - the page shows one row per row of the matrix, each column's count as the rows imply it, and
//     each capability row links a tool the registry serves;
//   - a column's gap count filters to exactly the rows with a gap there, in the URL;
//   - a gap cell opens its evidence in a modal with the column's ceiling reason, and Escape closes
//     it; a deep link opens a holding cell with its evidence, and its Close link closes it;
//   - leaving the page empties it; axe and overflow pass on the page and on the open modal.

/** The rows with a gap in `col`, in the matrix's order. */
const gapRows = (m, col) => m.rows.filter((r) => r.cells[col]?.ok === false).map((r) => r.id);

export async function auditCapabilityCoverage({ context, base, label, page, fail, axe, overflow, log, model, desktop }) {
  const where = `${label} coverage`;
  const p = await page(context, where);
  const tools = new Set(model.capabilities.map((c) => c.id.replaceAll('.', '_')));
  const ids = (sel) => p.locator(sel).evaluateAll((els) => els.map((e) => e.getAttribute('data-coverage-row')));
  try {
    const m = await (await fetch(`${base}capability-coverage.json`)).json();
    // the landing links the page at the capabilities
    await p.goto(base, { waitUntil: 'load' });
    await p.locator('[data-coverage-link]').evaluate((a) => a.click());
    await p.waitForSelector('[data-coverage-view]');
    if (!p.url().endsWith('#/coverage?kind=capability')) fail(where, `the landing link opened ${p.url()}`);
    const caps = m.rows.filter((r) => r.kind === 'capability').map((r) => r.id);
    if (JSON.stringify(await ids('[data-coverage-row]')) !== JSON.stringify(caps)) fail(where, 'the capabilities view does not show exactly the capability rows');
    if (desktop && !(await p.locator('[data-nav-coverage]').isVisible())) fail(where, 'the sidebar does not link the page');

    // the whole matrix: every row, and each column counted as the rows imply
    await p.locator('[data-coverage-kind-filter]').first().click();
    await p.waitForFunction((n) => document.querySelectorAll('[data-coverage-row]').length === n, m.rows.length)
      .catch(() => fail(where, `the page does not show the matrix's ${m.rows.length} rows`));
    for (const col of Object.keys(m.columns)) {
      const judged = m.rows.filter((r) => r.cells[col].ok !== null).length;
      const want = `${judged - gapRows(m, col).length} of ${judged}`;
      const text = (await p.locator(`[data-coverage-held="${col}"]`).textContent())?.trim();
      if (text !== want) fail(where, `column ${col} says "${text}", the rows imply "${want}"`);
    }
    for (const h of await p.locator('[data-coverage-row] th a[href^="#/mcp"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
      if (!tools.has(new URLSearchParams(h.split('?')[1]).get('tool'))) fail(where, `a row links a tool the registry does not serve: ${h}`);
    }
    await axe(p, `${where} page`);
    await overflow(p, `${where} page`);

    // a column's gaps, as a filter in the URL
    const col = Object.keys(m.columns).find((c) => gapRows(m, c).length);
    await p.locator(`a[data-coverage-gaps="${col}"]`).click();
    await p.waitForFunction((n) => document.querySelectorAll('[data-coverage-row]').length === n, gapRows(m, col).length)
      .catch(() => fail(where, `the gaps of ${col} do not show its ${gapRows(m, col).length} rows`));
    if (JSON.stringify(await ids('[data-coverage-row]')) !== JSON.stringify(gapRows(m, col))) fail(where, `the gaps of ${col} are not the rows with a gap there`);
    if (!p.url().endsWith(`#/coverage?gaps=${encodeURIComponent(col)}`)) fail(where, `the gap filter is not in the URL: ${p.url()}`);

    // a gap cell opens its evidence; Escape closes it and keeps the filter
    const row = gapRows(m, col)[0];
    await p.locator(`[data-coverage-cell="${row} ${col}"]`).click();
    await p.waitForSelector('[data-coverage-modal] [data-coverage-verdict="gap"]').catch(() => fail(where, `the cell ${row} ${col} does not open as a gap`));
    if (!(await p.locator('[data-coverage-modal]').textContent())?.includes(m.ceilings[col].reason)) fail(where, 'an open gap does not say why the column still has gaps');
    await axe(p, `${where} modal`);
    await p.keyboard.press('Escape');
    await p.waitForSelector('[data-coverage-modal]', { state: 'detached' }).catch(() => fail(where, 'Escape does not close the cell'));
    if (!p.url().endsWith(`#/coverage?gaps=${encodeURIComponent(col)}`)) fail(where, `Escape left ${p.url()}`);

    // a deep link opens a holding cell with its evidence; Close closes it
    const held = m.rows.find((r) => Object.values(r.cells).some((c) => c.ok && c.evidence?.length && c.note));
    const [hc, cell] = Object.entries(held.cells).find(([, c]) => c.ok && c.evidence?.length && c.note);
    await p.goto(`${base}#/coverage?row=${encodeURIComponent(held.id)}&col=${encodeURIComponent(hc)}`, { waitUntil: 'load' });
    await p.waitForSelector('[data-coverage-modal] [data-coverage-verdict="holds"]').catch(() => fail(where, `the deep link to ${held.id} ${hc} does not open it`));
    const links = await p.locator('[data-coverage-evidence] a').evaluateAll((as) => as.map((a) => a.textContent));
    if (JSON.stringify(links) !== JSON.stringify(cell.evidence)) fail(where, `${held.id} ${hc} shows ${links.length} evidence link(s), not ${cell.evidence.length}`);
    if ((await p.locator('[data-coverage-note]').textContent()) !== cell.note) fail(where, `${held.id} ${hc} does not show its note`);
    await p.locator('[data-coverage-close]').click();
    await p.waitForSelector('[data-coverage-modal]', { state: 'detached' }).catch(() => fail(where, 'Close does not close the cell'));

    // leaving the page empties it
    await p.evaluate(() => { location.hash = '#/collection'; });
    await p.waitForFunction(() => !document.querySelector('[data-coverage-view]')).catch(() => fail(where, 'the page stays mounted after leaving it'));
    log(`${where}: ${m.rows.length} row(s), ${Object.keys(m.columns).length} column(s), the gaps of ${col}`);
  } finally {
    await p.close();
  }
}
