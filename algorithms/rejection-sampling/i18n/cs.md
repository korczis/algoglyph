---
schema: algoglyph.i18n/v1
id: rejection-sampling
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:075da2bb9a3cb823"
  summary: "sha256:d374d4f96158698d"
  explanation: "sha256:196b606822d8e99a"
  complexity: "sha256:91577fe8c8e19f0a"
  exercise.keep-everything: "sha256:c53e657a547fee05"
  exercise.check-lies: "sha256:82c6ced5d7fb3713"
  precondition.curve-inside-the-box: "sha256:bfc22735fafd6396"
  precondition.ends-of-the-box: "sha256:953f5016b893fd42"
  precondition.two-numbers-a-try: "sha256:2a0b346015493183"
  property.tries-spread-over-the-box: "sha256:3da7ad29a8e2d9de"
  property.kept-only-under-the-curve: "sha256:368d58b28e7ef4b0"
  property.drawn-are-the-kept: "sha256:140569a74ccc0307"
  property.chance-is-the-area: "sha256:aa642ff66aa8a79d"
  formal.scope: "sha256:318f6487bcafcd3f"
  param.bound: "sha256:d4744149319b2462"
  param.heights: "sha256:fdc0b4ca6bdc2a48"
  param.high: "sha256:ff3ce2943919d66a"
  param.low: "sha256:cd1bd3af5c616c06"
  param.uniforms: "sha256:897b8b9846b365da"
  motivation: "sha256:f714af2d5787e2d7"
  steps: "sha256:b86a2cb324fe80b8"
  complexity-interpretation: "sha256:e3dd83be3756a81a"
  experiment: "sha256:a54e1c8199072090"
  teaching: "sha256:4e7ceb507997bbde"
  accessibility: "sha256:2a117de56fd952e7"
  objective.places-follow-the-curve: "sha256:c1d73058d57c6150"
  objective.tries-from-areas: "sha256:c77e05ffdba3a62d"
  objective.curve-above-the-box: "sha256:3336aeb0725ac344"
  misconception.thrown-away-spoils: "sha256:537d638cfcaaf349"
  misconception.area-of-one: "sha256:58c1d49f20e17dda"
  misconception.higher-is-safer: "sha256:d9732df603068e5a"
---

## title

Zamítací metoda

## summary

Šipky házené rovnoměrně do obdélníku, z nichž zůstanou jen ty pod křivkou: jejich místa křivku kopírují.

## explanation

Křivka vede po rovných úsecích přes `heights`, stejně daleko od sebe od `low` do `high`, a obdélník nad ní je vysoký `bound`. Každý pokus vezme dvě z `uniforms`. První dá místo `x`, druhé výšku `y` v obdélníku. Je-li `y` pod křivkou v tom místě, místo je vylosované, jinak se pokus zahodí. Vysoké části křivky si nechají mnoho pokusů a nízké málo, přesně v žádaném poměru. Plocha pod křivkou nemusí být 1. `steps` drží každý pokus s výškou křivky v něm, `drawn` ponechaná místa a `chance` díl obdélníku pod křivkou, což je šance pokusu, že zůstane.

## complexity

O(1) na pokus a v průměru tolik pokusů na hodnotu, kolikrát je plocha obdélníku větší než plocha pod křivkou

## exercise.keep-everything

Nech si každý pokus, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Hodnoty jsou pak stejně rovnoměrné jako čísla.

## exercise.check-lies

Losuj místo každého pokusu, ať zůstal, nebo ne, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.curve-inside-the-box

heights je 2 až 1024 čísel od 0 do 1e6, ne všechna 0 a žádné nad bound, které je nejvýš 1e7.

## precondition.ends-of-the-box

low je pod high aspoň o 0,001 a obě jsou v rozsahu ±1e6.

## precondition.two-numbers-a-try

uniforms je sudý počet, nejvýš 8192 čísel od 0 těsně pod 1.

## property.tries-spread-over-the-box

každý pokus leží v obdélníku tam, kam ho dají jeho dvě čísla

## property.kept-only-under-the-curve

pokus zůstane, když leží pod křivkou, a jen tehdy

## property.drawn-are-the-kept

vylosované hodnoty jsou místa ponechaných pokusů, popořadě

## property.chance-is-the-area

chance je díl obdélníku, který leží pod křivkou

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, který zkouší, zapisuje a losuje stejně jako skript: že každá dvojice čísel udělá jeden krok a vylosovaná jsou místa ponechaných kroků v pořadí; že křivka vede mezi svými výškami rovně a zůstává od 0 do meze, když v nich zůstávají ony; že pokus na daném místě se ponechá právě pro druhá čísla pod výškou křivky dělenou mezí; že chance je plocha úseků dělená plochou krabice, průměrná šance přes středy libovolného počtu stejných dílů, větší než 0 a nejvýš 1; že z místa rozděleného na stejné buňky se ponechá přesně tolik pokusů, kolik jich leží pod křivkou, a nikdy víc, než je buněk, takže tam, kde křivka krabici přesahuje, pokusy chybí; že pro celočíselné výšky vylosuje rovnoměrná mřížka přes celou krabici přesně podíl chance ze všech pokusů; a že každý referenční případ ponechá uvedené pokusy, vylosuje uvedené hodnoty a má uvedenou šanci. Nic nedokazuje integrál přes všechna místa, jak se rozloží hodnoty z rovnoměrných a nezávislých čísel, kolik pokusů stojí jedna hodnota, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.heights

výšky křivky, stejně daleko od sebe od low do high, 2 až 1024 čísel od 0 do 1e6, ne všechna 0

## param.bound

výška obdélníku, ne menší než kterákoli z výšek, nejvýš 1e7

## param.low

kde křivka začíná, v rozsahu ±1e6

## param.high

kde končí, nad low a v rozsahu ±1e6

## param.uniforms

dvě čísla od 0 těsně pod 1 na každý pokus, sudý počet, nejvýš 8192

## motivation

Křivku lze často spočítat v kterémkoli místě a víc se o ní neví: žádná inverze, ani její plocha. Kdo z ní
přesto chce losovat přesně, hází rovnoměrné body do obdélníku kolem ní a nechá si ty správné.

## steps

1. Dej kolem křivky obdélník, vysoký jako její nejvyšší bod nebo vyšší.
2. Vezmi jedno číslo pro místo a jedno pro výšku v obdélníku.
3. Je-li výška pod křivkou v tom místě, místo je vylosované.
4. Není-li, pokus zahoď a vezmi dvě nová čísla.

## complexity-interpretation

Pokus stojí dvě čísla a jeden pohled na křivku. Kolik pokusů hodnota potřebuje, je věc náhody; v průměru
tolik, kolikrát je plocha obdélníku větší než plocha pod křivkou.

```math
N = \frac{M\,(b - a)}{\int_a^b f(x)\,dx}
```

Průměrný počet pokusů N je plocha obdélníku, vysokého M a širokého od a do b, lomeno plocha pod křivkou
f.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/rejection-sampling) a spusť požadavek
níže, křivku, která vystoupá na 2 a klesne na 1, v obdélníku vysokém 2. Z pěti pokusů jsou první, třetí a
čtvrtý pod křivkou a vylosují 1, 2 a 3. Křivka vyplní 0,625 obdélníku. Nastav `bound` na 4 a zůstane jen
první.

```json input
{"heights":[0,2,1],"bound":2,"low":0,"high":4,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

## teaching

Nakreslete na čtverečkovaný papír kopec, dvěma kostkami losujte čtverečky a nechte si hody pod kopcem.
Ponechané spočítejte po sloupcích vedle kopce. Pak ať třída z ponechaného dílu odhadne plochu kopce.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na pokus s místem, výškou, výškou křivky a tím, zda zůstal, a
obrázek odlišuje ponechané od zahozených plnou a prázdnou značkou, takže nic nezávisí na barvě. Posuvník kroků
prochází pokusy šipkami.

## objective.places-follow-the-curve

Vysvětlit, proč ponechaná místa kopírují křivku.

## objective.tries-from-areas

Ze dvou ploch odvodit, kolik pokusů hodnota stojí.

## objective.curve-above-the-box

Říct, co se stane, když křivka obdélník přeroste.

## misconception.thrown-away-spoils

Zahozené pokusy nejsou chyba, která kazí výsledek; pod obdélníkem, který křivku celou zakrývá, a s rovnoměrnými nezávislými čísly se ponechané hodnoty řídí přesně podle ní.

## misconception.area-of-one

Plocha pod křivkou nemusí být 1; počítá se jen její tvar.

## misconception.higher-is-safer

Vyšší obdélník není bezpečnější, jakmile křivku kryje; jen stojí víc pokusů.
