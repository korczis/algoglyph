---
# Derived by `node scripts/i18n.mjs --write` from algorithms/introselect (i18n/*.md, algorithm.rhai, contract.json), algorithms/introselect/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: introselect
locale: cs
review: draft
authored_by: "Codex agent"
---

# Introspektivní výběr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/introselect?file=algorithms%2Fintroselect%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal Codex agent; zatím jej nezkontroloval žádný člověk.

Začni rychlým výběrem a změň volbu pivotu, jakmile se průchody prodraží.

## Proč na tom záleží

Omez cenu opakovaného výběru levného pivotu při nevhodném pořadí vstupu.

## Jak to funguje

Každý průchod spotřebuje délku úseku z rozpočtu o velikosti dvojnásobku délky pole. Před
překročením rozpočtu algoritmus přejde na medián mediánů. Každý krok uvádí meze úseku a pás
shodných klíčů od lt po gt včetně.

### Krok za krokem

Každý průchod spotřebuje délku úseku z rozpočtu o velikosti dvojnásobku délky pole. Před
překročením rozpočtu algoritmus přejde na medián mediánů.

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

**V nejhorším případě O(n) díky společnému rozpočtu průchodů.**

Součet délek před změnou nepřesáhne 2n. Výběr mediánem mediánů má lineární cenu i ve zbývající
části pole.

## Cíle učení

- Sečti délky aktivních úseků a předpověz okamžik přechodu.
- Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## Časté omyly

- I s logaritmickým omezením hloubky může každá úroveň zpracovat téměř celé pole.

## Cvičení

- **missing-step** · Vynech poslední záznam o rozdělení a zjisti, zda k ověření stačí správný klíč.
- **false-value** · Zvětši hlášený klíč o jedna a uprav kontrolní funkci tak, aby přijala každý výsledek.

## Experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. První dva průchody stojí 32 a 31 klíčů. Na
další zbývá jediný, proto se změní způsob výběru pivotu.

## Co kontroluje nezávislé orákulum

- `selection-rank`: Výsledek odpovídá prvku na indexu k v seřazené kopii.
- `selection-split`: Výstup zachovává počty výskytů a odděluje klíče podle hodnoty na indexu k.
- `introselect-replay`: Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje správnost vybraného pořadí při zachování klíčů a rozdělení kolem vrácené hodnoty.
Důkaz se vztahuje pouze na model.

## Poznámky pro výuku

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## Přístupnost

V IDE vyber režim Step a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.introselect) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/introselect) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/introselect?file=algorithms%2Fintroselect%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.introselect -` |
| HTTP | `POST /capabilities/algoglyph.introselect/invoke` (`just capabilities http`) |
| MCP | `algoglyph_introselect` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:b943996fb9cf4cf7950483176d1f9ab68bfc26194608e8cbede973d13654b95b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/introselect/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:edddf08e8b43b1a131606c15c47249f13a38003ab4f8ca9649890fafa6c5ae63` |
| Text tohoto dokumentu | Koncept: napsal Codex agent |
