---
# Derived by `node scripts/i18n.mjs --write` from algorithms/median-of-medians (i18n/*.md, algorithm.rhai, contract.json), algorithms/median-of-medians/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: median-of-medians
locale: cs
review: draft
authored_by: "Codex agent"
---

# Medián mediánů

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/median-of-medians?file=algorithms%2Fmedian-of-medians%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal Codex agent; zatím jej nezkontroloval žádný člověk.

Vyber klíč podle pořadí pomocí pivotu ze skupin po pěti.

## Proč na tom záleží

Najdi percentil i v poli uspořádaném tak, aby zdrželo rychlý výběr.

## Jak to funguje

Každou skupinu seřaď sousedními výměnami a její dolní medián přesuň dopředu. Rekurzivně vyber
prostřední z těchto mediánů a rozděl podle něj pole. Každý krok uvádí meze úseku a pás shodných
klíčů od lt po gt včetně.

### Krok za krokem

Každou skupinu seřaď sousedními výměnami a její dolní medián přesuň dopředu. Rekurzivně vyber
prostřední z těchto mediánů a rozděl podle něj pole.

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

**V nejhorším případě O(n) při skupinách po pěti.**

Alespoň polovina úplných skupin na každé straně přispěje na tuto stranu třemi klíči, až na
zaokrouhlení a jednu neúplnou skupinu. Velikosti rekurzivních úloh jsou nejvýš n/5 a 7n/10 plus
konstanty. Jejich součet je menší než celek, takže lineární práce na každé úrovni dává
dohromady lineární čas.

## Cíle učení

- Sleduj dolní mediány na cestě na začátek úseku a najdi mezi nimi pivot.
- Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## Časté omyly

- Medián mediánů nemusí být mediánem původního seznamu.

## Cvičení

- **missing-step** · Vynech poslední záznam o rozdělení a zjisti, zda k ověření stačí správný klíč.
- **false-value** · Zvětši hlášený klíč o jedna a uprav kontrolní funkci tak, aby přijala každý výsledek.

## Experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. Porovnej malé úseky při sběru mediánů s
velkým úsekem, který se pak rozdělí.

## Co kontroluje nezávislé orákulum

- `selection-rank`: Výsledek odpovídá prvku na indexu k v seřazené kopii.
- `selection-split`: Výstup zachovává počty výskytů a odděluje klíče podle hodnoty na indexu k.
- `median-of-medians-replay`: Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.median-of-medians) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/median-of-medians) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/median-of-medians?file=algorithms%2Fmedian-of-medians%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"k":7,"keys":[19,3,5,9,1,8,7,4,12,0,3,5,2,10,4,5,6,11]}' \| just capabilities invoke algoglyph.median-of-medians -` |
| HTTP | `POST /capabilities/algoglyph.median-of-medians/invoke` (`just capabilities http`) |
| MCP | `algoglyph_median-of-medians` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:f92bf2d8eb72e3be9a9689a50623819bcadb5ea01fdb4fef0810f36a44234e8b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/median-of-medians/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:df95e69bd56d51b3f34d2868b4e36ba5bafd8f5f7f7db0184611145cf99b3518` |
| Text tohoto dokumentu | Koncept: napsal Codex agent |
