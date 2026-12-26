---
# Derived by `node scripts/i18n.mjs --write` from algorithms/butterworth-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/butterworth-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: butterworth-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Butterworthův filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/butterworth-filter?file=algorithms%2Fbutterworth-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dolní nebo horní propust, jejíž zesílení zůstává tak rovné, jak řád dovolí, a klesá bez zvlnění.

## Proč na tom záleží

Každý, kdo měří nebo nahrává, chce zahodit, co leží nad nějakou frekvencí, a zbytek nechat, jak byl. Většina
jednoduchých filtrů zabarví i to, co nechají. Tenhle to nechá tak rovné, jak jeho počet pólů dovolí, a
proto je v tolika přístrojích výchozí.

## Jak to funguje

Zesílení na frekvenci w, je-li mezní frekvence 1, je 1/√(1 + w^(2·`order`)): rovné u nuly, √½ na mezní frekvenci pro každý řád a za ní tím strmější, čím je řád vyšší. Póly leží rovnoměrně na půlce kružnice. Dva, které se zrcadlí, tvoří sekci druhého řádu s tlumením 2·sin(π(2k + 1)/(2·`order`)); z lichého řádu zbude jedna prvního řádu. Bilineární transformace udělá z každé rovnici mezi vzorky a ohne frekvence tak, že polovina vzorkovací frekvence stojí za nekonečno; mezní frekvence vzatá jako tan(π·`cutoff`/`sample_rate`) ji vrátí tam, kde byla žádaná. `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. Signál prochází jednou sekcí po druhé. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

### Krok za krokem

1. Převeď mezní frekvenci na tangens `k` jejího úhlu, aby ji transformace vrátila na místo.
2. Pro lichý `order` udělej sekci s jedním pólem.
3. Pro každou dvojici pólů vezmi tlumení z jejího úhlu na kružnici a udělej sekci se dvěma.
4. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

## Předpoklady

- samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.
- sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.
- order je celé číslo od 1 do 8.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cutoff` | číslo | `12000` | od 0.001, do 4990000 | kde je zesílení odmocnina z poloviny, od 0,001 do 0,499 vzorkovací frekvence |
| `highpass` | ano, nebo ne | `false` |  | true nechá to, co leží nad mezní frekvencí, false to, co pod ní |
| `order` | celé číslo | `3` | od 1, do 8 | počet pólů, 1 až 8: každý 6 dB na oktávu |
| `sample_rate` | číslo | `48000` | od 1, do 10000000 | vzorků za sekundu, 1 až 1e7 |
| `samples` | seznam čísel | `[1, 1, 1, 1, … 8 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `sections` | seznam záznamů (a1, a2, b0, b1, b2) |
| `steps` | seznam záznamů (first, n, value) |

## Složitost

**O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech**

Sekce stojí pět násobení na vzorek, ať je mezní frekvence jakákoli. Osm pólů jich potřebuje dvacet; filtr bez
zpětné vazby stejně strmý by potřeboval sto i víc.

## Cíle učení

- Vysvětlit, proč rovnoměrně rozložené póly dají zesílení bez zvlnění.
- Rozdělit filtr libovolného řádu na sekce o dvou pólech a říct, proč se to dělá.
- Předvídat, co strmější hrana stojí v čase.

## Časté omyly

- Mezní frekvence není místo, kde filtr začíná působit; výkon je tam už poloviční, ať je řád jakýkoli.
- Vyšší řád není prostě lepší; déle zvoní a na hraně víc překmitne.
- Dva filtry druhého řádu za sebou nejsou jeden čtvrtého; tlumení se liší.

## Cvičení

- **same-damping** · Dej oběma sekcím filtru čtvrtého řádu tlumení druhého řádu, spusť ho a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zesílení na mezní frekvenci klesne na polovinu tam, kde má být odmocnina z poloviny.
- **check-lies** · První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/butterworth-filter) a spusť požadavek
níže, jediné lupnutí jedním pólem na čtvrtině vzorkovací frekvence. `value` je polovina, znovu polovina a
pak nic. Změň `order` na 3 a lupnutí doznívá se střídavým znaménkem.

```json input
{"samples":[1,0,0,0,0,0],"sample_rate":48000,"cutoff":12000,"order":1,"highpass":false}
```

## Co kontroluje nezávislé orákulum

- `maximally-flat`: čtverec zesílení je na každé zkoušené frekvenci 1 / (1 + w^(2 řád)), w měřeno od mezní frekvence
- `poles-from-the-circle`: součin sekcí dá mnohočleny pólů na kružnici, nejtlumenější sekce je první
- `signal-obeys-the-whole-filter`: hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že čtverce velikostí jmenovatelů sekcí se pro řády dva, tři a čtyři vynásobí na 1 + w^(2 řád), že transponovaný tvar dává totéž co rovnice a že ji splňuje jen výstup, že výstup váženého součtu je vážený součet výstupů, že ustálená konstanta projde sekcí dolní propusti beze změny a že filtry prvního a třetího řádu v referenčních případech dají přesně uvedené zlomky. Nic nedokazuje rovnost nad čtvrtým řádem, stabilitu sekce, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Vynásobte na papíře velikosti dvou sekcí čtvrtého řádu, když čtverce tlumení dají v součtu 4 a v součinu 2,
a sledujte, jak prostřední mocniny zmizí. Soubor v Leanu má týž krok jako `flat_four`. Pak ať třída hádá,
co dají na mezní frekvenci dva filtry druhého řádu za sebou, a spusťte první rozbité cvičení.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cutoff":12000,"highpass":false,"order":3,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.butterworth-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/butterworth-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/butterworth-filter?file=algorithms%2Fbutterworth-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"order":3,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.butterworth-filter -` |
| HTTP | `POST /capabilities/algoglyph.butterworth-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_butterworth-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:657d791070055ca06ecb8732f7c22ec70b5b0996ee3034fe61e6bc631beb0299` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/butterworth-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a8033e2fd6281794978bf77628b6a2efdf7c077ad8c339c7f941f2e4cc5a0c6e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
