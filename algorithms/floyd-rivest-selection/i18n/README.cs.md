---
# Derived by `node scripts/i18n.mjs --write` from algorithms/floyd-rivest-selection (i18n/*.md, algorithm.rhai, contract.json), algorithms/floyd-rivest-selection/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: floyd-rivest-selection
locale: cs
review: draft
authored_by: "Codex agent"
---

# Floydův–Rivestův výběr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/floyd-rivest-selection?file=algorithms%2Ffloyd-rivest-selection%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal Codex agent; zatím jej nezkontroloval žádný člověk.

Využij menší vzorek k volbě pivotu při hledání klíče daného pořadí.

## Proč na tom záleží

Odhadni vhodný pivot z méně klíčů, když požadované pořadí leží blízko kraje.

## Jak to funguje

Má-li úsek více než 16 klíčů, vyber cílový index nejprve uvnitř posunutého okna. Potom rozděl
celý úsek. Tato varianta má jeden pivot a celočíselnou velikost vzorku. Každý krok uvádí meze
úseku a pás shodných klíčů od lt po gt včetně.

### Krok za krokem

Má-li úsek více než 16 klíčů, vyber cílový index nejprve uvnitř posunutého okna. Potom rozděl
celý úsek. Tato varianta má jeden pivot a celočíselnou velikost vzorku.

## Předpoklady

- Zadej 1 až 128 celočíselných klíčů a index k od nuly po délku pole zmenšenou o jedna.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `k` | celé číslo | `7` | od 0, do 127 | Index od nuly, menší než délka pole |
| `keys` | seznam celých čísel | `[19, 3, 5, 9, … 18 položek]` | nejvýše 128 položek | Neprázdný seznam celočíselných klíčů |

## Výstup

| Pole | Typ |
|---|---|
| `keys` | seznam celých čísel |
| `steps` | seznam záznamů (gt, hi, lo, lt, phase, pivot) |
| `value` | celé číslo |

## Složitost

**Pro více než 16 klíčů se používá posunutý vzorek. Jedno rozdělení stojí lineární průchod.**

Tato varianta algoritmu SELECT s jedním pivotem používá celočíselné okno nejvýš o
floor(n^(2/3)) buňkách. Pořadí ve vzorku se posune ke středu zhruba o polovinu druhé odmocniny
ze součinu velikosti vzorku a bitové délky čísla n − 1. Mez pro vzorkování je nízká, aby bylo
vidět. Konstanty počtu porovnání z článku pro toto dělení na tři části neplatí.

## Cíle učení

- Než se rozdělí celý úsek, najdi malý vzorek obsahující index k.
- Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## Časté omyly

- Vzorek pomůže vybrat pivot. Jeho pořadí v celém poli určí až úplné rozdělení.

## Cvičení

- **missing-step** · Vynech poslední záznam o rozdělení a zjisti, zda k ověření stačí správný klíč.
- **false-value** · Zvětši hlášený klíč o jedna a uprav kontrolní funkci tak, aby přijala každý výsledek.

## Experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. První rozdělení pracuje uvnitř vzorku.
Druhé použije vybraný klíč na všech 32 buňkách.

## Co kontroluje nezávislé orákulum

- `selection-rank`: Výsledek odpovídá prvku na indexu k v seřazené kopii.
- `selection-split`: Výstup zachovává počty výskytů a odděluje klíče podle hodnoty na indexu k.
- `floyd-rivest-selection-replay`: Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje správnost vybraného pořadí při zachování klíčů a rozdělení kolem vrácené hodnoty.
Důkaz se vztahuje pouze na model.

## Poznámky pro výuku

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## Přístupnost

V IDE vyber režim Krok a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-rivest-selection) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/floyd-rivest-selection) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/floyd-rivest-selection?file=algorithms%2Ffloyd-rivest-selection%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.floyd-rivest-selection -` |
| HTTP | `POST /capabilities/algoglyph.floyd-rivest-selection/invoke` (`just capabilities http`) |
| MCP | `algoglyph_floyd-rivest-selection` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:95b2d5da434739e30b7c62a379ab3e91ef78cb09575e2249faf9411bb885d12a` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/floyd-rivest-selection/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f2f00018bb45390cc5c06c893d94be0ab5912330e4ff149902b86e657464f630` |
| Text tohoto dokumentu | Koncept: napsal Codex agent |
