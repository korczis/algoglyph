---
# Derived by `node scripts/i18n.mjs --write` from algorithms/inverse-transform-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/inverse-transform-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: inverse-transform-sampling
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Metoda inverzní transformace

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling?file=algorithms%2Finverse-transform-sampling%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Rovnoměrná čísla převedená na libovolné rozdělení otázkou, kde leží právě tolik jeho hmoty nalevo.

## Proč na tom záleží

Simulace potřebují čekací doby, energie, výšky a stroj dává jen rovnoměrná čísla. Kde je distribuční funkce
známá, nebo ji zastoupí naměřená data, je tohle nejprostší cesta od jednoho k druhému a jediná, která zachová
pořadí čísel.

## Jak to funguje

Rozdělení je řada sloupců mezi `edges`, každý s vahou. Průběžné součty vah říkají, kolik hmoty leží před každou hranou; rostou od 0 k celku. Číslo od 0 do 1 se vezme jako díl celku. Půlením se najde sloupec, ve kterém ho průběžný součet přeroste, a místo ve sloupci je tam, kde se spotřebuje jeho zbytek. Kde je hmoty hodně, součty rostou strmě a padne tam hodně čísel; sloupec bez váhy se překročí. `sums` drží hmotu před každou hranou a `steps` pro každé z `uniforms` číslo, jeho sloupec, jak daleko `within` ve sloupci leží a vylosovanou hodnotu.

### Krok za krokem

1. Sečti váhy sloupců zleva doprava.
2. Roztáhni číslo od 0 do 1 na celek vah.
3. Půlením najdi sloupec, ve kterém ho průběžný součet přeroste.
4. Jdi do sloupce tak daleko, jaký díl jeho váhy je zbytek čísla.

```math
x = e_i + \frac{u W - S_i}{w_i}\,(e_{i+1} - e_i)
```

Číslo u se roztáhne na celkovou váhu W. Co z něj zbude po součtu S sloupců před sloupcem i, děleno váhou
toho sloupce, říká, jak daleko mezi oběma hranami e sloupce x leží.

## Předpoklady

- edges je 2 až 1025 čísel v rozsahu ±1e6, každé aspoň o 0,001 nad předchozím, a weights o jedno méně, od 0 do 1e9 a ne všechna 0.
- uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | seznam čísel | `[0, 1, 2, 4]` | nejvýše 1025 položek | hrany sloupců zleva doprava, 2 až 1025 čísel v rozsahu ±1e6, každá aspoň o 0,001 nad předchozí |
| `uniforms` | seznam čísel | `[0.0625, 0.25, 0.5, 0.75, 0.875]` | nejvýše 4096 položek | jedno číslo od 0 těsně pod 1 pro každou hodnotu, nejvýš 4096 |
| `weights` | seznam čísel | `[1, 5, 2]` | nejvýše 1024 položek | váha každého sloupce, o jednu méně než hran, od 0 do 1e9, ne všechny 0; součet nemusí být 1 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (bar, u, value, within) |
| `sums` | seznam čísel |

## Složitost

**O(n) na sečtení n sloupců, O(log n) na každou hodnotu**

Součty se udělají jednou. Pak hodnota stojí asi deset pohledů na tisíc sloupců a dvacet na milion, nebo jediný
vzorec tam, kde je inverze známá.

## Cíle učení

- Vysvětlit, proč strmá část distribuční funkce zachytí hodně čísel.
- Vylosovat ručně hodnoty z několika sloupců.
- Obrátit distribuční funkci exponenciálního rozdělení na papíře.

## Časté omyly

- Obrací se distribuční funkce, ne hustota.
- Metoda náhodu nevyrábí; táž čísla dají vždy tytéž hodnoty.
- Sloupec bez váhy nevadí; funkce je tam plochá a hledání ho překročí.

## Cvičení

- **whole-forgotten** · Zapomeň číslo roztáhnout na celek vah, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Všechny hodnoty pak pocházejí z prvního sloupce.
- **check-lies** · Tvrď o každé hodnotě, že je z prvního sloupce, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling) a spusť
požadavek níže, tři sloupce s vahami 1, 5 a 2. Číslo 0,5 jsou 4 z 8. První sloupec spotřebuje 1, zbývají tedy
3 z 5 ve druhém a hodnota je 1,6. Číslo 0,75 první dva sloupce právě spotřebují a dá hranu 2.

```json input
{"edges":[0,1,2,4],"weights":[1,5,2],"uniforms":[0.0625,0.25,0.5,0.75,0.875]}
```

## Co kontroluje nezávislé orákulum

- `mass-is-the-number`: díl hmoty nalevo od každé hodnoty je číslo, ze kterého vznikla
- `value-in-a-weighted-bar`: každá hodnota leží v uvedeném sloupci, tak daleko, jak se tvrdí, a ten sloupec má váhu
- `sums-before-each-edge`: sums drží váhu nalevo od každé hrany

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že pro každou řadu sloupců a každé číslo pod celou plochou je hmota nalevo od vylosovaného místa právě to číslo, že tato hmota zleva doprava nikdy neklesá, že proto místo nejvýš v x pochází z čísla nejvýš rovného hmotě po x a místo za x z čísla aspoň takového, že sloupce mezi rostoucími hranami drží přesně zadané váhy a že každý referenční případ má uvedené hodnoty. Nic nedokazuje cokoli o zdroji čísel, o zaokrouhlování a hledání ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Ať se třída postaví podél zdi podle výšky a změří svá místa. Losujte čísla, ukazujte na místa a výšky si
pište. Pak nakreslete křivku dílů a najděte tytéž lidi tak, že ji přečtete ze strany.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na číslo s jeho sloupcem, dílem sloupce a hodnotou, takže nic
nezávisí na barvě. Posuvník kroků prochází čísla šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[0,1,2,4],"uniforms":[0.0625,0.25,0.5,0.75,0.875],"weights":[1,5,2]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.inverse-transform-sampling) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/inverse-transform-sampling) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling?file=algorithms%2Finverse-transform-sampling%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[0,1,2,4],"uniforms":[0.0625,0.25,0.5,0.75,0.875],"weights":[1,5,2]}' \| just capabilities invoke algoglyph.inverse-transform-sampling -` |
| HTTP | `POST /capabilities/algoglyph.inverse-transform-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_inverse-transform-sampling` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:55f989b26b8883f457af59740b8753d433b399ad4681cfa8d4711c8cba7e5d61` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/inverse-transform-sampling/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3fc5898799a810e1c8e250a59896c5f81459abeb4f5e7e5a9f18684bc9732707` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
