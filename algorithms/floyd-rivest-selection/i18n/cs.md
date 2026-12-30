---
schema: algoglyph.i18n/v1
id: floyd-rivest-selection
locale: cs
provenance:
  authored_by: Codex agent
  method: authored
  review: draft
translates:
  title: sha256:26400c9fff3bf119
  summary: sha256:6bdd975730bb24a6
  explanation: sha256:a97fff99dd428a60
  complexity: sha256:40c51eb57b69c5a9
  exercise.missing-step: sha256:6a33e0e01bdf0825
  exercise.false-value: sha256:4d6876b0e9ef6976
  precondition.selection-input: sha256:e7bbeb71018edbea
  property.selection-rank: sha256:c79cbf35b7ee2f9e
  property.selection-split: sha256:8cbef163897028f0
  property.floyd-rivest-selection-replay: sha256:bfcc7693ff1861c1
  formal.scope: sha256:2f22cef63f9a553c
  param.k: sha256:58f7b86cdf3ee6f0
  param.keys: sha256:337794d9e0f61c1a
  motivation: sha256:4707e6adb833c415
  steps: sha256:b602018cc180f70b
  complexity-interpretation: sha256:60b2048fc1ddac4d
  experiment: sha256:72fa1de9f8af2698
  teaching: sha256:5fa324d5af4e9b07
  accessibility: sha256:afbb54d2a26aad72
  objective.strategy: sha256:8fcbc63469e554a5
  objective.ties: sha256:d1eaab964e598883
  misconception.pivot: sha256:ed39981d065d9a0f
---

## title

Floydův–Rivestův výběr

## summary

Využij menší vzorek k volbě pivotu při hledání klíče daného pořadí.

## explanation

Má-li úsek více než 16 klíčů, vyber cílový index nejprve uvnitř posunutého okna. Potom rozděl
celý úsek. Tato varianta má jeden pivot a celočíselnou velikost vzorku. Každý krok uvádí meze
úseku a pás shodných klíčů od lt po gt včetně.

## complexity

Pro více než 16 klíčů se používá posunutý vzorek. Jedno rozdělení stojí lineární průchod.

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

## property.floyd-rivest-selection-replay

Každé rozdělení i výsledné pořadí odpovídají pravidlu pro volbu pivotu.

## formal.scope

Lean dokazuje správnost vybraného pořadí při zachování klíčů a rozdělení kolem vrácené hodnoty.
Důkaz se vztahuje pouze na model.

## param.k

Index od nuly, menší než délka pole

## param.keys

Neprázdný seznam celočíselných klíčů

## motivation

Odhadni vhodný pivot z méně klíčů, když požadované pořadí leží blízko kraje.

## steps

Má-li úsek více než 16 klíčů, vyber cílový index nejprve uvnitř posunutého okna. Potom rozděl
celý úsek. Tato varianta má jeden pivot a celočíselnou velikost vzorku.

## complexity-interpretation

Tato varianta algoritmu SELECT s jedním pivotem používá celočíselné okno nejvýš o
floor(n^(2/3)) buňkách. Pořadí ve vzorku se posune ke středu zhruba o polovinu druhé odmocniny
ze součinu velikosti vzorku a bitové délky čísla n − 1. Mez pro vzorkování je nízká, aby bylo
vidět. Konstanty počtu porovnání z článku pro toto dělení na tři části neplatí.

## experiment

Nastav seřazený vstup, 32 klíčů a pořadí 50 procent. První rozdělení pracuje uvnitř vzorku.
Druhé použije vybraný klíč na všech 32 buňkách.

## teaching

Nejdřív odhadni, na kterých indexech může ležet pětka. Potom v editoru zkus vynechat poslední
krok. I když vyjde správný klíč, nezávislá kontrola odhalí neúplný záznam.

## accessibility

V IDE vyber režim Step a šipkami posouvej záznam po jednom rozdělení. Sloupce lo a hi vymezují
zpracovaný úsek, lt a gt skupinu klíčů rovných pivotu. Obě meze do intervalu patří.

## objective.strategy

Než se rozdělí celý úsek, najdi malý vzorek obsahující index k.

## objective.ties

Ověř výsledek spočítáním menších a stejných klíčů včetně opakování.

## misconception.pivot

Vzorek pomůže vybrat pivot. Jeho pořadí v celém poli určí až úplné rozdělení.
