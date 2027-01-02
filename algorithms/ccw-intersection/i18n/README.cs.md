---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ccw-intersection (i18n/*.md, algorithm.rhai, contract.json), algorithms/ccw-intersection/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ccw-intersection
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Orientace a průsečík úseček

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ccw-intersection?file=algorithms%2Fccw-intersection%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zjistí, zda tři body zatáčejí doleva, a z toho, zda dvě úsečky mají společný bod.

## Proč na tom záleží

Mapa musí vědět, zda obrys území nekříží sám sebe, protože „uvnitř“ pak neznamená to, co si myslí
člověk, který ho nakreslil: střed hvězdy nakreslené jedním tahem se počítá jako venek. Deska plošných
spojů musí vědět, zda se dvě cesty nedotýkají, hra zase, zda dráha nenaráží do zdi. Pokaždé jde o to,
zda dvě úsečky mají společný bod, a odpověď musí být přesná: zaokrouhlená směrnice udělá z minutí
o jednotku zásah.

## Jak to funguje

Orientace tří bodů je znaménko jednoho vektorového součinu: kladné při zatáčce doleva, záporné při
zatáčce doprava, nula, když leží na jedné přímce. Dvě úsečky se kříží právě tehdy, když koncové body
každé z nich leží na opačných stranách přímky té druhé. Když je některý z testů nulový, úsečky se
dotýkají právě tehdy, když ten koncový bod leží na druhé úsečce. Není tu směrnice ani dělení, takže
svislé úsečky ani úsečky na společné přímce nepotřebují zvláštní případ.

Tato deska testuje každou dvojici, takže množství práce určuje jen n; zametací metody na stránkách
#/p/general-sweep a #/p/orthogonal-sweep najdou stejné dvojice a testují přitom jen úsečky, které se
stanou sousedy. Vstup Lattice klade koncové body na hrubou mřížku, kde úsečky sdílejí konce, dotýkají
se a překrývají se na jedné přímce: na celočíselných souřadnicích je každý test přesný.

### Krok za krokem

1. Vezmi dvě úsečky, ab a cd, a pro body c a d zjisti znaménko vektorového součinu vůči přímce ab: vlevo, vpravo, nebo na přímce.
2. Totéž udělej pro body a a b vůči přímce cd.
3. Leží-li c a d na opačných stranách přímky ab a zároveň a a b na opačných stranách přímky cd, úsečky se kříží.
4. Je-li znaménko nulové, leží ten koncový bod na přímce druhé úsečky; úsečky se dotýká právě tehdy, když leží i v obdélníku kolem ní.
5. Udělej to pro každou dvojici po řadě a zapiš dvojice, které se potkávají.

```math
o(a, b, c) = (b_x - a_x)(c_y - a_y) - (b_y - a_y)(c_x - a_x)
```

To je vektorový součin pro bod c vůči přímce ab: vlevo kladný, vpravo záporný a na přímce nula.

## Předpoklady

- segments je seznam 2 až 300 úseček [x1, y1, x2, y2] z celých čísel o velikosti nejvýš 100 000 000, každá se dvěma různými konci; úsečky se smějí opakovat, dotýkat i překrývat.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `segments` | [array] | `[[0, 0, 4, 4], [0, 4, 4, 0], [4, 4, 6, 2], [2, 2, 3, 3], [5, 5, 7, 7], [1, -1, 1, 5]]` | nejvýše 300 položek | úsečky [x1, y1, x2, y2] z celých čísel o velikosti nejvýš 100 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `count` | celé číslo |
| `orientation_tests` | celé číslo |
| `pairs` | [array] |
| `pairs_tested` | celé číslo |

## Složitost

**čtyři testy orientace na dvojici, 2n(n − 1) pro n úseček**

Testuje se každá dvojice, ať je vstup jakýkoli: n(n − 1)/2 dvojic, každá čtyřmi testy orientace. Pro
stovky úseček to stačí, pro milion je to pomalé; tam zametací přímka testuje jen úsečky, které se
stanou sousedy. Rostou i čísla: vektorový součin potřebuje asi dvakrát tolik číslic co souřadnice.
Proto jsou souřadnice omezené a jádro v Rustu počítá ve 128 bitech.

## Cíle učení

- Přečíst orientaci tří bodů ze znaménka jednoho vektorového součinu: kladné je zatáčka doleva, záporné zatáčka doprava a nula znamená body na jedné přímce.
- Rozhodnout, zda se dvě úsečky kříží, podle toho, zda koncové body každé leží na opačných stranách přímky té druhé, a při nulovém testu podle toho, zda ten koncový bod leží na druhé úsečce.
- Vysvětlit, proč test nepotřebuje směrnici ani dělení, a proto svislé úsečky ani úsečky na jedné přímce nejsou zvláštní případ.

## Časté omyly

- Dvě úsečky se kříží, kdykoli konce jedné leží na opačných stranách přímky druhé; to ale říká jen, že je přeťatá přímka, a test proto musí platit oběma směry.
- Nulová orientace znamená, že se úsečky dotýkají; ve skutečnosti jen klade bod na přímku druhé úsečky a o tom, zda leží na úsečce, rozhoduje obdélník kolem ní.
- Test potřebuje směrnice a tolerance zaokrouhlení; na celých číslech je ale jeden vektorový součin přesný a svislá úsečka není výjimka.

## Cvičení

- **one-side-only** · Ptej se jen na to, zda koncové body druhé úsečky leží na opačných stranách přímky té první. Spusť to a najdi, kde obě úsečky tohoto zadání leží a proč je přeťatá přímka, ale úsečka ne.
- **forget-the-box** · Přijmi nulovou orientaci, aniž by ses ptal(a), zda koncový bod leží v obdélníku kolem úsečky. Najdi dvojici referenčního zadání, která je teď v seznamu, ačkoli úsečky mají společnou jen přímku.
- **check-lies** · Znovu zapomenutý obdélník, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční zadání a porovnej šest dvojic s nákresem úseček.
2. Úsečky 0 a 4 leží na jedné přímce, a přesto v seznamu nejsou. Který test je nulový a co říká obdélník?
3. Spusť případ `star-outline`: sousedé sdílejí roh a v seznamu jsou i všechny ostatní dvojice, obrys tedy kříží sám sebe. Potom spusť `square-outline`: v seznamu jsou jen sousedé.
4. Spusť případ `miss-by-one-at-the-bound` a spočítej jeho vektorový součin v číslech s plovoucí čárkou.
5. Spusť rozbité varianty a přečti si, co o každé dvojici říká nezávislý soudce.

## Co kontroluje nezávislé orákulum

- `pairs-by-separation`: pairs obsahuje právě ty dvojice úseček, které neodděluje žádná přímka, každou jednou s i < j a ve vzestupném pořadí
- `count-is-the-pairs-listed`: count je počet uvedených dvojic
- `tests-are-the-closed-form`: každá dvojice se testuje jednou, čtyřmi testy orientace: n(n − 1)/2 dvojic a 2n(n − 1) testů

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu na celočíselných bodech. Test ze čtyř orientací a obdélníku odpoví ano právě tehdy, když dvě úsečky s různými konci mají společný bod, a to oběma směry (nehlásí nic, co se nepotkává, a nic nevynechá); šest dvojic referenčního zadání jsou právě ty, které se potkávají. Není dokázáno, že tento test počítá algorithm.rhai, soudce v JavaScriptu nebo jádro v Rustu, ani uvedené počty; shodu Rhai ověřuje soudce, referenční případy a rozbité varianty.

## Poznámky pro výuku

Začni třemi body a tužkou: jdeš-li z a do b, leží c vlevo, nebo vpravo? Odpoví znaménko jednoho
vektorového součinu. Pak nakresli úsečku, jejíž přímku protíná jiná úsečka daleko za jejím koncem, a
nech třídu říct, proč se test musí ptát z obou stran. Nulu nech nakonec: neznamená, že se úsečky
dotýkají, jen že bod leží na přímce. Soubor v Leanu dokazuje oba směry: že se uvedená dvojice opravdu
potkává a že žádná potkávající se dvojice nechybí.

## Přístupnost

Výsledkem je seznam dvojic čísel úseček a tři počty, takže se dá číst i bez obrázku. Každý krok běhu má
popisek, který jmenuje dvě úsečky, jež se potkávají. Posuvník Krok se ovládá šipkami a nic se nesděluje
jen barvou.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"segments":[[0,0,4,4],[0,4,4,0],[4,4,6,2],[2,2,3,3],[5,5,7,7],[1,-1,1,5]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ccw-intersection) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ccw-intersection) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ccw-intersection?file=algorithms%2Fccw-intersection%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"segments":[[0,0,4,4],[0,4,4,0],[4,4,6,2],[2,2,3,3],[5,5,7,7],[1,-1,1,5]]}' \| just capabilities invoke algoglyph.ccw-intersection -` |
| HTTP | `POST /capabilities/algoglyph.ccw-intersection/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ccw-intersection` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:3b93abd2be9c419274bbc6f38d354489c5209df70da9cdbcd9787cf0b322fdc4` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ccw-intersection/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:d09cd04bd9e40d1aa7a246e5a829640134e9f9e532c5136b0433d70b0a8b67b1` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
