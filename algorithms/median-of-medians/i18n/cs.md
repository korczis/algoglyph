---
schema: algoglyph.i18n/v1
id: median-of-medians
locale: cs
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
translates:
  title: sha256:22fc358817bd34f9
  summary: sha256:074b2c8d804fd212
  explanation: sha256:8e8d9e00051f6c8c
  complexity: sha256:c6f770ed2f8f87aa
  exercise.missing-step: sha256:6a33e0e01bdf0825
  exercise.false-value: sha256:4d6876b0e9ef6976
  precondition.selection-input: sha256:e7bbeb71018edbea
  property.selection-rank: sha256:c79cbf35b7ee2f9e
  property.selection-split: sha256:8cbef163897028f0
  property.median-of-medians-replay: sha256:bfcc7693ff1861c1
  formal.scope: sha256:2f22cef63f9a553c
  param.k: sha256:58f7b86cdf3ee6f0
  param.keys: sha256:337794d9e0f61c1a
  motivation: sha256:0f62adddea8896af
  steps: sha256:3a52cdf428cd62b9
  complexity-interpretation: sha256:7d2e095cd49d8bf3
  experiment: sha256:29a5cb68032e78d6
  teaching: sha256:5fa324d5af4e9b07
  accessibility: sha256:afbb54d2a26aad72
  objective.strategy: sha256:29d866a233828ff2
  objective.ties: sha256:d1eaab964e598883
  misconception.pivot: sha256:d59b033d4dc0e9a8
---

## title

Medián mediánů

## summary

Vyber klíč podle pořadí pomocí pivotu ze skupin po pěti.

## explanation

Každou skupinu seřaď sousedními výměnami a její dolní medián přesuň dopředu. Rekurzivně vyber
prostřední z těchto mediánů a rozděl podle něj pole. Každý krok uvádí meze úseku a pás shodných
klíčů od lt po gt včetně.

## complexity

V nejhorším případě O(n) při skupinách po pěti.

## exercise.missing-step

Vynech poslední záznam o rozdělení a zjisti, zda k ověření stačí správný klíč.

## exercise.false-value

Zvětši hlášený klíč o jedna a uprav kontrolní funkci tak, aby přijala každý výsledek.

## precondition.selection-input

Zadej 1 až 128 celočíselných klíčů a index k od nuly po délku pole zmenšenou o jedna.

## property.selection-rank

Výsledek odpovídá prvku na indexu k v seřazené kopii.

## property.selection-split

Výstup zachovává počty výskytů a odděluje klíče podle hodnoty na indexu k.

## property.median-of-medians-replay

Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## formal.scope

Lean dokazuje správnost vybraného pořadí při zachování klíčů a rozdělení kolem vrácené hodnoty.
Důkaz se vztahuje pouze na model.

## param.k

Index od nuly, menší než délka pole

## param.keys

Neprázdný seznam celočíselných klíčů

## motivation

Najdi percentil i v poli uspořádaném tak, aby zdrželo rychlý výběr.

## steps

Každou skupinu seřaď sousedními výměnami a její dolní medián přesuň dopředu. Rekurzivně vyber
prostřední z těchto mediánů a rozděl podle něj pole.

## complexity-interpretation

Alespoň polovina úplných skupin na každé straně přispěje na tuto stranu třemi klíči, až na
zaokrouhlení a jednu neúplnou skupinu. Velikosti rekurzivních úloh jsou nejvýš n/5 a 7n/10 plus
konstanty. Jejich součet je menší než celek, takže lineární práce na každé úrovni dává
dohromady lineární čas.

## experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. Porovnej malé úseky při sběru mediánů s
velkým úsekem, který se pak rozdělí.

## teaching

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## accessibility

V IDE vyber režim Step a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## objective.strategy

Sleduj dolní mediány na cestě na začátek úseku a najdi mezi nimi pivot.

## objective.ties

Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## misconception.pivot

Medián mediánů nemusí být mediánem původního seznamu.
