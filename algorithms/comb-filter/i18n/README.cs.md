---
# Derived by `node scripts/i18n.mjs --write` from algorithms/comb-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/comb-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: comb-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Hřebenový filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/comb-filter?file=algorithms%2Fcomb-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zvuk a jeho vlastní ozvěna: výšky v pravidelných rozestupech zesílí a ty mezi nimi zmizí.

## Proč na tom záleží

Kdekoli jde zvuk nebo rádiová vlna dvěma cestami, potká sama sebe. Hřeben je to, co s ní to setkání udělá. Kdo
zná zpoždění, může ho využít: vzít brum i se všemi násobky, rozeznít strunu, nebo ozvěnu zase odstranit.

## Jak to funguje

Linka o `delay` vzorcích drží, co se do ní vložilo. U každého vzorku se vezme její konec. `back` krát tento konec se přičte ke vzorku a vloží dopředu; `forward` krát tento konec se přičte k tomu, co jde ven. Se samotným `forward` je ozvěna jedna a ruší výšky, kterým se do linky vejde o půl otáčky víc. Se samotným `back` se ozývá i ozvěna a zvoní výšky, které v lince udělají celé otáčky. Je-li `forward` opakem `back`, obě se zruší a signál projde, jak přišel. `steps` drží pro každý vzorek konec linky, vložené a hodnotu, která jde ven; `peak` je velikost největší hodnoty.

### Krok za krokem

1. Vezmi, co stojí na konci linky.
2. Vlož vzorek a zisk back krát ten konec.
3. Vydej to, co se vložilo, a zisk forward krát týž konec.

```math
u_n = x_n + b\,u_{n-D}, \qquad y_n = u_n + f\,u_{n-D}
```

Vkládá se u, tedy vzorek plus zisk back b krát konec linky, který se vložil před D vzorky. Ven jde y,
tedy u plus zisk forward f krát týž konec.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- forward je od -1 do 1, back od -0,999 do 0,999 a delay celé číslo od 1 do 1024.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `back` | číslo | `0.5` | od -0.999, do 0.999 | kolik z konce linky se vrací dovnitř, -0,999 až 0,999 |
| `delay` | celé číslo | `2` | od 1, do 1024 | délka linky ve vzorcích, 1 až 1024 |
| `forward` | číslo | `0` | od -1, do 1 | kolik z konce linky se přičte k tomu, co jde ven, -1 až 1 |
| `samples` | seznam čísel | `[16, 0, 0, 0, … 8 položek]` | nejvýše 4096 položek | signál, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `peak` | číslo |
| `steps` | seznam záznamů (end, fed, n, value) |

## Složitost

**O(n) pro n vzorků, v paměti na jednu zpožďovací linku**

Dva součiny a dva součty na vzorek, ať je linka jakkoli dlouhá. Se zpožděním roste jen paměť.

## Cíle učení

- Říct z délky linky, kde stojí zuby.
- Rozeznat podle tvaru zubů jednu ozvěnu od ozvěny, která se ozývá znovu.
- Zrušit hřeben jiným hřebenem.

## Časté omyly

- Delší linka zuby nezvýší; jen je přiblíží k sobě.
- Jedna ozvěna v plné síle nezdvojí každou výšku; některé úplně odstraní.
- Vrácená ozvěna musí být slabší než zvuk; v plné síle nikdy neskončí.

## Cvičení

- **feed-the-sample** · Vkládej do linky holý vzorek, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Ozvěna přijde jednou a dost.
- **check-lies** · Tvrď, že vrchol je nula, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/comb-filter) a spusť požadavek níže, jedno
lupnutí o síle 16 linkou dvou vzorků, která vrací polovinu svého konce. Hodnoty jsou 16, 0, 8, 0, 4, 0, 2, 0.
Nastav `forward` na -0,5 a lupnutí vyjde samotné.

```json input
{"samples":[16,0,0,0,0,0,0,0],"forward":0,"back":0.5,"delay":2}
```

## Co kontroluje nezávislé orákulum

- `sum-of-the-echoes`: každá hodnota je součet známých odpovědí na vzorky před ní
- `peak-is-the-loudest`: peak je velikost největší hodnoty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že pro každý signál, oba zisky a každou linku druhý hřeben s prohozenými zisky opačného znaménka vrátí signál přesně, když obě začnou se stejnou linkou, že za každou hodnotu dovnitř jde jedna ven, že sama smyčka od prázdné linky splňuje v každém vzorku rekurenci mezi vstupem a výstupem, že výstup je tedy vstup a jeho ozvěny s uvedenými vahami a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, kde zuby leží a jak jsou vysoké, že výstup zůstane omezený, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Tleskněte před dlouhou zdí a spočítejte zpoždění ozvěny. Ať třída odvodí, které výšky zeď zesílí, pak totéž
zpoždění nastavte na stránce a porovnejte.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co opouští linku, co se vkládá a co jde ven,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"back":0.5,"delay":2,"forward":0,"samples":[16,0,0,0,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/comb-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/comb-filter?file=algorithms%2Fcomb-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"back":0.5,"delay":2,"forward":0,"samples":[16,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.comb-filter -` |
| HTTP | `POST /capabilities/algoglyph.comb-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_comb-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:f794c16c4b16df126179ff9b0d98fe362ed6fc7556930bda599c20b6e73e9e92` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/comb-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:cba1b616e0f9c71293ad185e3b33fee07720093db8d7608d8a5a9d4f3bb13d6a` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
