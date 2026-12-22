---
schema: algoglyph.i18n/v1
id: introselect
locale: cs
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
translates:
  title: sha256:0b6c316069ffeeae
  summary: sha256:c968145125e13fe8
  explanation: sha256:750eb72975b17c6f
  complexity: sha256:2eb3d97c67712fd6
  exercise.missing-step: sha256:6a33e0e01bdf0825
  exercise.false-value: sha256:4d6876b0e9ef6976
  precondition.selection-input: sha256:e7bbeb71018edbea
  property.selection-rank: sha256:c79cbf35b7ee2f9e
  property.selection-split: sha256:8cbef163897028f0
  property.introselect-replay: sha256:bfcc7693ff1861c1
  formal.scope: sha256:2f22cef63f9a553c
  param.k: sha256:58f7b86cdf3ee6f0
  param.keys: sha256:337794d9e0f61c1a
  motivation: sha256:8cf5f36204b413f3
  steps: sha256:5fcd778d62adca3f
  complexity-interpretation: sha256:d3bfd834af9e25f1
  experiment: sha256:a2998873e1e9e5f9
  teaching: sha256:5fa324d5af4e9b07
  accessibility: sha256:afbb54d2a26aad72
  objective.strategy: sha256:79f146af248a09ae
  objective.ties: sha256:d1eaab964e598883
  misconception.pivot: sha256:410e543ad663b1ef
---

## title

Introspektivní výběr

## summary

Začni rychlým výběrem a změň volbu pivotu, jakmile se průchody prodraží.

## explanation

Každý průchod spotřebuje délku úseku z rozpočtu o velikosti dvojnásobku délky pole. Před
překročením rozpočtu algoritmus přejde na medián mediánů. Každý krok uvádí meze úseku a pás
shodných klíčů od lt po gt včetně.

## complexity

V nejhorším případě O(n) díky společnému rozpočtu průchodů.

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

## property.introselect-replay

Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## formal.scope

Lean dokazuje správnost vybraného pořadí při zachování klíčů a rozdělení kolem vrácené hodnoty.
Důkaz se vztahuje pouze na model.

## param.k

Index od nuly, menší než délka pole

## param.keys

Neprázdný seznam celočíselných klíčů

## motivation

Omez cenu opakovaného výběru levného pivotu při nevhodném pořadí vstupu.

## steps

Každý průchod spotřebuje délku úseku z rozpočtu o velikosti dvojnásobku délky pole. Před
překročením rozpočtu algoritmus přejde na medián mediánů.

## complexity-interpretation

Součet délek před změnou nepřesáhne 2n. Výběr mediánem mediánů má lineární cenu i ve zbývající
části pole.

## experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. První dva průchody stojí 32 a 31 klíčů. Na
další zbývá jediný, proto se změní způsob výběru pivotu.

## teaching

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## accessibility

V IDE vyber režim Step a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## objective.strategy

Sečti délky aktivních úseků a předpověz okamžik přechodu.

## objective.ties

Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## misconception.pivot

I s logaritmickým omezením hloubky může každá úroveň zpracovat téměř celé pole.
