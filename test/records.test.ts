// The repository's own documents as pages (korczis/algoglyph#55): which file has a page and where, what the
// page holds, and that a name and a link lead to it from every surface that renders a document.
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nameIndex, REPO, resolveDocLink } from '../src/ide/links';
import { recordHref } from '../src/ide/records';
import { docNames } from '../scripts/lib/audit-docs.mjs';
// @ts-expect-error a build script
import { fromApp, namesIn, pageNames, recordsOf } from '../scripts/lib/page-names.mjs';
// @ts-expect-error a build script
import { markdown } from '../scripts/lib/papers-html.mjs';
// @ts-expect-error a build script
import { pictureFindings, plain, recordFiles, recordPage, records, recordsIndex, SAID } from '../scripts/lib/records.mjs';
// @ts-expect-error a build script
import { alikeOf, judgeTwins } from '../scripts/lib/site-twins.mjs';
// @ts-expect-error a build script
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error a build script
import { privateDrawing, privateLines } from '../scripts/lib/private-text.mjs';

interface Rec { file: string; kind: 'adr' | 'rule' | 'doc'; title: string; text: string; path: string; id: string; description: string }
const all = records(process.cwd()) as Rec[];
const sources = recordsOf(process.cwd());
const { model } = loadCatalogue(process.cwd(), { code: false });
const entries = [{ id: 'heapsort', title: 'Heapsort', status: 'live' }];
const site = { names: pageNames({ en: namesIn('en', [{ entries }], sources), cs: namesIn('cs', [{ entries }], sources) }), diagrams: 'assets/d.js' };
const made = (r: Partial<Rec>, lang = 'en') => recordPage({ kind: 'doc', file: 'docs/x/y.md', path: 'docs/x/y/', title: 'T', id: '', description: 'D', text: '', ...r }, 'a.css', lang, site) as { html: string; images: string[] };
const hrefs = (html: string) => [...html.slice(html.indexOf('data-record-text')).matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]);

describe('which file has a page', () => {
  it('an ADR, a project rule and a document of docs/, and no other', () => {
    expect(['.ai/repo/adrs/0019-x-y.md', '.ai/repo/rules/project/no-python.v1.md', 'docs/ARCHITECTURE.md', 'docs/design/flow/README.md', 'docs/rfc/0001-a.md'].map(recordHref))
      .toEqual(['./docs/adr/0019/', './docs/rules/no-python/', './docs/architecture/', './docs/design/flow/', './docs/rfc/0001-a/']);
    expect(['.ai/repo/adrs/README.md', '.ai/repo/rules/project/README.md', 'README.md', 'docs/x.svg', 'algorithms/quicksort/README.md'].map(recordHref)).toEqual([null, null, null, null, null]);
  });

  it('every one found has a title, a description and an address of its own', () => {
    expect(new Set(all.map((r) => r.path)).size).toBe(all.length);
    expect(all.filter((r) => !r.title || !r.description || r.description.length > 300)).toEqual([]);
    for (const kind of ['adr', 'rule']) expect(all.filter((r) => r.kind === kind).length).toBe(sources[`${kind}s`].length);
    expect(all.some((r) => r.kind === 'doc')).toBe(true);
  });
});

describe('what a document\'s page may not say', () => {
  it('every private form the review listed is refused, written plainly or encoded', () => {
    const j = (...x: string[]) => x.join('');
    const forms: [string, string][] = [
      [j('on host.lo', 'cal.'), 'mDNS host'], [j('http://state.lo', 'cal:80/'), 'mDNS host'], [j('ssh store.lo', 'cal'), 'mDNS host'],
      [j('fd', '00::1'), 'private IPv6'], [j('fd', '12:3456:789a::1'), 'private IPv6'], [j('[fe', '80::1]:80'), 'private IPv6'], [j('169.', '254.10.20'), 'private IPv4'], [j('10.', '0.0.0/24'), 'private IPv4'],
      [j('a4:83:', 'e7:12:34:56'), 'MAC address'], [j('A4-83-', 'E7-12-34-56'), 'MAC address'],
      [j('C:', '\\Users\\x'), 'home folder'], [j('see /ro', 'ot/ there'), 'home folder'], [j('/var/ho', 'me/x'), 'home folder'],
      [j('/private/', 'tmp/x'), 'folder of a machine'], [j('/Vol', 'umes/disk'), 'folder of a machine'], [j('$HO', 'ME/dev'), 'folder under ~'], [j('${HO', 'ME}/dev'), 'folder under ~'], [j('~', 'x/dev'), 'folder under ~'],
      [j('%2FUs', 'ers%2Fme%2Fx'), 'home folder'], [j('&#47;ho', 'me&#x2F;me'), 'home folder'], [j('&sol;Us', 'ers&sol;me'), 'home folder'], [j('%252Fho', 'me%252Fme'), 'home folder'], [j('box&#46;lo', 'cal'), 'mDNS host'],
    ];
    for (const [text, kind] of forms) expect(privateLines(`fine\n${text}`), text).toEqual([`2: ${kind}`]);
  });

  it('code, a standard\'s range, a version and a program\'s own folder are no private form', () => {
    for (const fine of ['this.timer', 'performance.timer', 'session.service', 'state.local', 'store.local', 'state.local.', '10.0.0.0/8', '192.168.0.0/16 and fd00::/8', 'version 10.1.2.3', 'v10.1.2.3', '~/.cargo/config.toml', '$HOME/.cargo/bin',
      'ff:ff:ff:ff:ff:ff', '00:00:5e:00:53:01', 'std::fd::x', '12:30:45', '50%2F50', 'a &amp; b', '~n/2']) expect(privateLines(fine), fine).toEqual([]);
  });

  it('a picture a page shows is read too, its text and not its shapes', () => {
    const root = mkdtempSync(join(tmpdir(), 'picture-'));
    const svg = (words: string) => `<svg>\n<path d="M${[10, 1, 2, 3].join('.')} 4"/><text>${words}</text></svg>`;
    writeFileSync(join(root, 'a.svg'), svg('/Us' + 'ers/me/x'));
    writeFileSync(join(root, 'b.svg'), svg('a box'));
    writeFileSync(join(root, 'c.png'), '/Us' + 'ers/me/x');
    expect(privateDrawing(svg('a box'))).toEqual([]);
    expect(pictureFindings(root, ['a.svg', 'b.svg', 'c.png'])).toEqual(['a.svg:2: home folder']);
    rmSync(root, { recursive: true });
  });

  // put together here, so this file holds none of them itself
  const planted: [string, string][] = [['/ho' + 'me/runner/x', 'home folder'], ['/Us' + 'ers/me/x', 'home folder'], ['see ~' + '/dev/ there', 'folder under ~'], ['actions.' + 'runner.a-b.c', 'service unit'],
    ['the unit box.ser' + 'vice', 'service unit'], [['192', '168', '1', '2'].join('.'), 'private IPv4'], ['ssh box.lo' + 'cal', 'mDNS host'], ['box.tail1.ts' + '.net', 'tailnet host']];

  it('each private form is refused, by file, line and kind and never by its value, and no document has one', () => {
    for (const [text, kind] of planted) expect(privateLines(`fine\n${text}`), kind).toEqual([`2: ${kind}`]);
    for (const fine of ['~/.config/algoglyph/private-terms', '${XDG_DATA_HOME:-~/.local/share}/algoglyph/', 'https://example.org/home/page', 'docs/Users/x', '127.0.0.1', 'src/home/x.ts', 'a service.']) expect(privateLines(fine), fine).toEqual([]);
    const root = mkdtempSync(join(tmpdir(), 'records-'));
    mkdirSync(join(root, 'docs'));
    for (const [text, kind] of planted) {
      writeFileSync(join(root, 'docs/a.md'), `# A\n\n${text}\n`);
      const said = (() => { try { records(root, ['docs/a.md']); return ''; } catch (e) { return (e as Error).message; } })();
      expect(said).toContain(`docs/a.md:3: ${kind}`);
      expect(said).not.toContain(text);
    }
    rmSync(root, { recursive: true });
  });

  it('a description says what was decided: no prompt, no session, no opening of a quotation', () => {
    expect(all.filter((r) => /verbatim|AskUserQuestion|session [0-9a-f]{8}|:$|\*\*/i.test(r.description)).map((r) => [r.id || r.file, r.description])).toEqual([]);
    expect(all.find((r) => r.id === 'ADR 0002')!.description).toMatch(/^The repository is public at/);
    expect(all.find((r) => r.id === 'ADR 0037')!.description).toMatch(/^Both plates use MoveNet/);
  });

  it('a star that is no mark stays a star', () => {
    expect(plain('**Dijkstra** against A*: *predict* A* and `a/*/b`, [see](x) **`c*` too**')).toBe('Dijkstra against A*: predict A* and a/*/b, see c* too');
    const rule = all.find((r) => r.id === 'project.catalogue-integrity')!;
    expect(recordPage(rule, 'a.css', 'en', site).html).toContain('MC-*/IC-*/IR-*');
    // emphasis that begins or ends inside a word or a path is a glob whose stars were eaten
    const eaten = all.flatMap((r) => [...(recordPage(r, 'a.css', 'en', site).html as string).replace(/<(pre|code)[\s\S]*?<\/\1>/g, '').matchAll(/.{0,20}(?:[\w/-]<(?:em|strong)>|<\/(?:em|strong)>[\w/]|<(?:em|strong)>\/).{0,40}/g)].map((m) => `${r.file}: ${m[0]}`));
    expect(eaten).toEqual([]);
  });
});

describe('a link of the site to a document', () => {
  const files = [...readdirSync('src', { recursive: true }).map((f) => `src/${f}`).filter((f) => f.endsWith('.ts')), 'index.html'];
  const text = files.map((f) => [f, readFileSync(f, 'utf8')] as const);

  it('leads to its page, never to the file on GitHub', () => {
    const away = text.flatMap(([f, s]) => [...s.matchAll(/blob\/main\/([^'"`#\s]+)/g)].filter((m) => recordHref(m[1])).map((m) => `${f}: ${m[1]}`));
    expect(away).toEqual([]);
    expect(resolveDocLink(`${REPO}docs/ARCHITECTURE.md#offline`, 'README.md')).toEqual({ href: './docs/architecture/#offline', external: false });
    expect(resolveDocLink(`${REPO}src/main.ts`, 'README.md')).toEqual({ href: `${REPO}src/main.ts`, external: true });
  });

  it('names a page that is there and a heading it has', () => {
    const named = text.flatMap(([f, s]) => [...s.matchAll(/['"/](docs\/(?:architecture|capability-coverage|adr\/\d+|rules\/[\w-]+)\/)(?:#([\w-]+))?['"]/g)].map((m) => ({ f, path: m[1], id: m[2] })));
    expect(named.length).toBeGreaterThan(5);
    for (const { f, path, id } of named) {
      const r = all.find((x) => x.path === path);
      expect(r, `${f}: ${path}`).toBeTruthy();
      if (id) expect(recordPage(r, 'a.css', 'en', site).html, `${f}: ${path}#${id}`).toContain(`id="${id}"`);
    }
  });
});

describe('a document\'s page', () => {
  it('has the head of a page, its facts, and its contents as links to its headings', () => {
    const adr = all.find((r) => r.id === 'ADR 0019')!;
    const { html } = recordPage(adr, 'a.css', 'en', site) as { html: string };
    expect(html).toContain('<link rel="canonical" href="https://korczis.github.io/algoglyph/docs/adr/0019/">');
    expect(html).toContain('hreflang="cs" href="https://korczis.github.io/algoglyph/cs/docs/adr/0019/"');
    for (const s of ['>ADR 0019</span>', '>accepted</span>', '>2026-12-09</span>', 'href="#context">Context</a>', '<h2 id="context"', `href="${REPO}${adr.file}"`]) expect(html).toContain(s);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it('in Czech the frame is Czech and the text is marked as English', () => {
    const { html } = recordPage(all.find((r) => r.id === 'project.no-python')!, 'a.css', 'cs', site) as { html: string };
    for (const s of ['<html lang="cs"', SAID.cs.english, '>závazné</span>', '>verze 1</span>', 'data-record-text lang="en"', '<li aria-current="page" lang="en">']) expect(html).toContain(s);
    expect(Object.keys(SAID.cs)).toEqual(Object.keys(SAID.en));
    expect(Object.keys(SAID.cs.is)).toEqual(Object.keys(SAID.en.is));
    expect(made({ text: '```rhai\nlet x = 1;\n```' }, 'cs').html).toContain('title="Zkopírovat kód"');
  });

  it('a rule\'s sections stand below the title of its page, and what it asks for opens it', () => {
    const { html } = recordPage(all.find((r) => r.id === 'project.no-python')!, 'a.css', 'en', site) as { html: string };
    expect(html).toContain('<h2 id="rationale"');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.indexOf('Write new tooling as')).toBeGreaterThan(0);
  });

  it('names and links lead to pages of the site from where the page lies, and never to itself', () => {
    const text = 'Heapsort, ADR 0019 and `project.no-python`; [a](ARCHITECTURE.md#offline), [b](../src/main.ts), [c](https://korczis.github.io/algoglyph/#/p/heapsort), [d](#e).';
    const at = { file: 'docs/y.md', path: 'docs/y/', text };
    expect(hrefs(made(at).html).slice(0, 7)).toEqual(['../../#/p/heapsort', '../../docs/adr/0019/', '../../docs/rules/no-python/', '../../docs/architecture/#offline', `${REPO}src/main.ts`, '../../#/p/heapsort', '#e']);
    expect(hrefs(made(at, 'cs').html).slice(0, 4)).toEqual(['../../../cs/#/p/heapsort', '../../../cs/docs/adr/0019/', '../../../cs/docs/rules/no-python/', '../../../cs/docs/architecture/#offline']);
    expect(made({ text: 'As ADR 0019 says.', path: 'docs/adr/0019/' }).html).not.toContain('data-name-link');
  });

  it('a diagram is drawn, a formula is set, and a picture of the repository comes along', () => {
    const r = made({ text: '```mermaid\nflowchart LR\n  a --> b\n```\n\n```math\n1 < 2\n```\n\nOne is less.\n\n![m](../p.svg) ![n](https://x.y/z.png)' });
    expect(r.html).toContain('data-mermaid="pending"');
    expect(r.html).toContain('<script type="module" src="../../../assets/d.js">');
    expect(r.html).toContain('<math');
    expect(r.images).toEqual(['docs/p.svg']);
    expect(r.html).toContain('src="../../../docs/p.svg" alt="m"');
    expect(r.html).toContain('src="https://x.y/z.png"');
  });
});

describe('the whole of it', () => {
  it('a Czech page says in its head that its document is in English', () => {
    const { files } = recordFiles(all, 'a.css', ['en', 'cs'], site) as { files: Record<string, string> };
    const { held, met } = judgeTwins(new Map(Object.entries(files)), 'cs/', alikeOf('.', 'cs', model)) as { held: number; met: { file: string; text: string }[] };
    expect(held).toBe(all.length + 1);
    expect(met.map((x) => `${x.file}: ${x.text}`)).toEqual([]);
    const html = files['cs/docs/adr/0019/index.html'];
    const title = all.find((r) => r.id === 'ADR 0019')!.title;
    expect(html).toContain(`${title} (anglicky) · algoglyph</title>`);
    expect(html).toContain(`<li aria-current="page" lang="en">${title}</li>`);
    expect(files['docs/adr/0019/index.html']).not.toContain('anglicky');
  });

  it('two files with one address stop the build, both named', () => {
    const twice = [all[0], { ...all[1], path: all[0].path }];
    expect(() => recordFiles(twice, 'a.css', ['en'], site)).toThrow(`${all[0].path}: ${all[0].file} and ${all[1].file} have one address`);
  });

  it('every document has a page in both languages, listed by the index of its language', () => {
    const { files, images } = recordFiles(all, 'a.css', ['en', 'cs'], site) as { files: Record<string, string>; images: string[] };
    expect(Object.keys(files)).toHaveLength(2 * (all.length + 1));
    for (const r of all) {
      expect(files['docs/index.html']).toContain(`href="../${r.path}"`);
      expect(files['cs/docs/index.html']).toContain(`href="../../cs/${r.path}"`);
      expect(files[`cs/${r.path}index.html`]).toBeTruthy();
    }
    expect(images.every((i) => existsSync(i))).toBe(true);
    expect(recordsIndex(all, 'a.css', 'cs')).toContain(SAID.cs.lead);
  });

  it('the app, the papers and the judge name the same page', () => {
    const own = nameIndex({ ...sources, entries: [], tools: [] });
    const judged = docNames({ ...sources, entries: [], tools: [] }) as { text: string; href: string }[];
    expect(own.map((n) => [n.text, n.href])).toEqual(judged.map((n) => [n.text, n.href]));
    expect(own.every((n) => n.href.startsWith('./docs/'))).toBe(true);
    // a record without a page keeps the file
    expect(nameIndex({ entries: [], tools: [], adrs: [{ n: '1', title: 't', path: 'x/1.md' }], rules: [{ id: 'r', title: 't', path: 'x/r.md' }] }).map((n) => n.href)).toEqual([`${REPO}x/1.md`, `${REPO}x/r.md`]);
    expect(resolveDocLink('../../.ai/repo/adrs/0041-a.md', 'content/blog/p.md')).toEqual({ href: './docs/adr/0041/', external: false });
    expect(markdown('[a](../../docs/ARCHITECTURE.md#offline)', { up: '../../', from: 'content/blog/p.md', app: '../../cs/' })).toContain('href="../../cs/docs/architecture/#offline"');
    expect([fromApp('../', '#/p/heapsort'), fromApp('../', './docs/'), fromApp('../', 'https://e.org')]).toEqual(['../#/p/heapsort', '../docs/', 'https://e.org']);
  });
});
