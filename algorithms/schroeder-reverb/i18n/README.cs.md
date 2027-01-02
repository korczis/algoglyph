---
# Derived by `node scripts/i18n.mjs --write` from algorithms/schroeder-reverb (i18n/*.md, algorithm.rhai, contract.json), algorithms/schroeder-reverb/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: schroeder-reverb
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Schroederův dozvuk

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb?file=algorithms%2Fschroeder-reverb%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sál ze zpožďovacích linek: hřebeny vedle sebe tvoří dozvuk, fázovací filtry za sebou ho zaplní.

## Proč na tom záleží

Místnost bez ozvěn nikdo neslyší a počítat každou z nich nikdo nechce. Otázka je, jak málo dílů stačí, aby ucho
sálu uvěřilo. Schroederova odpověď je šest krátkých linek.

## Jak to funguje

Každý hřeben přičte ke vzorku svou vlastní hodnotu z doby před `delay` vzorky, vynásobenou ziskem. Zisk je `decay` umocněné na zpoždění, takže všechny hřebeny ztrácejí v každém vzorku stejný díl a doznívají spolu, ať jsou jakkoli dlouhé. `ring` je průměr hřebenů. Ten projde fázovacími filtry jedním po druhém: každý udělá z každé ozvěny řadu ozvěn se stejnou energií. `value` je to, co nakonec vyjde, sál, který se se suchým zvukem smíchá podle chuti. `gains` drží zisk každého hřebene, `tail` počet vzorků, po kterém mají ozvěny tisícinu síly, o 60 dB méně.

### Krok za krokem

1. Dej vzorek každému hřebenu: ten přičte svou hodnotu z doby před jedním zpožděním krát svůj zisk.
2. Vezmi průměr hřebenů.
3. Pošli ho fázovacími filtry, jedním po druhém.

```math
c_n = x_n + g\,c_{n-D}, \qquad r_n = \frac{1}{K} \sum_{k=1}^{K} c_n^{(k)}
```

Hřeben přičte ke vzorku svou hodnotu z doby před D vzorky krát svůj zisk g. K fázovacím filtrům jde r,
průměr K hřebenů.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- combs je 1 až 8 a allpasses nejvýš 4 celá čísla od 1 do 2048.
- decay je od 0 do 0,99999 a gain od -0,99 do 0,99.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `allpasses` | seznam celých čísel | `[1]` | nejvýše 4 položky | zpoždění fázovacích filtrů, žádné až 4 celá čísla od 1 do 2048 |
| `combs` | seznam celých čísel | `[3, 4]` | nejvýše 8 položek | zpoždění hřebenů ve vzorcích, 1 až 8 celých čísel od 1 do 2048 |
| `decay` | číslo | `0.8` | od 0, do 0.99999 | co z ozvěny zbude po jednom vzorku, 0 až 0,99999 |
| `gain` | číslo | `0.5` | od -0.99, do 0.99 | zisk fázovacích filtrů, -0,99 až 0,99 |
| `samples` | seznam čísel | `[16, 0, 0, 0, … 10 položek]` | nejvýše 4096 položek | suchý zvuk, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `gains` | seznam čísel |
| `steps` | seznam záznamů (n, ring, value) |
| `tail` | číslo |

## Složitost

**O(n · (c + a)) pro n vzorků, c hřebenů a a fázovacích filtrů**

Na každý vzorek jeden součin za hřeben a dva za fázovací filtr. Délka dozvuku nestojí nic: tři sekundy dají
stejnou práci jako třetina sekundy. Paměť potřebují jen linky.

## Cíle učení

- Říct, co pro sál dělají hřebeny a co fázovací filtry.
- Spočítat zisk hřebene z jeho zpoždění a z doby, po kterou má sál znít.
- Vysvětlit, proč zpoždění nemají mít společného dělitele.

## Časté omyly

- Hřebeny nemají stejný zisk; delší má menší, aby všechny dozněly spolu.
- Fázovací filtry dozvuk skoro neprodlouží; zahustí ho.
- Delší dozvuk není větší sál; velikost je ve zpožděních.

## Cvičení

- **one-gain-for-all** · Dej všem hřebenům zisk prvního, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Delší hřeben teď zní dál, když kratší už zmlkl.
- **check-lies** · Tvrď, že sál nezní vůbec, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb) a spusť požadavek níže,
lupnutí o síle 16 ve dvou hřebenech o třech a čtyřech vzorcích. Ozvěny stojí na 3, 4, 6, 8, 9 a 12 a každá je
tak vysoká, jak její okamžik žádá. Na 12 znějí oba hřebeny naráz. Teď dej do `allpasses` jedničku a nastav
`gain` na 0,5: žádný okamžik už není prázdný.

```json input
{"samples":[16,0,0,0,0,0,0,0,0,0,0,0,0],"combs":[3,4],"allpasses":[],"decay":0.5,"gain":0}
```

## Co kontroluje nezávislé orákulum

- `hall-of-added-echoes`: každá hodnota je součet toho, co vzorky před ní zanechaly v hřebenech a fázovacích filtrech
- `combs-die-together`: zisk každého hřebene je decay umocněné na jeho zpoždění a dozvuk končí na tisícině
- `allpasses-add-no-energy`: z fázovacích filtrů nevyjde víc energie, než do nich vešlo

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že hřeben, jehož zisk je decay umocněné na zpoždění, udělá z lupnutí ozvěny ležící na jediné křivce mocnin decay, že u hřebenů vedle sebe dají ozvěny jednoho okamžiku dohromady tuto mocninu krát počet hřebenů, jejichž zpoždění okamžik dělí, že jeden fázovací filtr vydá energii, která přišla, bez té, kterou drží jeho linka, že jejich řada nikdy nevydá víc energie, než dostala, a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že jsou ozvěny dost husté, jak dlouhý je dozvuk v sekundách, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Dejte každé skupině jeden hřeben: jedna tleská na každou třetí dobu, druhá na každou čtvrtou, pokaždé tišeji.
Ať třída řekne, kdy tlesknou spolu, a pak co by se stalo se třemi a šesti.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s průměrem hřebenů a hodnotou, takže nic nezávisí na
barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"allpasses":[1],"combs":[3,4],"decay":0.8,"gain":0.5,"samples":[16,0,0,0,0,0,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.schroeder-reverb) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/schroeder-reverb) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb?file=algorithms%2Fschroeder-reverb%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"allpasses":[1],"combs":[3,4],"decay":0.8,"gain":0.5,"samples":[16,0,0,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.schroeder-reverb -` |
| HTTP | `POST /capabilities/algoglyph.schroeder-reverb/invoke` (`just capabilities http`) |
| MCP | `algoglyph_schroeder-reverb` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:38756314af72b33ae851eb318578f0fe289d4e6457d544b037ec823c74b7f1da` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/schroeder-reverb/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3c520080351b4099e6b3cd82274a68cc74128c2d4c077d6d1a8134f22e2fef2c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
