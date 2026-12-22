---
# Derived by `node scripts/i18n.mjs --write` from algorithms/partial-quicksort (i18n/*.md, algorithm.rhai, contract.json), algorithms/partial-quicksort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: partial-quicksort
locale: cs
review: draft
authored_by: "Codex agent"
---

# Částečný quicksort

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/partial-quicksort?file=algorithms%2Fpartial-quicksort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal Codex agent; zatím jej nezkontroloval žádný člověk.

Seřaď nejmenších k + 1 klíčů a ponech větší klíče v libovolném pořadí.

## Proč na tom záleží

Zobraz nejlevnější nabídky v pořadí podle ceny a ušetři práci na dražších.

## Jak to funguje

Rozděl úsek podle hodnoty v prostřední buňce. Nejdřív navštiv levou část a vynech pravé části
začínající za k. Pro poslední index se seřadí celé pole. Každý krok uvádí meze úseku a pás
shodných klíčů od lt po gt včetně.

### Krok za krokem

Rozděl úsek podle hodnoty v prostřední buňce. Nejdřív navštiv levou část a vynech pravé části
začínající za k. Pro poslední index se seřadí celé pole.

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

**V nejhorším případě O(n²) s pivotem z prostřední buňky.**

Nešťastně zvolený pivot může zmenšit úsek jen o jednu buňku. Při častých shodách dokáže jediný
průchod určit více pozic.

## Cíle učení

- Urči, kterou stranu lze přeskočit, když pás shodných klíčů protne požadovanou hranici.
- Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## Časté omyly

- Samotné umístění klíče na index k nezaručuje seřazení menších klíčů.

## Cvičení

- **missing-step** · Vynech poslední záznam o rozdělení a zjisti, zda k ověření stačí správný klíč.
- **false-value** · Zvětši hlášený klíč o jedna a uprav kontrolní funkci tak, aby přijala každý výsledek.

## Experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. Přesuň požadovaný index ze středu na konec
a porovnej počet navštívených pravých částí.

## Co kontroluje nezávislé orákulum

- `selection-rank`: Výsledek odpovídá prvku na indexu k v seřazené kopii.
- `selection-split`: Výstup zachovává počty výskytů a odděluje klíče podle hodnoty na indexu k.
- `selection-prefix`: Každý klíč až po index k je na svém místě v seřazeném poli.
- `partial-quicksort-replay`: Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje správnost seřazeného začátku pole. Důkaz se vztahuje pouze na model.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.partial-quicksort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/partial-quicksort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/partial-quicksort?file=algorithms%2Fpartial-quicksort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.partial-quicksort -` |
| HTTP | `POST /capabilities/algoglyph.partial-quicksort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_partial-quicksort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:ec16ca3dc542300984acc57a2c4981d26248cea55de37205199a1c8c119b9970` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/partial-quicksort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:0ef09e114510f7ebb2d1f490b8a05187484a608d16d40fa49eb48b7c34c7ebad` |
| Text tohoto dokumentu | Koncept: napsal Codex agent |
