---
schema: algoglyph.i18n/v1
id: partial-quicksort
locale: cs
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
translates:
  title: sha256:0e705b5c104317cf
  summary: sha256:f819ff32b3bd8ad3
  explanation: sha256:e4960e44e346835b
  complexity: sha256:8ef3220c9521eade
  exercise.missing-step: sha256:6a33e0e01bdf0825
  exercise.false-value: sha256:4d6876b0e9ef6976
  precondition.selection-input: sha256:e7bbeb71018edbea
  property.selection-rank: sha256:c79cbf35b7ee2f9e
  property.selection-split: sha256:8cbef163897028f0
  property.selection-prefix: sha256:297eec5328b597d1
  property.partial-quicksort-replay: sha256:bfcc7693ff1861c1
  formal.scope: sha256:d103a94bd3a1cb63
  param.k: sha256:58f7b86cdf3ee6f0
  param.keys: sha256:337794d9e0f61c1a
  motivation: sha256:fe083e739a4830e2
  steps: sha256:39359b1cfffe95b5
  complexity-interpretation: sha256:aa4e97789502d688
  experiment: sha256:bc2c00d97f958697
  teaching: sha256:5fa324d5af4e9b07
  accessibility: sha256:afbb54d2a26aad72
  objective.strategy: sha256:782d1cf4c884cda8
  objective.ties: sha256:d1eaab964e598883
  misconception.pivot: sha256:35cdb76893db7121
---

## title

Částečný quicksort

## summary

Seřaď nejmenších k + 1 klíčů a ponech větší klíče v libovolném pořadí.

## explanation

Rozděl úsek podle hodnoty v prostřední buňce. Nejdřív navštiv levou část a vynech pravé části
začínající za k. Pro poslední index se seřadí celé pole. Každý krok uvádí meze úseku a pás
shodných klíčů od lt po gt včetně.

## complexity

V nejhorším případě O(n²) s pivotem z prostřední buňky.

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

## property.selection-prefix

Každý klíč až po index k je na svém místě v seřazeném poli.

## property.partial-quicksort-replay

Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## formal.scope

Lean dokazuje správnost seřazeného začátku pole. Důkaz se vztahuje pouze na model.

## param.k

Index od nuly, menší než délka pole

## param.keys

Neprázdný seznam celočíselných klíčů

## motivation

Zobraz nejlevnější nabídky v pořadí podle ceny a ušetři práci na dražších.

## steps

Rozděl úsek podle hodnoty v prostřední buňce. Nejdřív navštiv levou část a vynech pravé části
začínající za k. Pro poslední index se seřadí celé pole.

## complexity-interpretation

Nešťastně zvolený pivot může zmenšit úsek jen o jednu buňku. Při častých shodách dokáže jediný
průchod určit více pozic.

## experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. Přesuň požadovaný index ze středu na konec
a porovnej počet navštívených pravých částí.

## teaching

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## accessibility

V IDE vyber režim Step a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## objective.strategy

Urči, kterou stranu lze přeskočit, když pás shodných klíčů protne požadovanou hranici.

## objective.ties

Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## misconception.pivot

Samotné umístění klíče na index k nezaručuje seřazení menších klíčů.
