// The texts of the code in the page's language (src/core/say.ts, scripts/lib/say.mjs, ADR 0057):
// the lookup itself, how the declared texts are read from the code, and what the tables may hold.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOGUE, ENTRIES, entry, search, tellSummaries } from '../src/core/catalogue';
import { type Inputs, saidInputs } from '../src/core/inputs';
import { areasOf, cut, czechNumber, english, form, holdP5, paragraphs, said, Say, setPage, verbatim } from '../src/core/say';
import { holdCanvas, loadTexts, take, turned } from '../src/core/say-page';
import { wrapLines } from '../src/core/wrap';
import { Board, drawBoard } from '../src/engines/string/board';
import { trace, type StringKernel } from '../src/engines/string/trace';
import type { PlateContext } from '../src/core/plate';
import type p5 from 'p5';
import { expectationText, setupText } from '../src/core/claims';
// @ts-expect-error a plain module without types
import { loadCatalogue } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error a plain module without types
import { heavyPlates, labTables, owners, PLATE_TEXTS_MAX, plateTables, plateWeights } from '../scripts/lib/plate-texts.mjs';
// @ts-expect-error a plain module without types
import { phases, rustTexts } from '../scripts/lib/rust-texts.mjs';
// @ts-expect-error a plain module without types
import { settled } from '../scripts/lib/settled.mjs';
// @ts-expect-error a plain module without types
import { areaFile, areaOf, catalogueDebt, catalogueTexts, costs, declared, entryProse, joined, lessonTexts, ownerOf, judgeAlike, judgeDebt, judgeDrawn, judgeJoined, judgeShown, judgeTexts, packageTexts, readDebt, readNames, readTags, readTexts, tagTexts, segments, shape, shownArea, tables, TEXTS_DIR, toolTitles, toolWords, uncounted } from '../scripts/lib/say.mjs';

afterEach(() => setPage(null));
const hard = '\u00a0';

describe('the lookup', () => {
  it('translates a text by its English and leaves its own output alone', () => {
    const say = new Say({ 'Heap size': 'Velikost haldy', same: 'same' });
    expect(say.say('Heap size')).toBe('Velikost haldy');
    expect(say.say('Velikost haldy')).toBeUndefined();
    expect(say.missing.size).toBe(0);
    expect(say.say('Pick a start', 'canvas')).toBeUndefined();
    expect([...say.missing]).toEqual([['Pick a start', 'canvas']]);
  });
  it('gives up what a pattern made of a text for the text\'s own translation, when its table comes later', () => {
    const say = new Say({ '{0} for {1} points': '{0} pro {1} bodů', 'Heap size': 'Velikost haldy' });
    const en = ' B n draws for B resamples of n points ';
    const guess = turned(say, en)!;
    expect(guess).toEqual({ en, out: ' B n draws pro B resamples of n bodů ', hit: true });
    expect(turned(say, guess.out, guess)).toBe(guess);
    say.add({ 'B n draws for B resamples of n points': 'B n losování' });
    const own = turned(say, guess.out, guess)!;
    expect(own).toEqual({ en, out: ' B n losování ', hit: true });
    expect(turned(say, own.out, own)).toEqual(own);
    expect(turned(say, own.out)).toBeUndefined(); // its own output, seen in another place
    expect(turned(say, ' ')).toBeUndefined();
    expect(turned(say, 'Pick a start')).toEqual({ en: 'Pick a start', out: 'Pick a start', hit: false });
  });
  it('says a text again once a later table knows more of its words', () => {
    const say = new Say({ '{0} for every vertex': '{0} pro každý vrchol' });
    const en = 'mean swaps for every vertex';
    const half = turned(say, en)!;
    expect(half.out).toBe('mean swaps pro každý vrchol');
    say.add({ 'mean swaps': 'průměr výměn' });
    expect(turned(say, half.out, half)!.out).toBe('průměr výměn pro každý vrchol');
  });
  it('splits a claim, a step or a series only where each name in it is known', () => {
    const say = new Say({ '{0} within ±{1}': '{0} s odchylkou do ±{1}', '{0} minus {1}': '{0} minus {1}', '{0} of {1}: {2}': '{0} z {1}: {2}', 'insert {0}': 'vložit {0}', 'expected {0}': 'očekáváno {0}',
      '{0} steps/s': '{0} {0?krok|kroky|kroků|kroku}/s', 'mean swaps per run': 'průměr výměn na běh', 'expected swaps (exact Markov chain)': 'očekávané výměny (přesný Markovův řetězec)' });
    expect(say.say('mean swaps per run minus expected swaps (exact Markov chain) within ±33')).toBe('průměr výměn na běh minus očekávané výměny (přesný Markovův řetězec) s odchylkou do ±33');
    expect(say.say('mean swaps per run minus something else within ±33')).toBeUndefined();
    expect(say.say('9 of 62: insert bbee')).toBe('9 z 62: vložit bbee');
    expect(say.say('9 of 62: a word nobody knows')).toBeUndefined();
    expect(say.say('×1 · 30.0 steps/s')).toBe('×1 · 30,0 kroků/s'); // the dot joins two texts
  });
  it('knows a label that a heading begins with a capital, and writes a number with a compound unit', () => {
    const say = new Say({ taps: 'koeficienty' });
    expect(say.say('Taps')).toBe('Koeficienty');
    expect(say.say('TAPS')).toBeUndefined();
    expect(judgeShown([{ text: 'algoglyph.union-by-rank ❯' }, { text: 'ax 0, by 1, seed 7' }, { text: 'one of them' }], { owed: [], shown: [] })).toEqual([{ text: 'one of them' }]);
    expect(say.say('164.73 mrad/s')).toBe('164,73 mrad/s');
  });
  it('puts the space of a per cent into a reading that stands alone', () => {
    const say = new Say({ 'the {0} interval': '{0} interval' });
    expect(say.say('23.5%')).toBe(`23,5${hard}%`);
    expect(say.say(`23,5${hard}%`)).toBeUndefined();
    expect(say.say('the 95% interval')).toBe('95% interval'); // the adjective
  });
  it('takes the context where a word has two translations', () => {
    const say = new Say({ Light: 'Světlý', 'Light@physics': 'Světlo' });
    expect(say.say('Light', 'dom', 'physics')).toBe('Světlo');
    expect(say.say('Light', 'dom', 'other')).toBe('Světlý');
  });
  it('takes a text for English where its place has a translation of its own, though its letters are another text\'s Czech', () => {
    const say = new Say({ Points: 'Body', Body: 'Těleso', 'Body@control': 'Těleso' });
    expect(say.say('Body')).toBeUndefined(); // the Czech of Points, already written
    expect([say.wrote('Body'), say.wrote('Body', 'control'), say.wrote('Body', 'input')]).toEqual([true, false, true]);
    expect(say.say('Body', 'dom', 'control')).toBe('Těleso');
    expect(turned(say, 'Body', undefined, 'control')).toEqual({ en: 'Body', out: 'Těleso', hit: true });
    expect(turned(say, 'Body')).toBeUndefined();
    const points = turned(say, 'Points', undefined, 'control'); // a place keeps what it wrote: read again it stays
    expect(points).toEqual({ en: 'Points', out: 'Body', hit: true });
    expect(turned(say, 'Body', points, 'control')).toBe(points);
    // both places that show a control's label say so
    expect(readFileSync('index.html', 'utf8')).toMatch(/<div class="card" data-params data-say="control">/);
    expect(readFileSync('src/ui/wing-viewer.ts', 'utf8')).toMatch(/'data-wing-param': d\.key, 'data-say': 'control'/);
  });
  it('fills in values, in Czech notation, and chooses the plural form', () => {
    const say = new Say({ '{0} steps': '{0} {0?krok|kroky|kroků|kroku}', 'a point': 'bod', 'pick {0} for {1} seconds': 'vyberte {0} na {1} s' });
    expect(['1', '2', '4', '5', '0', '1.5', '12,345', '−3'].map((n) => say.say(`${n} steps`))).toEqual(
      ['1 krok', '2 kroky', '4 kroky', '5 kroků', '0 kroků', '1,5 kroku', `12${hard}345 kroků`, '−3 kroky']);
    expect(say.say('pick a point for 2.5 seconds')).toBe('vyberte bod na 2,5 s');
    expect(say.say('pick Jan for 3 ms seconds')).toBe('vyberte Jan na 3 ms s');
  });
  it('does not take prose for a short pattern, and takes the most specific pattern', () => {
    const say = new Say({ '{0} of {1}': '{0} z {1}', '{0} of {1} steps done': 'hotovo {0} z {1} kroků' });
    expect(say.say('3 of 9')).toBe('3 z 9');
    expect(say.say('a map of the heap')).toBeUndefined();
    expect(say.say('3 of 9 steps done')).toBe('hotovo 3 z 9 kroků');
  });
  it('writes a number alone the Czech way, with its sign and unit, and leaves versions alone', () => {
    const say = new Say();
    expect(say.say('1,234.5 ms')).toBe(`1${hard}234,5 ms`);
    expect(say.say('0.25')).toBe('0,25');
    expect(say.say('±0.5 %')).toBe('±0,5 %');
    expect(say.say('12')).toBeUndefined();
    expect(say.say('1.2.3')).toBeUndefined();
    expect(czechNumber('1,000,000.25')).toBe(`1${hard}000${hard}000,25`);
  });
  it('reads a text joined with dots part by part', () => {
    const say = new Say({ Flow: 'Tok', algoglyph: 'algoglyph' });
    expect(say.say('Flow · algoglyph')).toBe('Tok · algoglyph');
    expect(say.say('Quicksort · algoglyph')).toBeUndefined();
  });
  it('knows a text once its table arrives, also where the text was asked for before', () => {
    const say = new Say();
    expect(say.say('3 rows left')).toBeUndefined();
    say.add({ '{0} rows left': 'zbývá řádků: {0}' });
    expect(say.missing.size).toBe(0);
    expect(say.say('3 rows left')).toBe('zbývá řádků: 3');
  });
  it('stays bounded when every frame says something else', () => {
    const say = new Say({ 'at {0} seconds now': 'teď v {0} s' });
    for (let i = 0; i < 9000; i++) { say.say(`at ${i} seconds now`); say.say(`word ${String.fromCharCode(97 + (i % 26))}${i.toString(36).replace(/\d/g, 'q')}${'x'.repeat(i % 90)} more`); }
    expect(say.missing.size).toBeLessThanOrEqual(4000);
    expect(say.say('at 1.5 seconds now')).toBe('teď v 1,5 s');
    say.add({});
    say.say('Křídla');
    expect(say.missing.size).toBe(0); // the page's own Czech is not missing
  });
  it('takes an arrow for no part of the text, and reads a list of values by name', () => {
    const say = new Say({ Quality: 'Kvalita', Coverage: 'Pokrytí' });
    expect(say.say('Quality ↑')).toBe('Kvalita ↑');
    expect(say.say('Quality 0.400, Coverage 0.200')).toBe('Kvalita 0,400; Pokrytí 0,200');
    expect(say.say('Quality 0.400, Colour 0.200')).toBeUndefined();
    expect(say.say('Quality, Coverage')).toBeUndefined();
  });
  it('writes a number and another in brackets the Czech way', () => {
    const say = new Say();
    expect(say.say('16,814,752 (5,248,094)')).toBe(`16${hard}814${hard}752 (5${hard}248${hard}094)`);
    expect(say.say('1,200 (3.5 %)')).toBe(`1${hard}200 (3,5${hard}%)`);
  });
  it('has Czech for every hint of what a picture takes, a key of a keyboard not a key to sort', () => {
    const { texts, same } = readTexts('.', 'cs');
    const say = new Say(Object.fromEntries([...texts].map(([k, v]: [string, { to: string }]) => [k, v.to])));
    const plates = Object.values(JSON.parse(readFileSync('catalogue/inputs.json', 'utf8')) as Record<string, Inputs>);
    const hints = new Set(plates.flatMap((i) => saidInputs(i)).flatMap((s) => [s.label, s.text]));
    expect([...hints].filter((t) => !same.has(t) && say.say(t, 'dom', 'input') === undefined)).toEqual([]);
    expect([say.say('Keys'), say.say('Keys', 'dom', 'input')]).toEqual(['Klíče', 'Klávesy']);
    expect(say.say('the arrows, with Input: Your pointer, live')).toBe('šipky, při volbě Vstup: Váš ukazatel, naživo');
    expect(readFileSync('index.html', 'utf8')).toMatch(/data-say="input" data-inputs/);
  });
  it('leaves a citation as it is cited, however long its title', () => {
    const say = new Say({ 'Reference to start from: {0}': 'Výchozí zdroj: {0}', 'Reference to start from (no origin): {0}': 'Výchozí zdroj (ne původ): {0}', 'Start from: {0}': 'Začít z: {0}', '{0}, {1}': '{0} a {1}' });
    const cited = 'Lehman and Yao, (1981), Efficient locking for concurrent operations on B-trees, ACM TODS 6(4).';
    expect(say.say(`Reference to start from: ${cited}`)).toBe(`Výchozí zdroj: ${cited}`);
    expect(say.say(`Reference to start from (no origin): ${cited}`)).toBe(`Výchozí zdroj (ne původ): ${cited}`);
    expect(say.say(`Start from: ${cited}`)).toBeUndefined();
  });
  it('takes a tick for no part of the text, and prose for no value of a hole', () => {
    const say = new Say({ 'the table holds': 'tabulka platí', '{0} between {1} and {2}': '{0} mezi {1} a {2}' });
    expect(say.say('✓ the table holds')).toBe('✓ tabulka platí');
    expect(say.say('✓ the other table')).toBeUndefined();
    expect(say.say('Kruskal between 3 and 4')).toBe('Kruskal mezi 3 a 4');
    const short = new Say({ 'Used in: {0}': 'Použito v: {0}', 'minus {0}': 'bez {0}', Maze: 'Bludiště' });
    expect(short.say('Used in: Maze')).toBe('Použito v: Bludiště');
    expect(short.say('minus Maze')).toBeUndefined();
    // forms around a name take a name of any length; joined words of prose do not
    const forms = new Say({ 'Star {0}': 'Přidat {0} do oblíbených', '{0}: {1} of {2} live': '{0}: živých {1} z {2}', '{0} {1}: holds, {2}': '{0} {1}: platí, {2}', '{0} of {1}': '{0} z {1}', Points: 'Body', tests: 'testy' });
    expect(forms.say('Star Points')).toBe('Přidat Body do oblíbených');
    expect(forms.say('The coordination of arm movements, an experimentally confirmed model: 4 of 5 live')).toBe('The coordination of arm movements, an experimentally confirmed model: živých 4 z 5');
    expect(forms.say('algoglyph.a tests: holds, 3 of 4')).toBe('algoglyph.a testy: platí, 3 z 4');
    expect(forms.say('Points of tests')).toBeUndefined();
    expect(forms.say('Points (algoglyph.dsp.points v1)')).toBe('Body (algoglyph.dsp.points v1)');
    const claim = new Say({ '{0} within ±{1}': '{0} s odchylkou do ±{1}', '{0} minus {1}': '{0} minus {1}', Settled: 'Uzavřené', Graph: 'Graf' });
    const near = new Say({ '{0} above {1}': '{0} nad {1}' });
    const between = new Say({ '{0} between {1} and {2}': '{0} mezi {1} a {2}' });
    expect(between.say('A ray trapped between two mirrors is not traced forever: it is cut, and what it adds is missing')).toBeUndefined();
    const tool = new Say({ 'Shortest path, the Rhai package': 'Nejkratší cesta, balíček Rhai' });
    expect(tool.say('Shortest path, the Rhai package (algoglyph_dijkstra)')).toBe('Nejkratší cesta, balíček Rhai (algoglyph_dijkstra)');
    expect(tool.say('Another path (algoglyph_dijkstra)')).toBeUndefined();
    expect([...tool.missing.keys()]).toEqual(['Another path']);
    expect(near.say('Rank-biased sampling above 16 keys with a linear scan')).toBeUndefined();
    expect(claim.say('Settled minus Graph within ±0.5')).toBe('Uzavřené minus Graf s odchylkou do ±0,5');
    const wide = new Say({ 'every answer checked by a proof certificate on every commit{0}; more tools have one named': 'každou odpověď ověřuje certifikát{0}' });
    expect(wide.say('every answer checked by a proof certificate on every commit; call 4 of them live here, forge an answer and see it refused; more tools have one named')).toMatch(/^každou/);
    expect(say.say('The motion is deterministic but sensitive to where it starts from: the gap between two of them and all the rest grows')).toBeUndefined();
  });
  it('tells English from Czech and from names', () => {
    expect(english('The camera is off.')).toBe(true);
    expect(english('Dijkstra')).toBe(false);
    expect(english('Kamera je vypnutá a nic neběží')).toBe(false);
  });
  it('gives a form for every number, with fewer forms than numbers', () => {
    expect(form('1.5', ['a', 'b'])).toBe('b');
    expect(form('1.5', ['a'])).toBe('a');
    expect(form('7', ['a', 'b'])).toBe('b');
  });
});

describe('short forms round a word', () => {
  it('says a refusal with its reason, and two names with what joins them', () => {
    const say = new Say({ 'refused, {0}': 'odmítnuto, {0}', 'too few frames': 'málo snímků', '{0} and {1}: {2}': '{0} a {1}: {2}', '{0} and {1}: Jaccard {2}': '{0} a {1}: Jaccard {2}' });
    expect(say.say('refused, too few frames')).toBe('odmítnuto, málo snímků');
    expect(say.say('City Courier and Valley Post: Jaccard 0.96')).toBe('City Courier a Valley Post: Jaccard 0,96');
  });
});

describe('one text after another', () => {
  it('reads a joined text part by part before a form takes it whole, and a label with its number', () => {
    const say = new Say({ 'insert {0}': 'vložit {0}', 'insert into the tree': 'vkládání do stromu', '{0} of {1}': '{0} z {1}', 'map/sort: every key': 'map/sort: každý klíč',
      'Sample mean': 'Průměr výběru', '{0} (standard error {1})': '{0} (směrodatná chyba {1})', '{0} ({1})': '{0} ({1})', '{0} (speed C = {1} a step)': '{0} (rychlost C = {1} na krok)' });
    expect(say.say('insert into the tree · 1 of 2')).toBe('vkládání do stromu · 1 z 2');
    expect(say.say('map/sort: every key · 3 of 5')).toBe('map/sort: každý klíč · 3 z 5');
    expect(say.say('Sample mean 1,234.5')).toBe('Průměr výběru 1\u00a0234,5');
    expect(say.say('Sample mean 1.5 (standard error 0.25)')).toBe('Průměr výběru 1,5 (směrodatná chyba 0,25)');
    expect(say.say('Other mean 1.5')).toBeUndefined();
    // as many letters, and the brackets fit too: the key that says more of the text goes first
    const range = new Say({ '{0} to {1}': '{0} až {1}', '{0} ({1} to {2})': '{0} ({1} až {2})' });
    expect(range.say('2,732 (710 to 3,442)')).toBe('2\u00a0732 (710 až 3\u00a0442)');
    // a product fills a hole, a joined text does not
    const chart = new Say({ 'Objective at each pivot': 'Účelová funkce po každém pivotu', '{0}: {1} against {2}.': '{0}: {1} proti {2}.', pivot: 'pivot' });
    expect(chart.say('Objective at each pivot: c · x against pivot.')).toBe('Účelová funkce po každém pivotu: c · x proti pivot.');
    expect(chart.say('Objective at each pivot: first part · second part against pivot.')).toBeUndefined();
    // no words of its own: the bracket form is the last guess
    expect(say.say('0.5 (speed C = 0.7 a step)')).toBe('0,5 (rychlost C = 0,7 na krok)');
  });
  it('judges each text itself, whatever text of the same shape came before', () => {
    const say = new Say({ '{0} · {1}': '{0} · {1}', 'queue {0}': 'fronta {0}', 'processed {0}': 'zpracováno {0}', 'processed {0} · queue {1}': 'zpracováno {0} · fronta {1}', '{0} ms, back-dated {1} ms': '{0} ms, zpětně {1} ms', '{0} of 3': '{0} ze 3', '{0} of {1}': '{0} z {1}', 'row{0}2': 'řada{0}2' });
    const texts = ['processed 273 · queue 99', 'processed 5 · queue 7', '+12 ms, back-dated +3 ms', '+14 ms, back-dated -2 ms', '2 of 4', '2 of 3', '1 of 3', 'row12'];
    const alone = texts.map((x) => new Say({ '{0} · {1}': '{0} · {1}', 'queue {0}': 'fronta {0}', 'processed {0}': 'zpracováno {0}', 'processed {0} · queue {1}': 'zpracováno {0} · fronta {1}', '{0} ms, back-dated {1} ms': '{0} ms, zpětně {1} ms', '{0} of 3': '{0} ze 3', '{0} of {1}': '{0} z {1}', 'row{0}2': 'řada{0}2' }).say(x));
    expect(texts.map((x) => say.say(x))).toEqual(alone);
    expect(alone.slice(0, 4)).toEqual(['zpracováno 273 · fronta 99', 'zpracováno 5 · fronta 7', '+12 ms, zpětně +3 ms', '+14 ms, zpětně -2 ms']);
    expect(alone[7]).toBe('řada12');
  });
  it('gives the pathfinding and the reaction plates every one of their notes', () => {
    const table = Object.fromEntries([...readTexts('.', 'cs').texts].map(([k, v]) => [k, (v as { to: string }).to]));
    const say = new Say(table);
    expect(say.say('processed 273 · queue 99')).toBe('zpracováno 273 · fronta 99');
    expect(say.say('processed 5 · queue 7')).toBe('zpracováno 5 · fronta 7');
    expect(['S-shape: 2614 walked', 'Largest gap: 1,975 walked', '5456 walked · 34.2% over optimal', 'remove a horizontal', '-100 ppm to 1040 ppm',
      'AVL strom · height 3', '18 rotations · n=1024: 12.10 per search, height 21 · finished #3', '12 sent · 0 dropped', 'Kubické splajny: natural', 'length 6: ATGCCG'].map((t) => say.say(t)))
      .toEqual(['Tvar S: ujito 2614', 'Největší mezera: ujito 1\u00a0975', 'ujito 5456 · 34,2 % nad optimem', 'odebrání vodorovné úsečky', '-100 ppm až 1040 ppm',
        'AVL strom · výška 3', '18 rotací · n=1024: 12,10 na jedno hledání, výška 21 · dokončeno jako 3.', 'odesláno 12 · ztraceno 0', 'Kubické splajny: přirozený', 'délka 6: ATGCCG']);
    expect(say.say('firing +12 ms, back-dated +3 ms')).toMatch(/^sepnutí \+12 ms/);
    expect(say.say('firing +14 ms, back-dated -2 ms')).toMatch(/^sepnutí \+14 ms/);
  });
  it('leaves the number of a section as it is', () => {
    const say = new Say();
    expect(say.say('§3.3')).toBeUndefined();
    expect(say.say('3.3')).toBe('3,3');
  });
  it('turns 1,000 after 1.000 was written as 1,000', () => {
    const say = new Say({ '{0} kHz': '{0} kHz', 'level {0}': 'úroveň {0}' });
    expect([say.say('1.000'), say.say('1,000')]).toEqual(['1,000', '1\u00a0000']);
    expect([say.say('1.000 kHz'), say.say('1,000 kHz')]).toEqual(['1,000 kHz', '1\u00a0000 kHz']);
    expect([say.say('level 1.000'), say.say('úroveň 1,000')]).toEqual(['úroveň 1,000', undefined]);
  });
  it('gives a word after a number its form, before the number is read with a unit', () => {
    const say = new Say({ '{0} bin': '{0} {0?přihrádka|přihrádky|přihrádek|přihrádky}', 'tone offset {0}': 'posun tónu {0}' });
    expect(['1 bin', '5 bin', '0.25 bin', '2.5 Hz', 'tone offset 0.25 bin'].map((x) => say.say(x))).toEqual(['1 přihrádka', '5 přihrádek', '0,25 přihrádky', '2,5 Hz', 'posun tónu 0,25 přihrádky']);
  });
  it('finds a count with one form for every number, and leaves the ones a preposition governs', () => {
    expect(uncounted('{0} poles', '{0} pólů')).toBe(true);
    expect(uncounted('{0} poles', '{0} {0?pól|póly|pólů}')).toBe(false);
    expect(uncounted('{0} of {1} vertices', '{0} z {1} vrcholů')).toBe(false);
    expect([...readTexts('.', 'cs').texts].filter(([k, v]) => uncounted(k, (v as { to: string }).to)).map(([k]) => k)).toEqual([]);
  });
});

describe('a table the server does not give', () => {
  beforeEach(() => { vi.stubGlobal('navigator', { onLine: true }); });
  afterEach(() => { vi.unstubAllGlobals(); });
  const answers = (...status: number[]) => { let n = 0; const ask = vi.fn(async () => { const s = status[Math.min(n++, status.length - 1)]; return { ok: s === 200, status: s, json: async () => ({ 'Heap size': 'Velikost haldy' }) }; }); vi.stubGlobal('fetch', ask); return ask; };
  it('is asked for again after a failure, at once and with the next visit, and once only when there is none', async () => {
    const twice = answers(503, 200);
    await loadTexts('test-503', { pauses: [0] });
    await loadTexts('test-503', { pauses: [0] });
    expect(twice).toHaveBeenCalledTimes(2);
    // as a page asks: the index map() passes is not taken for the pauses
    const mapped = answers(503, 200);
    await Promise.all(['test-mapped'].map(loadTexts as (area: string) => Promise<void>));
    expect(mapped).toHaveBeenCalledTimes(2);
    const down = answers(503);
    await loadTexts('test-down', { pauses: [0] });
    await loadTexts('test-down', { pauses: [0] });
    expect(down).toHaveBeenCalledTimes(8); // two visits, two reads each, two requests a read
    const none = answers(404);
    await loadTexts('test-404', { pauses: [0] });
    await loadTexts('test-404', { pauses: [0] });
    expect(none).toHaveBeenCalledTimes(1);
  });
  it('is not asked for without a network, and comes by itself once the network is back', async () => {
    const ask = answers(200);
    const net = { onLine: false };
    let back = () => {};
    vi.stubGlobal('navigator', net);
    vi.stubGlobal('addEventListener', (_: string, f: () => void) => { back = f; });
    vi.stubGlobal('removeEventListener', () => {});
    let here = false;
    const job = loadTexts('test-away').then(() => { here = true; });
    await new Promise((done) => { setTimeout(done, 50); });
    expect([here, ask.mock.calls.length]).toEqual([false, 0]);
    net.onLine = true;
    back();
    await job;
    expect(ask).toHaveBeenCalledTimes(1);
  });
});

describe('what the browser gate reads', () => {
  it('waits for two looks alike, and does not take an empty first look for the end', async () => {
    const looks = [[], ['a'], ['a', 'b'], ['a', 'b'], ['late']];
    let n = 0;
    expect(await settled(async () => looks[n++], async () => undefined)).toEqual(['a', 'b']);
    let m = 0;
    expect((await settled(async () => Array(m++).fill('x'), async () => undefined, 5))!.length).toBe(4);
  });
  it('finds a short English label on a canvas, and none a list knows', () => {
    const alike = { same: ['{0} kHz'], names: new Map([['Dijkstra', 'a name']]) };
    const seen = ['Planted label', 'Dijkstra', '5 kHz', 'back-dated'].map((text) => ({ text, where: 'canvas' }));
    expect(judgeDrawn(seen, { owed: [], shown: [] }, alike).map((x: { text: string }) => x.text)).toEqual(['Planted label', 'back-dated']);
    expect(judgeDrawn(seen, { owed: ['back-dated'], shown: ['Planted label'] }, alike)).toEqual([]);
  });
});

describe('text on a canvas', () => {
  it('turns a number once where p5 or a cut hands it to the canvas, and a line of a text is not missing', () => {
    const say = new Say({ 'fast merge of parts': 'svižné slévání dat' });
    const drawn: string[] = [];
    const proto = { fillText: (t: string) => { drawn.push(t); }, strokeText: () => undefined, measureText: (t: string) => ({ width: t.length }) as TextMetrics };
    holdCanvas(say, proto);
    setPage(say);
    const p = { text: (t: unknown) => { proto.fillText(String(t)); }, textWidth: (t: unknown) => String(t).length };
    holdP5(p);
    p.text('1.000');
    p.text(1.5);
    p.text(cut('2.000', () => true));
    proto.fillText('1,000');
    expect(drawn).toEqual(['1,000', '1,5', '2,000', '1\u00a0000']);
    for (const l of wrapLines('fast merge of parts', 8, (s) => s.length)) proto.fillText(l);
    expect([...say.missing.keys()]).toEqual([]);
    p.text('Pick a start');
    expect([...say.missing.keys()]).toEqual(['Pick a start']);
    setPage(null);
  });
  it('draws and measures the same words, and breaks a line in its own language', () => {
    const say = new Say({ 'Merge sort': 'Řazení sléváním' });
    const drawn: string[] = [];
    const proto = { fillText: (t: string) => { drawn.push(t); }, strokeText: (t: string) => { drawn.push(t); }, measureText: (t: string) => ({ width: t.length }) as TextMetrics };
    holdCanvas(say, proto);
    proto.fillText('Merge sort');
    proto.strokeText('Heap');
    expect(drawn).toEqual(['Řazení sléváním', 'Heap']);
    expect(proto.measureText('Merge sort').width).toBe('Řazení sléváním'.length);
    expect(said('Merge sort')).toBe('Merge sort');
    setPage(say);
    expect(said('Merge sort')).toBe('Řazení sléváním');
    expect(wrapLines('Merge sort', 8, (s) => s.length)).toEqual(['Řazení', 'sléváním']);
    const p = { text: (...a: unknown[]) => a, textWidth: (t: unknown) => t };
    holdP5(p);
    expect(p.text('Merge sort', 3, 4)).toEqual(['Řazení sléváním', 3, 4]);
    expect(p.text(7)).toEqual([7]);
    expect(p.textWidth('Other')).toBe('Other');
  });
  it('cuts a text to fit in its own language, and what is cut off is not missing', () => {
    const fits = (n: number) => (s: string) => s.length <= n;
    expect(cut('Merge sort', fits(20))).toBe('Merge sort');
    expect(cut('Merge sort', fits(6), '…')).toBe('Merge…');
    const say = new Say({ 'Merge sort': 'Řazení sléváním' });
    setPage(say);
    expect(cut('Merge sort', fits(8), '…')).toBe('Řazení…');
    expect(cut('the other one here', fits(9), '…')).toBe('the othe…');
    expect(cut('abc', fits(0), '', 2)).toBe('ab');
    expect([...say.missing.keys()]).toEqual(['the other one here', 'abc']);
  });
  it('takes a declared word in lower case on a canvas, and leaves it in a page', () => {
    const say = new Say({ Rounds: 'Kola' });
    expect(say.say('rounds', 'canvas')).toBe('kola');
    expect(say.say('rounds')).toBeUndefined(); // it may be a field of a contract
    expect(say.say('n', 'canvas')).toBeUndefined();
  });
  it('knows the word a broken line begins with', () => {
    const say = new Say({ 'depth of the queue': 'fronta a hloubka' });
    setPage(say);
    for (const l of wrapLines('depth of the queue', 9, (t) => t.length)) say.say(l, 'canvas');
    expect([...say.missing.keys()]).toEqual([]);
  });
  it('draws the data of a board as it is and its texts in the language', () => {
    const say = new Say({ Tokens: 'Slova', town: 'město', agree: 'shoda', 'drop titles': 'tituly pryč' });
    setPage(say);
    const drawn: string[] = [];
    const proto = { text: (t: unknown) => { drawn.push(String(t)); }, textWidth: (t: unknown) => String(t).length };
    holdP5(proto);
    const p = new Proxy({}, { get: (_, k) => (k in proto ? proto[k as 'text'] : () => undefined) }) as p5;
    const ctx = { fg: [0, 0, 0], bg: [255, 255, 255], palette: () => [[0, 0, 0], [255, 255, 255]] } as unknown as PlateContext;
    const run = (data: boolean): string[] => {
      const kernel = { counters: [['x', 'X']], input: 'names', run(ops: Parameters<StringKernel['run']>[0]) {
        ops.list('tok', ['town'], { label: 'Tokens', data });
        ops.table('t', 1, 1, { rowHead: ['town'], colHead: ['agree'], data });
        ops.note(data ? 'town' : 'drop titles', data);
      } } as unknown as StringKernel;
      const b = new Board(trace(kernel, {} as never));
      b.seek(1); drawn.length = 0;
      drawBoard(p, ctx, b, 0, 0, 400, 300);
      return drawn.filter((t) => /\p{L}/u.test(t));
    };
    expect(run(true).sort()).toEqual(['Slova', 'shoda', 'town', 'town', 'town']);
    expect(run(false).sort()).toEqual(['Slova', 'město', 'město', 'shoda', 'tituly pryč']);
    expect([...say.missing.keys()]).toEqual([]);
    expect(verbatim(() => said('town'))).toBe('town');
    expect(said('town')).toBe('město');
  });
  it('leaves p5 as it is on an English page', () => {
    const text = () => 1;
    const p = { text, textWidth: text };
    holdP5(p);
    expect(p.text).toBe(text);
  });
});

describe('a planned entry', () => {
  it('has no prose in English on its Czech page', () => {
    const { texts, same } = readTexts('.', 'cs');
    const say = new Say(Object.fromEntries([...texts].map(([k, v]: [string, { to: string }]) => [k, v.to])));
    const planned = CATALOGUE.entries.filter((e) => e.status === 'planned');
    const left = planned.flatMap((e) => (Object.values(entryProse(e)).flat() as string[]).filter((t) => !same.has(t) && say.say(t) === undefined).map((t) => `${e.id}: ${t}`));
    expect(planned.length).toBeGreaterThan(1000);
    expect(left).toEqual([]);
  });
});

describe('values by the letter of their quantity', () => {
  const say = new Say({ Quality: 'Kvalita' });
  it('writes each number the Czech way', () => {
    expect(say.say('f 0.0545, k 0.0620')).toBe('f 0,0545; k 0,0620');
    expect(say.say('Quality 0.400, k 0.200')).toBe('Kvalita 0,400; k 0,200');
    expect(say.say('n 0.5, seed 7')).toBeUndefined();
  });
});

describe('the tables a plate loads', () => {
  // @ts-expect-error a plain module without types
  const files = async (): Promise<Map<string, string>> => (await import('../scripts/lib/vite-locales.mjs')).localeFiles('.', 'cs');
  it('tell every claim of every live plate in Czech, and no word of theirs is another text\'s Czech', async () => {
    const F = await files();
    const shared = JSON.parse(/__ALGOGLYPH_TEXTS__=(.*);\n/.exec(F.get('assets/catalogue-cs.js')!)![1]);
    const run = /^(?:[a-zA-Z]\w* [\w./-]+, )*seed \d+$/; // a run's parameters, as its link names them
    const left: string[] = []; const clash = new Set<string>(); let told = 0;
    for (const e of CATALOGUE.entries.filter((x) => x.status === 'live')) {
      const say = new Say(shared); const all: Record<string, string> = { ...shared };
      for (const a of areasOf('plate', false, e.id)) { const t = F.get(`cs/texts/${a}.json`); if (t) { say.add(JSON.parse(t)); Object.assign(all, JSON.parse(t)); } }
      const out = new Set(Object.values(all));
      // a control's label has its place, and its own key for it (`Body@control`)
      for (const [k, v] of Object.entries(all)) if (k !== v && out.has(k) && !all[`${k}@control`]) clash.add(k);
      for (const c of e.claims ?? []) for (const s of [expectationText(c), setupText(c)]) { told += 1; if (/\p{L}{3}/u.test(s) && !run.test(s) && say.say(s) === undefined) left.push(`${e.id}: ${s}`); }
    }
    expect(told).toBeGreaterThan(3000);
    expect(left).toEqual([]);
    expect([...clash]).toEqual([]);
  }, 120_000);
});

describe('the summaries of the algorithms', () => {
  it('come with a table: all by id, or one with its algorithm\'s own words', () => {
    const got: Record<string, string>[] = [];
    const say = new Say({});
    take('summaries', { a: 'Jedna.', b: 'Dvě.' }, say, (x) => got.push(x));
    take('p/a', { '@summary': 'Jedna.', Heap: 'Halda' }, say, (x) => got.push(x));
    take('ide', { Trace: 'Stopa' }, say, (x) => got.push(x));
    expect(got).toEqual([{ a: 'Jedna.', b: 'Dvě.' }, { a: 'Jedna.' }]);
    expect([say.say('Heap'), say.say('Trace'), say.say('@summary')]).toEqual(['Halda', 'Stopa', undefined]);
  });
  it('are shown and searched from then on', () => {
    const e = entry('dijkstra')!; const was = e.summary;
    expect(search(ENTRIES, 'žlutoučký kůň')).toEqual([]);
    tellSummaries({ dijkstra: 'Žlutoučký kůň hledá cestu.', nobody: 'Nikdo.' });
    expect(e.summary).toBe('Žlutoučký kůň hledá cestu.');
    expect(search(ENTRIES, 'zlutoucky kun').map((x) => x.id)).toEqual(['dijkstra']);
    tellSummaries({ dijkstra: was });
    expect(search(ENTRIES, 'žlutoučký kůň')).toEqual([]);
  });
  it('are found by a word that starts in them, after the titles and the tags, in either language', () => {
    const at = (list: { id: string }[], id: string) => list.findIndex((x) => x.id === id);
    const heap = search(ENTRIES, 'heap');
    const inTitle = heap.findIndex((e) => !/\bheap/i.test(e.title));
    expect(inTitle).toBeGreaterThan(3);
    expect(heap.slice(inTitle).some((e) => /\bheap/i.test(e.title))).toBe(false);
    expect(at(heap, 'heapsort')).toBeGreaterThanOrEqual(0);
    expect(ENTRIES.filter((e) => /cheap/i.test(e.summary) && !/\bheap/i.test([e.title, e.complexity, ...e.tags, ...e.path, e.summary].join(' '))).filter((e) => at(heap, e.id) >= 0).map((e) => e.id)).toEqual([]);
    // inside a title's word last, every word of the query, and signs as they are typed
    const sort = search(ENTRIES, 'sort');
    expect(at(sort, 'mergesort-bottom-up')).toBeGreaterThan(sort.map((e) => /\bsort/i.test(e.title)).lastIndexOf(true));
    expect(search(ENTRIES, 'heap qqq')).toEqual([]);
    expect(search(ENTRIES, 'O(n').length).toBeGreaterThan(10);
    expect(at(search(ENTRIES, 'union-find'), 'path-compression')).toBeGreaterThanOrEqual(0);
    for (const sign of '-/\\^$.*+?()[]{}|') expect(() => search(ENTRIES, `a${sign}b`)).not.toThrow();
    const ids = ['dijkstra', 'quicksort', 'bubble-sort']; const was = ids.map((id) => entry(id)!.summary);
    tellSummaries({ dijkstra: 'Vybírá z haldy.', quicksort: 'Bez podhaldy.', 'bubble-sort': 'Halda není třeba.' });
    expect(search(ENTRIES, 'hald').map((x) => x.id).sort()).toEqual(['bubble-sort', 'dijkstra']);
    tellSummaries(Object.fromEntries(ids.map((id, i) => [id, was[i]])));
  });
  it('are found on a Czech page in the other cases of a word, and on an English page as they were', async () => {
    const { overlay, readLocale } = await import(String('../scripts/lib/site-i18n.mjs'));
    const wide = globalThis as { __ALGOGLYPH_OVERLAY__?: unknown };
    wide.__ALGOGLYPH_OVERLAY__ = overlay(readLocale('.', 'cs'));
    vi.resetModules();
    const C = await import('../src/core/catalogue').finally(() => { delete wide.__ALGOGLYPH_OVERLAY__; });
    const found = (q: string) => C.search(C.ENTRIES, q, 'cs').map((x) => x.id);
    expect(['halda', 'fronta', 'haldou', 'kopirovani', 'a', 'stromy', 'binarniho'].map(C.stem)).toEqual(['hald', 'front', 'hald', 'kopirovan', 'a', 'strom', 'binarn']);
    // heapsort is Řazení haldou, binary-heap Prioritní fronta v binární haldě
    for (const q of ['halda', 'HALDA', 'haldami']) expect(found(q)).toEqual(expect.arrayContaining(['heapsort', 'binary-heap']));
    const title = (w: RegExp) => C.ENTRIES.filter((x) => w.test(x.title)).map((x) => x.id);
    expect(title(/fronty/i).length).toBeGreaterThan(0);
    expect(found('fronta')).toEqual(expect.arrayContaining(title(/fronty/i)));
    expect(title(/stromy/i).length).toBeGreaterThan(0);
    expect(found('strom')).toEqual(expect.arrayContaining(title(/stromy/i)));
    expect(found('stromy')).toEqual(expect.arrayContaining(title(/strom(?![\p{L}])/iu)));
    expect(found('razenim')).toContain('heapsort'); // typed without diacritics, in a case no title has
    // the form that was typed first, then its other cases, then what only the tags or the summary say
    const titles = C.search(C.ENTRIES, 'halda', 'cs').map((x) => (/(?<!\p{L})halda/iu.test(x.title) ? 0 : /(?<!\p{L})hald/iu.test(x.title) ? 1 : 2));
    expect(titles).toEqual([...titles].sort()); expect(new Set(titles).size).toBe(3);
    // no other word: letters swapped, a word inside another, one word of two that no text has, an ending that is no case
    for (const q of ['hlada', 'chalda', 'halda qqq', 'haldovitost']) expect(found(q)).toEqual([]);
    expect(found('halda')).not.toContain('bubble-sort');
    // an English page compares the words as they stand
    expect(C.search(C.ENTRIES, 'haldami', 'en')).toEqual([]);
    expect(search(ENTRIES, 'heape')).toEqual([]);
    // and what comes with the summaries is found by its stems as well
    expect(found('zlutoucky')).toEqual([]);
    const was = C.entry('dijkstra')!.summary;
    C.tellSummaries({ dijkstra: 'Řídí se frontou.' }); expect(found('fronta')).toContain('dijkstra');
    C.tellSummaries({ dijkstra: 'Žlutoučkého koně.' }); expect(found('žlutoučký')).toEqual(['dijkstra']); C.tellSummaries({ dijkstra: was });
  }, 120000);
  it('are in the build whole, each in the list and with its page, and not at the start', async () => {
    const V: { localeFiles: (r: string, l: string) => Map<string, string> } = await import(String('../scripts/lib/vite-locales.mjs'));
    const F = V.localeFiles('.', 'cs');
    const all = JSON.parse(F.get('cs/texts/summaries.json')!);
    const start = JSON.parse(/__ALGOGLYPH_OVERLAY__=(.*);\n/.exec(F.get('assets/catalogue-cs.js')!)![1]);
    expect(ENTRIES.filter((e) => !all[e.id]).map((e) => e.id)).toEqual([]);
    expect(ENTRIES.filter((e) => start[e.id]?.length !== 1 || JSON.parse(F.get(`cs/texts/p/${e.id}.json`)!)['@summary'] !== all[e.id]).map((e) => e.id)).toEqual([]);
    expect(CATALOGUE.nodes.filter((n) => !start[`node:${n.key}`]?.[1]).map((n) => n.key)).toEqual([]);
  });
});

describe('the words of one plate', () => {
  const root = mkdtempSync(join(tmpdir(), 'plate-'));
  const put = (f: string, text: string) => { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), text); };
  put('algorithms/a/plate/plate.ts', "import { x } from '../../../src/kernels/g/_part';\nconst p = { label: 'Heap size' };");
  put('algorithms/b/plate/plate.ts', "const p = { label: 'Edge weight' };");
  put('algorithms/c/plate/plate.ts', "import '../../a/plate/plate';");
  put('src/kernels/g/_part.ts', "import './b';\nconst p = { label: 'Queue length' };");
  put('src/kernels/g/b.ts', "const p = { label: 'Root node' };");
  const live = (id: string, wing: string, more = {}) => ({ id, status: 'live', taxonomy: `${wing}/x`, ...more });
  const model = { entries: [live('a', 'g', { complexity: 'Linear in the keys' }), live('b', 'g'), live('c', 'h'), { ...live('d', 'g'), status: 'planned' }] };
  const want = new Map([
    ['Heap size', { files: ['algorithms/a/plate/plate.ts'] }], ['Edge weight', { files: ['algorithms/b/plate/plate.ts'] }],
    ['Queue length', { files: ['src/kernels/g/_part.ts'] }], ['Root node', { files: ['src/kernels/g/b.ts'] }]]);
  const of = owners(root, model, want);
  it('are those of its modules, of what they import, and of its entry', () => {
    expect([...of.get('Heap size')]).toEqual(['a', 'c']);
    expect([...of.get('Edge weight')]).toEqual(['b']);
    expect([...of.get('Queue length')]).toEqual(['a', 'c']);
    expect([...of.get('Root node')].sort()).toEqual(['a', 'b', 'c']);
    expect([...of.get('Linear in the keys')]).toEqual(['a']);
  });
  it('leave the neighbours\' out, take one of another wing, and share what nobody claims', () => {
    const g = { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda', 'Edge weight': 'Váha hrany', '{0} rounds': '{0} kol' };
    expect(plateTables(model, { g }, of, { b: { Own: 'Vlastní' }, d: { Plan: 'Plán' } })).toEqual({
      a: { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda', '{0} rounds': '{0} kol' },
      b: { 'Edge weight': 'Váha hrany', '{0} rounds': '{0} kol', Own: 'Vlastní' },
      c: { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda' }, d: { Plan: 'Plán' },
    });
  });
  it('of a lab are what its algorithms say and what nobody claims, without the prose about them', () => {
    const code = new Map<string, Set<string>>(); const said = owners(root, model, want, code);
    expect(code.has('Linear in the keys')).toBe(false);
    const labs = [{ id: 'race', entries: ['a', 'b'] }, { id: 'one', entries: ['c'] }];
    const g = { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda', 'Edge weight': 'Váha hrany', 'Linear in the keys': 'Lineární v klíčích', '{0} rounds': '{0} kol' };
    const { 'Linear in the keys': prose, ...shown } = g;
    expect(prose).toBeTruthy();
    expect(labTables({ ...model, labs }, { g }, said, code)).toEqual({ race: shown, one: { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda' } });
  });
  it('weigh what the page loads, and one over the limit is named', () => {
    const files = new Map([['cs/texts/plates.json', '{}'], ['cs/texts/ide.json', '{}'], ['cs/texts/p/a.json', '{}'], ['cs/texts/p/b.json', JSON.stringify([...Array(400).keys()])], ['assets/catalogue-cs.js', 'x']]);
    const w = plateWeights(files, 'cs');
    expect(w.get('b')).toBeGreaterThan(w.get('a')! + 200);
    expect(heavyPlates(files, 'cs', w.get('a')!).map(([id]: [string]) => id)).toEqual(['b']);
  });
  it('are whole for every live algorithm, within the limit, and no wing is shipped', async () => {
    const V: { localeFiles: (r: string, l: string) => Map<string, string>; wings: (r: string, m: unknown) => (id: string) => string } = await import(String('../scripts/lib/vite-locales.mjs'));
    const F = V.localeFiles('.', 'cs');
    const { model: all } = loadCatalogue('.', { code: false });
    const wingOf = V.wings('.', all);
    const wants: Map<string, { files: string[] }> = catalogueTexts('.', wingOf);
    const { texts, same: alike } = readTexts('.', 'cs');
    const own = packageTexts('.', 'cs', all);
    const tags = readTags(readFileSync(join(TEXTS_DIR('cs'), 'tags.txt'), 'utf8'));
    const shared = JSON.parse(/__ALGOGLYPH_TEXTS__=(.*);\n/.exec(F.get('assets/catalogue-cs.js')!)![1]);
    const ships = new Map<string, Set<string>>();
    const keys = (a: string) => ships.get(a) ?? ships.set(a, new Set(Object.keys(JSON.parse(F.get(`cs/texts/${a}.json`) ?? '{}')))).get(a)!;
    // the source, read apart from the module that makes the tables: a plate's own files, its prose, its tags, its kernel's phases
    const from = new Map<string, string[]>();
    for (const [k, v] of wants) for (const f of v.files) { const id = ownerOf(f); if (id) from.set(id, [...(from.get(id) ?? []), k]); }
    for (const [, kernel, said] of rustTexts('.')) for (const id of [kernel, ...Object.entries(all.sidecar ?? {}).filter(([, s]) => (s as { kernel: string }).kernel === kernel).map(([x]) => x)]) from.set(id, [...(from.get(id) ?? []), ...said]);
    const left: string[] = []; let held = 0;
    for (const e of all.entries.filter((x: { status: string }) => x.status === 'live')) {
      const here = areasOf('plate', false, e.id);
      for (const k of [...(from.get(e.id) ?? []), ...Object.values(entryProse(e)).flat() as string[], ...(e.tags ?? [])]) {
        if (!texts.has(k) && !alike.has(k) && !own[e.id]?.[k] && !tags.has(k)) continue;
        held += 1;
        if (shared[k] === undefined && !here.some((a) => keys(a).has(k))) left.push(`${e.id}: ${k}`);
      }
    }
    expect(held).toBeGreaterThan(15_000);
    expect(left).toEqual([]);
    // a lab runs its algorithms' modules, so what those declare comes with the lab
    const bare: string[] = []; let raced = 0;
    for (const l of all.labs) for (const id of l.entries) for (const k of [...wants].filter(([, v]) => v.files.some((f) => ownerOf(f) === id)).map(([t]) => t)) {
      if (!texts.has(k) && !alike.has(k)) continue;
      raced += 1;
      if (shared[k] === undefined && !areasOf('lab', false, l.id).some((a) => keys(a).has(k))) bare.push(`${l.id}: ${k}`);
    }
    expect(raced).toBeGreaterThan(500);
    expect(bare).toEqual([]);
    // names its module only holds, though another plate of the wing says or declares them
    for (const k of ['low', 'band', 'high']) expect(keys('p/state-variable-filter').has(k), k).toBe(true);
    expect(keys('p/one-euro-filter').has('filtered')).toBe(true);
    // a kernel that runs another module says its phases too
    expect(keys('p/wikisort').has('extract the tag keys and the buffer')).toBe(true);
    expect(heavyPlates(F, 'cs', PLATE_TEXTS_MAX)).toEqual([]);
    expect([...F.keys()].filter((f) => /texts\/(physics|sorting|graphs)\.json/.test(f))).toEqual([]);
  }, 180_000);
});

describe('the texts the code declares', () => {
  it('reads the phases a Rust kernel reaches, and none of its tests', () => {
    expect([...phases('t.phase("merge"); t.phase(&format!("gap {gap}: {} of (n)", x(1))); t.phase(if a { "even" } else { "odd" });\n#[cfg(test)] t.phase("not this");')]).toEqual(['merge', 'gap {0}: {1} of (n)', 'even', 'odd']);
    expect(rustTexts('.').length).toBeGreaterThan(80);
    expect(rustTexts('test/none')).toEqual([]);
  });
  it('reads the single words of counters, of a kernel\'s sets, of a meter and of a plate\'s readouts', () => {
    expect(of("const k = { counters: [['iter', 'Bearings']], names: { done: 'Matched' } }; meter?.add('Turns', n); set.add('left'); const R = { level: 'S-meter' };")).toEqual(['Bearings', 'Matched', 'S-meter', 'Turns']);
  });
  const of = (code: string) => [...declared(code)].sort();
  it('reads the names a plate gives to its series, its marks, its lanes and the heads of a table', () => {
    expect(of("ops.point('kept', 1, 2); ops.setSeries('before', p); net.mark(i, 'crash', 0.1); const k = { lanes: ['client', 'breaker'] }; ops.table('w', 1, 2, { colHead: ['agree', 'm'] });")).toEqual(['agree', 'before', 'breaker', 'client', 'crash', 'kept']);
  });
  it('reads the names a run counts under and the values of a readout, and no code of a choice', () => {
    expect(of("export const FRAME = 'Frames'; const TOP = 'x1'; const Low = 'Lower';")).toEqual(['Frames']);
    expect(of("const r = [{ label: 'Outcome', value: done ? end(lp) : 'pivoting' }, { label: 'Envelope', value: `${a} vs ${b}` }];")).toEqual(['Envelope', 'Outcome', 'pivoting', '{0} vs {1}']);
    expect(of("const p = { options: [{ value: 'fast', label: 'Fast' }] }; const q = { value: done ? 'on' : 'off' };")).toEqual(['Fast']);
  });
  it('reads labels, sentences, templates and children, and no class, id, path or error', () => {
    expect(of(`import x from 'some words here';
      const p = { label: 'Speed', key: 'speed', class: 'mt-2 flex words' };
      h('p', { class: 'text-sm words', title: 'Point at it' }, 'Pick', b ? 'a start' : 'an end');
      el.textContent = 'Done'; el.className = 'one two three'; el.setAttribute('aria-label', 'Close');
      throw new Error('not for a reader'); console.log('not this either'); document.querySelector('main section');
      const f = 'src/core/say.ts'; const t = \`left \${n} of \${m} rows\` as string; const u = 'joined ' + n + ' words';
      ctx.fillText('Heap', 1, 2); const q = (a && 'both of them') || 'neither of them';`)).toEqual(
      ['Close', 'Done', 'Heap', 'Pick', 'Point at it', 'Speed', 'a start', 'an end', 'both of them', 'joined {0} words', 'left {0} of {1} rows', 'neither of them']);
  });
  it('reads a label that is also the name of a class, and not the class', () => {
    expect(of("const a = { label: 'grid', value: 1 }; h('div', { class: 'grid' }); const m = pick('grid');")).toEqual(['grid']);
  });
  it('gives a text for each word a hole can be, and one hole for neighbouring values', () => {
    expect(of("const a = `${n} ${n === 1 ? 'step' : 'steps'} taken`; const b = `${x}${y} of them left`;")).toEqual(['{0} of them left', '{0} step taken', '{0} steps taken']);
  });
  it('reads the words of markup written as a string', () => {
    expect(segments('<svg aria-label="The trace of {0}" viewBox="0 0 {1}"><text x="{2}">level {3} done</text></svg>')).toEqual(['The trace of {0}', 'level {0} done']);
    expect(segments('no markup, a < b')).toEqual(['no markup, a < b']);
  });
  it('owes nothing for words written in both languages side by side', () => {
    expect(of("const W = { en: { title: 'The routes' }, cs: { title: 'Naše cesty' } }; const o = { label: 'Speed' };")).toEqual(['Speed']);
  });
  it('takes a class list for code, and a sentence about a grid or a block for a text', () => {
    expect(of("const a = 'flex items-center gap-2'; const b = 'grid hidden'; const c = 'The grid is connected'; const d = 'energy, largest relative change';")).toEqual(['The grid is connected', 'energy, largest relative change']);
  });
  it('reads no class list, the site\'s own classes included', () => {
    expect(of("const A = 'btn-tool btn-tool-sm'; const B = 'field field-studio'; const C = 'flex gap-2';")).toEqual([]);
    // the theme's own colours (src/styles/app.css), and markup that carries a class
    expect(of("const A = { label: 'none yet', cls: 'bg-neutral-primary-medium text-body-strong border border-gray' };")).toEqual(['none yet']);
    expect(of("const A = { label: 'border by border' };")).toEqual(['border by border']);
    expect(of("const A = 'fill-none stroke-body-subtle'; const B = 'fill-neutral-tertiary-medium stroke-gray'; const C = 'fill=\"none\" class=\"stroke-body-subtle\"';")).toEqual([]);
    expect(of("const A = 'field of view';")).toEqual(['field of view']);
  });
  it('are every word of a table of labels', () => {
    expect(of("const SHAPE_LABELS: Record<string, string> = { a: 'Reversed', b: 'On a circle' };")).toEqual(['On a circle', 'Reversed']);
    expect(of("const INPUT_LABELS = { drag: ['Drag', 'drag across the picture'] };")).toEqual(['Drag', 'drag across the picture']);
    expect(of("const SHAPES = { a: 'reversed' };")).toEqual([]);
  });
  it('are the counts and the facts of a plate, one word each', () => {
    expect(of("const k = { counters: { union: 'Unions', find: 'Roots found' }, total: 'none' }; ops.stat('Codes', String(n)); ops.mark('codes');")).toEqual(['Codes', 'Roots found', 'Unions']);
  });
  it('are the words of a list a map hangs on the page, at the place of its item the label is read from', () => {
    expect([...of(`const tabs = ([['document', 'Document'], ['run', 'Run']] as const).map(([area, label]) => h('button', { id: area }, label));
      const head = ['Node', 'Type'].map((t) => h('th', {}, t)); const named = [['params', 'Parameters'], ['io', 'Ports']];
      const all = named.map(([id, title]) => ({ id, title })); const ids = [['alpha', 'Beta']].map(([a, b]) => a + b.length);`)].sort()).toEqual(['Document', 'Node', 'Parameters', 'Ports', 'Run', 'Type']);
  });
  it('are the words of a list a map makes labels of, and no completion of the editor', () => {
    expect(of(`const CRITERIA = ['Quality', 'Cost'] as const; const KEYS = ['quality', 'cost']; const RHAI = ['let', 'const'];
      const RULES = [{ id: 'near', name: 'Nearest' }, { id: 'far', name: 'Farthest', note: 'the last one first' }, 'Neither'];
      const a = { options: CRITERIA.map((c) => ({ value: c.toLowerCase(), label: c })) }; const b = KEYS.map((k) => k.length);
      const c = RULES.map((r) => ({ value: r.id, label: r.name })); const d = RHAI.map((k) => ({ label: k, type: 'keyword' }));`)).toEqual(
      ['Cost', 'Farthest', 'Nearest', 'Quality', 'the last one first']);
  });
  it('names the control whose own value a text is filled with, however the value came there', () => {
    const raw = (code: string, file = 'x.ts') => { const m = new Map<string, string>(); declared(code, file, m); return [...m]; };
    expect(raw("const p = { label: `a ${str(params, 'shape')} lens` };")).toEqual([['a {0} lens', 'shape']]);
    // through a variable, a cast, a later assignment, a joined string and a choice
    expect(raw("let k: Kind; const r = str(params, 'kind'); k = r as Kind; const p = { label: 'seeded: ' + n + ' of ' + k }; const q = { label: `${on ? `a ${k} field` : 'no field'} drawn` };"))
      .toEqual([['seeded: {0} of {1}', 'kind'], ['{0} drawn', 'kind'], ['a {0} field', 'kind']]);
    // each value said whole, a number, another variable and a control that cannot be read
    expect(raw("const r = str(params, 'loop'); const p = { label: `a ${r === 'square' ? 'square' : 'circle'} about ${num(params, 'cx')} and ${other}` };")).toEqual([]);
    expect(raw('const p = { label: `a ${str(params, key)} lens` };')).toEqual([['a {0} lens', '?']]);
    // a control of names, only in the file that has it
    const rule = "const p = { label: `${str(params, 'turmite')} with colours` };";
    expect(raw(rule, 'algorithms/langton-turmites/plate/plate.ts')).toEqual([]);
    expect(raw(rule)).toEqual([['{0} with colours', 'turmite']]);
  });
  it('are refused where a control\'s own value fills them, translated or not', () => {
    const want = new Map([['a {0} lens', { areas: new Set(['w']), files: ['x.ts'], raw: [['x.ts', 'shape']] }]]);
    const table = { texts: new Map([['a {0} lens', { to: 'čočka: {0}', file: 'x.yaml' }]]), same: new Map(), owed: [] };
    expect(judgeTexts(want, table).map((e: { code: string }) => e.code)).toEqual(['raw-value']);
    // the repository's own sources hold none
    expect([...catalogueTexts(process.cwd(), () => 'w')].filter(([, at]) => (at as { raw?: unknown }).raw)).toEqual([]);
  });
  it('are said whole for each option of the control that fills them, and refused where its options cannot be read', () => {
    const plate = (options: string) => `const p = [{ kind: 'select', key: 'shape', label: 'Shape', options: ${options} }]; const raw = str(params, 'shape'); let s; s = raw as Shape; const v = { label: \`a \${s} about \${n}\` };`;
    const raw = new Map<string, string>();
    expect([...declared(plate("[{ value: 'box', label: 'A box' }, { value: 'disc', label: 'A disc' }]"), 'x.ts', raw)]).toEqual(['Shape', 'A box', 'A disc', 'a box about {0}', 'a disc about {0}']);
    expect([...raw]).toEqual([]);
    for (const options of ['SHAPES.map((value) => ({ value }))', '[{ value: FIRST }]', 'SHAPES']) {
      raw.clear();
      expect([...declared(plate(options), 'x.ts', raw)]).toContain('a {0} about {1}');
      expect([...raw]).toEqual([['a {0} about {1}', 'shape']]);
    }
    // what one file's options are says nothing about the next
    expect([...declared("const s = str(params, 'shape'); const v = { label: `a ${s} lens` };", 'y.ts', raw)]).toEqual(['a {0} lens']);
  });
  it('have their Czech where a plate puts one of its own words into them', () => {
    const { texts } = readTexts('.', 'cs');
    const say = new Say(Object.fromEntries([...texts].map(([k, v]: [string, { to: string }]) => [k, v.to])));
    for (const [en, cs] of [
      ['seeded: finite', 'ze semínka: konečná jáma'], ['seeded: wien', 'ze semínka: Wienův filtr'], ['seeded: circle', 'ze semínka: kruhový otvor'],
      ['seeded: diamond, 8 atoms in the cell', 'ze semínka: diamantová mřížka, atomů v buňce: 8'], ['seeded: a meniscus lens', 'ze semínka: spojný meniskus'],
      ['seeded: a square about (0.25, -0.50)', 'ze semínka: čtverec se středem (0,25, -0,50)'],
      ['the wake behind a plate, Re = 120; coloured by speed', 'úplav za deskou, Re = 120; obarveno podle rychlosti'],
      ['seeded photons, unpolarised light', 'fotony ze semínka, nepolarizované světlo'], ['seeded photons, p-polarised', 'fotony ze semínka, polarizace p'],
      ['insert 41: inserted, 2 page reads', 'vložit 41: vloženo, 2 čtení stránek'], ['insert 41: already stored, 1 page read', 'vložit 41: už uloženo, 1 čtení stránky'],
      ['search 7: found, 1 page read', 'hledat 7: nalezeno, 1 čtení stránky'], ['search 7: not found, 3 page reads', 'hledat 7: nenalezeno, 3 čtení stránek'],
      ['largest moment, k² = 0.250000000', 'největší moment, k² = 0,250000000'], ['separatrix moment, k² = 1.000000000', 'separatrix, k² = 1,000000000'],
      ['1,234 key comparisons, not-a-sort', 'porovnání klíčů: 1\u00a0234, neseřazeno'], ['12 key comparisons, truncated', 'porovnání klíčů: 12, zkráceno'],
      ['Two stations 1/2', 'Dvě stanice 1/2'], ['4 trains 1/4', '4 vlaky 1/4'], ['Run 12 months 3/12', 'Provozovat 12 měsíců 3/12'],
    ]) expect(say.say(en), en).toBe(cs);
    expect(say.say('Nobody knows this 1/2')).toBeUndefined();
  });
  it('follows a name to the place a reader sees it', () => {
    expect(of("const l = x ? 'Open' : 'Shut'; b.textContent = l;")).toEqual(['Open', 'Shut']);
    expect(of("const tb = (t, id) => h('button', { id }, t); tb('Cancel', 'nope'); const y = 'Unseen';")).toEqual(['Cancel']);
    expect(of("function row(k) { return h('dt', {}, k); } const two = (k) => row(k || 'Nothing'); two('Edges');")).toEqual(['Edges', 'Nothing']);
    expect(of("let t = 'First'; t = t; t = 'Then'; h('p', { title: t }, ['Listed', ...[t]]); b.setAttribute('aria-label', t);")).toEqual(['First', 'Listed', 'Then']);
    expect(of("const LABEL = { en: 'Show a series', cs: 'Zobrazit řadu' }; f('data-shell-numbers data-shell-wrap', { extraCssText: 'max-width: 100%; white-space: normal;' });")).toEqual([]);
    expect(of("h('p', {}, 'Stopped.', 'Re-evaluate', 'runtime/', 'tools.json', 'link-tap');")).toEqual(['Re-evaluate', 'Stopped.']);
  });
  it('refuses code it cannot read', () => { expect(() => declared('const = 1', 'bad.ts')).toThrow('bad.ts'); });
  it('ships a text with the wing or the screen that declares it', () => {
    const wing = (id: string) => (id === 'dijkstra' ? 'graphs' : undefined);
    expect(['src/kernels/graph/dijkstra.ts', 'algorithms/dijkstra/plate/plate.ts', 'algorithms/none/plate/plate.ts', 'src/kernels/graph/_heap.ts', 'src/flow/studio.ts', 'src/core/arm.ts'].map((f) => areaOf(f, wing)))
      .toEqual(['graphs', 'graphs', 'plates', 'plates', 'flow', 'shared']);
    for (const view of ['flow', 'book', 'mcp', 'plate', 'coverage']) expect(areasOf(view).length).toBeGreaterThan(0);
    expect(areasOf('browse', true)).toEqual(['home', 'browse', 'summaries']);
    expect(areasOf('browse')).toEqual(['browse', 'summaries']);
    expect(areasOf('plate')).not.toContain('summaries');
    expect(areasOf('nowhere')).toEqual([]);
    expect(areasOf('plate', false, 'dijkstra').at(-1)).toBe('p/dijkstra');
    expect(areasOf('lab', false, 'sorting')).toEqual(['plates', 'l/sorting']);
    expect(areasOf('lab')).toEqual(['plates']);
  });
});

describe('the tables', () => {
  const root = mkdtempSync(join(tmpdir(), 'say-'));
  const dir = join(root, TEXTS_DIR('cs'));
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(root, 'src/flow'), { recursive: true });
  mkdirSync(join(root, 'algorithms/a/plate'), { recursive: true });
  writeFileSync(join(root, 'src/flow/x.ts'), "const a = { label: 'Heap size', hint: 'MCP server' };");
  writeFileSync(join(root, 'algorithms/a/plate/plate.ts'), "const a = { label: 'Heap size', hint: 'Still owed' };");
  const head = 'schema: algoglyph.texts-i18n/v1\nlocale: cs\nprovenance: {authored_by: test}\n';
  const wing = () => 'graphs';
  it('ships each text to every area that says it, with the texts that stay the same', () => {
    writeFileSync(join(dir, 'a.yaml'), `${head}same: [MCP server]\ntexts: {Heap size: Velikost haldy, Heap size@big: Velká halda}\n`);
    writeFileSync(join(dir, 'owed.txt'), '# a note\nStill owed\n');
    const want = catalogueTexts(root, wing);
    const t = readTexts(root, 'cs');
    expect(t.errors).toEqual([]);
    expect(judgeTexts(want, t)).toEqual([]);
    expect(tables(want, t)).toEqual({ shared: {}, flow: { 'MCP server': 'MCP server', 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda' }, graphs: { 'Heap size': 'Velikost haldy', 'Heap size@big': 'Velká halda' } });
  });
  it('names a file it cannot read, a file of another schema and a text given twice', () => {
    writeFileSync(join(dir, 'b.yaml'), 'texts: [');
    writeFileSync(join(dir, 'c.yaml'), 'texts: {}\n');
    writeFileSync(join(dir, 'd.yaml'), `${head}texts: {Heap size: Jinak}\n`);
    expect(readTexts(root, 'cs').errors.map((e: { code: string }) => e.code)).toEqual(['bad-file', 'bad-file', 'duplicate']);
    expect(readTexts(root, 'xx')).toEqual({ texts: new Map(), same: new Map(), also: new Map(), owed: [], errors: [] });
  });
});

describe('texts that come from data', () => {
  it('ship with the area their file names, and one translated elsewhere may ship there too', () => {
    const root = mkdtempSync(join(tmpdir(), 'shown-'));
    const dir = join(root, TEXTS_DIR('cs'));
    mkdirSync(dir, { recursive: true });
    const head = 'schema: algoglyph.texts-i18n/v1\nlocale: cs\nprovenance: {authored_by: test}\n';
    writeFileSync(join(dir, 'a.yaml'), `${head}texts: {Heap size: Velikost haldy}\n`);
    writeFileSync(join(dir, 'shown-ide.yaml'), `${head}texts: {From a tool: Z nástroje}\nalso: [Heap size]\n`);
    writeFileSync(join(dir, 'shown-mcp.yaml'), `${head}also: [Heap size, Nobody says it]\n`);
    const want = new Map([['Heap size', { areas: new Set(['graphs']), files: ['x.ts'] }]]);
    const t = readTexts(root, 'cs');
    expect(shownArea('a.yaml')).toBeNull();
    expect(judgeTexts(want, t).map((e: { code: string; message: string }) => `${e.code} ${e.message}`)).toEqual(['orphan "Nobody says it" is listed under also and has no translation']);
    expect(tables(want, t)).toEqual({ shared: {}, graphs: { 'Heap size': 'Velikost haldy' }, ide: { 'Heap size': 'Velikost haldy', 'From a tool': 'Z nástroje' }, mcp: { 'Heap size': 'Velikost haldy' } });
    expect([areaFile('cs', 'ide'), areaFile('cs', 'p/dijkstra')]).toEqual(['cs/texts/ide.json', 'cs/texts/p/dijkstra.json']);
  });
  it('are owed by name, by shape or as the catalogue\'s prose, and refused otherwise', () => {
    const at = (text: string) => ({ text, where: 'dom' });
    const lists = { owed: ['{0} rows of the table'], shown: [shape('the sum is 12.5 here')], prose: 'Watch the queue in the trace.' };
    expect(judgeShown([at('3 rows of the table'), at('the sum is 7 here'), at('the queue in the trace'), at('Dijkstra')], lists)).toEqual([]);
    expect(judgeShown([at('3 rows of the table · a text of nobody')], lists)).toHaveLength(1);
    expect(judgeShown([at('Watch the queue')], { owed: [], shown: [] })).toHaveLength(1);
  });
  it('take the Czech a package has, by the fingerprint of its English', () => {
    const model = { entries: CATALOGUE.entries.filter((e) => ['dijkstra', 'crystal-diffraction'].includes(e.id)) };
    const own = packageTexts(process.cwd(), 'cs', model);
    expect(own.dijkstra['O(E log V) with a binary heap']).toBe('O(E log V) s binární haldou');
    expect(packageTexts(process.cwd(), 'xx', model)).toEqual({});
    const e = model.entries.find((x) => x.id === 'dijkstra')!;
    const prose = entryProse(e);
    expect(prose.complexity).toEqual(['O(E log V) with a binary heap']);
    const debt = catalogueDebt(model, own, new Set(prose.interaction));
    expect(debt['dijkstra.complexity']).toBeUndefined();
    expect(debt['dijkstra.interaction']).toBeUndefined();
    expect(debt['dijkstra.claims']).toBeGreaterThan(0);
    expect(entryProse({})).toEqual({});
    expect(costs(model, own, new Map(), 'cs')).toEqual({ 'O(E log V) with a binary heap': 'O(E log V) s binární haldou' });
    // a badge shows a part of the line, without the words of its case
    const line = 'linear best, about n keys on average; extra space n bits';
    const texts = new Map([[line, { to: 'lineárně nejlépe, průměrně asi n klíčů; paměť navíc n bitů' }]]);
    expect(costs({ entries: [{ id: 'x', complexity: line }, { id: 'y', complexity: 'owed still' }, { id: 'z' }] }, {}, texts, 'cs')).toEqual({
      'linear best, about n keys on average': 'lineárně nejlépe, průměrně asi n klíčů', linear: 'lineárně', 'about n keys': 'asi n klíčů',
      'extra space n bits': 'paměť navíc n bitů', 'n bits': 'n bitů',
    });
    const [a, b] = ['One limit.', 'Another limit.'];
    const listed = { entries: [{ id: 'x', status: 'live', taxonomy: 'graphs/y', algorithm: { limitations: [a, b] } }, { id: 'z', status: 'planned', taxonomy: 'graphs/y' }] };
    expect(joined(listed, { x: { [a]: 'Jedna mez.' } }, new Map([[b, { to: 'Druhá mez.' }]]))).toEqual({ graphs: { 'One limit. Another limit.': 'Jedna mez. Druhá mez.' } });
    expect(joined(listed, {}, new Map([[b, { to: 'Druhá mez.' }]]))).toEqual({});
    const words = toolWords(process.cwd(), 'cs', new Map([['dijkstra', { title: 'Dijkstrův algoritmus' }]]), model);
    expect(words('Union-find lab')).toBe('Laboratoř union-find');
    expect(words('A title nobody wrote')).toBeUndefined();
    expect(words('Union-find lab Capability algoglyph.union-find v1.')).toBe('Laboratoř union-find Schopnost algoglyph.union-find v1.');
    expect(words('A title nobody wrote. Capability algoglyph.x v1.')).toBeUndefined();
    const lessons = lessonTexts(process.cwd(), model, own);
    expect(Object.keys(lessons)).toEqual(expect.arrayContaining([prose.objectives[0]]));
    expect(lessons['O(E log V) with a binary heap']).toBeUndefined();
  });
  it('hold a list of the catalogue\'s debt that says exactly what is owed and only shrinks', () => {
    expect(readDebt('# note\na.notes 2\n')).toEqual({ 'a.notes': 2 });
    const codes = (...a: unknown[]) => judgeDebt(...a).map((e: { code: string }) => e.code);
    expect(codes({ a: 1 }, { a: 1 }, { a: 2 })).toEqual([]);
    expect(codes({ a: 2 }, { a: 1 })).toEqual(['missing']);
    expect(codes({}, { a: 1 })).toEqual(['owed-paid']);
    expect(codes({ a: 1, b: 1 }, { a: 1, b: 1 }, { a: 1 })).toEqual(['owed-grew']);
  });
  it('say in Czech what every served capability does and takes, with a package in Czech or without one', () => {
    const { model: all } = loadCatalogue('.', { code: false });
    const { texts, same } = readTexts('.', 'cs');
    const say = new Say({ ...Object.fromEntries([...texts].map(([k, v]: [string, { to: string }]) => [k, v.to])), ...Object.assign({}, ...Object.values(packageTexts('.', 'cs', all))) });
    const caps: { id: string; summary: string; cell?: { params?: { path: string; label?: string; help?: string }[] } }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities;
    const shown = caps.flatMap((c) => [[c.id, c.summary], ...(c.cell?.params ?? []).flatMap((p) => [[`${c.id} ${p.path}`, p.label ?? ''], [`${c.id} ${p.path}`, p.help ?? '']])]);
    const english = shown.map(([where, t]) => [where, t.replace(/\s+/g, ' ').trim()]).filter(([, t]) => t && !same.has(t) && say.say(t) === undefined);
    expect(shown.length).toBeGreaterThan(caps.length); // the controls are read, not only the descriptions
    expect(english).toEqual([]);
  });
  it('reach the livebooks whole: a cell opens for any capability, and its page loads no plate', async () => {
    const V: { localeFiles: (r: string, l: string) => Map<string, string> } = await import(String('../scripts/lib/vite-locales.mjs'));
    const book = new Say(JSON.parse(V.localeFiles('.', 'cs').get('cs/texts/book.json')!));
    const { same } = readTexts('.', 'cs');
    const caps: { summary: string; cell?: { params?: { label?: string; help?: string }[] } }[] = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities;
    const shown = caps.flatMap((c) => [c.summary, ...(c.cell?.params ?? []).flatMap((p) => [p.label ?? '', p.help ?? ''])]).map((t) => t.replace(/\s+/g, ' ').trim());
    expect(shown.filter((t) => t && !same.has(t) && book.say(t) === undefined)).toEqual([]);
  });
  it('look a paragraph up before inline code breaks it, and leave one without a translation alone', () => {
    const say = new Say({ 'Search from `start`.': 'Hledá od `start`.', '{0}: show as': '{0}: zobrazit jako', Keys: 'Klíče' });
    expect(paragraphs('Search from `start`.')).toBe('Search from `start`.');
    setPage(say);
    expect(paragraphs('Search from\n`start`.\n\nAnother one.')).toBe('Hledá od `start`.\n\nAnother one.');
    expect([...say.missing.keys()]).toEqual([]);
    expect(say.say('Keys: show as')).toBe('Klíče: zobrazit jako');
    // a step's number before a text is no part of it, and a text nobody translated is still missing
    expect(say.say('2: Keys')).toBe('2: Klíče');
    expect(say.say('2: each column divided')).toBeUndefined();
    expect([...say.missing.keys()]).toEqual(['each column divided']);
  });
  it('show a tool by the Czech title of the entry it runs', () => {
    const titles = toolTitles(process.cwd(), new Map([['dijkstra', { title: 'Dijkstrův algoritmus' }]]));
    expect(titles).toEqual({ "Dijkstra's algorithm": 'Dijkstrův algoritmus' });
    expect(toolTitles('/nowhere', new Map())).toEqual({});
  });
  it('meets the English rest of a line the page joined to Czech words', () => {
    const page = (...l: string[]) => l.map((text) => ({ text, where: 'button' }));
    const known = { same: ['{0} Hz'], names: readNames('# why\nDijkstra = a person\'s name\n') };
    const ui: [string, string][] = [['Try:', 'Zkusit:'], ['against', 'proti'], ['Model', 'Model'], ['All', 'Vše']];
    const met = (cs: string, en: string) => judgeJoined(page(cs), page(en), ui, known).map((x: { text: string }) => x.text);
    expect(met('Zkusit: The opening set too low', 'Try: The opening set too low')).toEqual(['Zkusit: The opening set too low']);
    expect(met('Error proti noise', 'Error against noise')).toEqual(['Error proti noise']);
    // the rest in Czech, a name, a number, a line of another page and a word inside a word are right
    expect(met('Zkusit: Otevření nastavené moc nízko', 'Try: The opening set too low')).toEqual([]);
    expect(met('Zkusit: Dijkstra', 'Try: Dijkstra')).toEqual([]);
    expect(met('Zkusit: 440 Hz', 'Try: 440 Hz')).toEqual([]);
    expect(met('Zkusit: The opening', 'Try: Another')).toEqual([]);
    expect(met('Všechno here', 'Allchno here')).toEqual([]);
  });
  it('reads the badge of what a run established, the one .mjs file whose words a page shows by themselves', () => {
    const label = 'Implementation conformance-tested; Lean proves the model, not this Rhai';
    expect(catalogueTexts(process.cwd(), () => 'sorting').get(label)?.files).toEqual(['src/contract/registry.mjs']);
    expect(readTexts(process.cwd(), 'cs').texts.get(label)?.to).toMatch(/Lean dokazuje model/);
  });
  it('holds a Czech page against its English twin, a single word too', () => {
    const page = (...l: string[]) => l.map((text) => ({ text, where: 'button' }));
    const known = { same: ['{0} Hz', 'Model'], names: readNames('# why\nDijkstra = a person\'s name\n') };
    const all = page('Copy', 'Kopírovat', 'Model', '440 Hz', 'Dijkstra', 'src/core/say.ts', 'n log² n', 'mcp ❯', 'Points<1, 1>', 'Model · Dijkstra', 'Model · Copy');
    expect(judgeAlike(all, all.filter((x) => x.text !== 'Kopírovat'), known).map((x: { text: string }) => x.text)).toEqual(['Copy', 'Model · Copy']);
    expect(judgeAlike(all, [], known)).toEqual([]);
    // one part of a joined text left in English, beside a name that is not
    expect(judgeAlike(page('AVL strom · height 0', 'AVL strom · výška 0', 'Model · 440 Hz'), page('AVL tree · height 0', 'Model · 440 Hz'), known).map((x: { text: string }) => x.text)).toEqual(['AVL strom · height 0']);
    // a product in a paragraph reads alike, and a paragraph left in English does not pass for it
    const p = (text: string) => [{ text, where: 'p' }];
    expect(judgeAlike(p('Zmenší se o 1 − 2 · rate + rate² · weights na vzorek'), p('It shrinks by 1 − 2 · rate + rate² · weights a sample'), known)).toEqual([]);
    expect(judgeAlike(p('It shrinks by 2 · rate a sample'), p('It shrinks by 2 · rate a sample'), known)).toHaveLength(1);
    // so is what explains a term of a list: a product there is no label of its own, and English left in it is still met
    expect(judgeAlike(page(': tries = n · (1 + položení)'), page(': tries = n · (1 + placements)'), known)).toEqual([]);
    expect(judgeAlike(page(': tries = n · (1 + placements)'), page(': tries = n · (1 + placements)'), known)).toHaveLength(1);
    // an exponent is a formula, and a word in one is still a word; so is a hex number beside a word
    const at = (where: string, ...l: string[]) => { const x = l.map((text) => ({ text, where })); return judgeAlike(x, x, known).map((y: { text: string }) => y.text); };
    expect(at('sup', 'iπ', 'λt', '−ζπ/√(1 − ζ²)', 'i(kx − ωt)', '2πi(hu + kv + lw)', '−2πix sin θ/λ', '−2 acosh(ω/ω', '−iEₙt', 'iΔqX/ħ', '−mv²/2kT')).toEqual([]);
    expect(at('sup', 'th', 'up to 2', '2 runs', 'rate·t', 'Copy')).toEqual(['th', 'up to 2', '2 runs', 'rate·t', 'Copy']);
    expect(at('p', 'iψ kT', '/2n_i) + asinh(N')).toEqual(['iψ kT']);
    expect(at('dd', '40c248ed d016bb62', '184b1ba8')).toEqual([]);
    expect(at('dd', 'deadbeef', '40c248ed word', 'effaced1 run')).toEqual(['deadbeef', '40c248ed word', 'effaced1 run']);
    expect(() => readNames('Copy')).toThrow('gives no reason');
  });
  it('gives a wing the words of its own tags', () => {
    const model = { entries: [{ status: 'live', taxonomy: 'sorting/heap', tags: ['heap', 'bfs'] }, { status: 'planned', taxonomy: 'graphs', tags: ['heap'] }] }; // a planned one has its page too
    expect(tagTexts(model, readTags('# tags\nheap = halda\nbfs = bfs'))).toEqual({ sorting: { heap: 'halda', bfs: 'bfs' }, graphs: { heap: 'halda' } });
  });
});
