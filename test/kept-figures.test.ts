// What a translation may not lose (scripts/lib/kept-figures.mjs): numbers with their signs and units,
// mathematical signs and the names of the code. Each accepted difference is one Czech writes by rule.
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain module without types
import { figures, lostFigures, tightPercents } from '../scripts/lib/kept-figures.mjs';
// @ts-expect-error a plain module without types
import { judgeFigures } from '../scripts/lib/say.mjs';

const hard = '\u00a0';

describe('the figures of a text', () => {
  it('are its numbers with sign and unit, its signs and its code', () => {
    expect(figures('at 1,770 keys, 0.5 % and −89 dB')).toEqual(['1770', '0.5%', '−89dB', '−']);
    expect(figures('`x = 1` in test/a-claims.test.ts gives n − 1 ≤ 2²')).toEqual(['`x = 1`', 'test/a-claims.test.ts', '1', '2', '−', '≤', '²']);
  });

  it('leave out the holes a page fills in', () => {
    expect(figures('{0} of {1?key|keys} in 3 rows')).toEqual(['3']);
  });
});

describe('a translation', () => {
  it.each([
    ['1,770 keys', `1${hard}770 klíčů`], ['0.5 % off', `o 0,5${hard}% vedle`], ['10 000 steps', '10 000 kroků'],
    // one digit begins a number only before three groups and more: '1 500' may be two numbers
    ['9 460 730 472 580 800 m', '9 460 730 472 580 800 m'],
    ['1 500 keys', '1 z 500 klíčů'],
    // but a group that begins with a nought is never a number of its own
    ['2 000 shuffles', '2 000 zamíchání'],
    ['28 317.9 checks', '28 317,9 kontroly'],
    ['two 1s and a 0', 'dvě 1 a jedna 0'], ['1s apart', '1 s od sebe'],
    ['n - 1 keys', 'n − 1 klíčů'], ['the 1 at the end', 'jednička na konci'], ['up to 8 channels', 'až osm kanálů'],
    ['the ratio is 2 within 0.05', 'poměr je 2 s odchylkou do 0,05'], ['Light@physics 3', 'Světlo 3'],
    ['every 15 seconds, 15 s apart', 'každých 15 sekund, 15 s od sebe'],
    ['in the 1850s', 'v 50. letech 19. století'],
  ])('keeps %s in %s', (en, cs) => {
    expect(lostFigures(en, cs)).toEqual([]);
  });

  it.each([
    ['1,770 keys', '1,770 klíčů', ['1770']], ['at −89 dB', 'při 89 dB', ['−89dB', '−']], ['5 ms late', '5 s pozdě', ['5ms']],
    ['7 of 7 rows', '7 řádků', ['7']], ['n ≤ 40', 'n < 40', ['≤']], ['see `gcd` first', 'nejdřív viz dělitel', ['`gcd`']],
    ['0.05 apart', '0,5 od sebe', ['0.05']],
  ])('of %s as %s loses %j', (en, cs, lost) => {
    expect(lostFigures(en, cs)).toEqual(lost);
  });

  it('that lost one is named with its file, without the context of the key', () => {
    expect(judgeFigures('12 keys@plates', '12 klíčů', 'x.yaml')).toEqual([]);
    expect(judgeFigures('12 keys', '21 klíčů', 'x.yaml')).toEqual([{ code: 'figures', where: 'x.yaml', message: 'the translation of "12 keys" does not hold 12' }]);
  });

  it('asks for the space of a per cent, and leaves the adjective alone', () => {
    for (const t of ['na úrovni 99% je konec', 'výchozí (90%)', 'zbude 0,5%', '90% z něj']) expect(tightPercents(t), t).toHaveLength(1);
    for (const t of ['na úrovni 99 % je konec', 'od 0,5% kvantilu', '80% a 90% interval', '`50%`', `${5}${hard}%`]) expect(tightPercents(t), t).toEqual([]);
    expect(judgeFigures('at 90% it is', 'na 90% je', 'x.yaml')).toEqual([{ code: 'figures', where: 'x.yaml', message: 'the translation of "at 90% it is" lacks the space of a per cent ("90 %")' }]);
    expect(judgeFigures('at 90% it is', 'na 90 % je', 'x.yaml')).toEqual([]);
  });
});
