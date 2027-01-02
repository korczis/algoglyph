---
schema: algoglyph.i18n/v1
id: polyphase-resampler
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:9607478a82d9f7c5"
  summary: "sha256:27bb65493ae6fa3f"
  explanation: "sha256:6dff20d7b341cd6d"
  complexity: "sha256:ec05c5470ad99dd7"
  exercise.always-the-first-phase: "sha256:38d792e863b36631"
  exercise.check-lies: "sha256:293a2d47d205617d"
  precondition.signal-and-filter: "sha256:be7ba555d8e4a84b"
  precondition.whole-ratio: "sha256:21123bd2c8303089"
  property.places-in-the-fast-rate: "sha256:e8a290719cfc1a31"
  property.values-are-the-whole-convolution: "sha256:e42f4815ab0727f0"
  property.gains-of-the-phases: "sha256:d9aa1d8dfd07435a"
  property.only-real-samples-multiplied: "sha256:0f288a5f600f6d98"
  formal.scope: "sha256:8c12ac975ce4215c"
  param.down: "sha256:353d2b7c4ce0d970"
  param.filter: "sha256:fdef8e1100be7250"
  param.samples: "sha256:29c68c8cbf31cd09"
  param.up: "sha256:d01ebf3729bbc522"
  motivation: "sha256:5dc79f064dc1f73e"
  steps: "sha256:b0aebd7aa5a4abf4"
  complexity-interpretation: "sha256:9b942343ecc620b1"
  experiment: "sha256:47bfed8e6368b4cd"
  teaching: "sha256:ff9fe6b12575f492"
  accessibility: "sha256:ee233d13d17eb84e"
  objective.place-of-an-output: "sha256:688544d1737f5341"
  objective.where-copies-come-from: "sha256:702a8bcfa39700ad"
  objective.count-the-products: "sha256:33430991182c0b3f"
  misconception.approximation: "sha256:a390706552d89e1c"
  misconception.larger-up-costs: "sha256:3b573242ed5b2f08"
  misconception.just-skip: "sha256:1d969e85d49c1014"
---

## title

Polyfázové převzorkování v racionálním poměru

## summary

Signál převedený z jedné vzorkovací frekvence na druhou v poměru `up`/`down` filtrem rozděleným na `up` fází, takže se nikdy nenásobí žádná nula.

## explanation

V principu přijde za každý vzorek `up` − 1 nul, přes všechno přejde filtr a nechá se každá `down`-tá hodnota. Až na jeden z `up` jsou všechny ty součiny s nulou a až na jednu z `down` se všechny hodnoty zahodí. Výstup m leží na místě m·`down` rychlé frekvence: místo dělené `up` je nejnovější vzorek, který potřebuje, a zbytek je fáze, koeficient z `filter`, u kterého se začíná; odtud každý `up`-tý koeficient potká jeden vzorek. `filter` se zadává na rychlé frekvenci a musí řezat pod polovinou té pomalejší z obou frekvencí. `gains` drží součet každé fáze: kde jsou všechny 1, vyjde konstanta tak, jak vešla. `multiplications` počítá vytvořené součiny a `stuffed` ty, které by vytvořil filtr přes všechny nuly. `steps` drží pro každý výstup jeho nejnovější vzorek, fázi a hodnotu.

## complexity

O(K/L) násobení na výstup pro filtr o K koeficientech a frekvenci zvýšenou L-krát, ať se pak snižuje kolikrát chce

## exercise.always-the-first-phase

Začni každý výstup u prvního koeficientu, jako by všechny fáze byly stejné, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Signál, který se skoro nemění, tu chybu skryje.

## exercise.check-lies

Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.signal-and-filter

samples drží 1 až 512 čísel a filter 1 až 1024 čísel, všechna v mezích ±1e6.

## precondition.whole-ratio

up a down jsou celá čísla od 1 do 64 a vyjde nejvýše 4096 hodnot.

## property.places-in-the-fast-rate

na každý výstup připadá jeden krok, v pořadí, a jeho nejnovější vzorek s fází dávají místo m·down rychlé frekvence

## property.values-are-the-whole-convolution

každá hodnota je ta, kterou dá celý filtr přes signál s vypsanými nulami

## property.gains-of-the-phases

každý zisk je součet své fáze filtru

## property.only-real-samples-multiplied

násobení jsou součiny, které potkaly vzorek a ne nulu, a stuffed je každý koeficient na každém místě

## formal.scope

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že na každém místě rychlé frekvence se součet přes jednu fázi filtru rovná celé konvoluci se signálem doplněným nulami, takže každý výstup je tato konvoluce na svém místě, že konstanta projde beze změny všude, kde fáze dává součet jedna, a že každý referenční případ má hodnoty uvedené o konvoluci s nulami. Nic nedokazuje, co filtr odstraní, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 512 hodnot v mezích ±1e6

## param.up

kolikrát se frekvence zvýší, L

## param.down

kolikrát se potom sníží, M

## param.filter

dolní propust na rychlé frekvenci, 1 až 1024 koeficientů, jejichž součet je asi up

## motivation

Převodník rádia běží na milionech vzorků za sekundu, zvuková karta na 48 000. Krok od jednoho k druhému
nesmí vpustit nic, co leží nad polovinou nové frekvence, takže k němu patří filtr, a filtr na vysoké
frekvenci je drahý. Díky fázím stojí stejně málo jako filtr na nízké frekvenci a odpověď je stejná.

## steps

1. Výstup `m` leží na místě `m · down` frekvence, která je `up`-krát rychlejší.
2. Vyděl místo číslem `up`: podíl je nejnovější vzorek (`newest`), zbytek fáze (`phase`).
3. Vynásob ten vzorek koeficientem číslo `phase`, vzorek před ním koeficientem o `up` dál a tak pokračuj zpět.
4. Součet je výstup; posuň se o `down` míst.
5. Zisky fází (`gains`) řeknou, jestli konstanta zůstane konstantou.

```math
n = \left\lfloor \frac{mM}{L} \right\rfloor, \qquad \varphi = mM \bmod L, \qquad y_m = \sum_j h_{\varphi + jL}\,x_{n-j}
```

S L za `up` a M za `down` dá místo výstupu m jako podíl nejnovější vzorek n a jako zbytek fázi φ. Výstup
sčítá každý L-tý koeficient od φ dál krát vzorky od n zpět.

## complexity-interpretation

Výstup stojí délku filtru dělenou `up`, ničím se nenásobí. Delší filtr je potřeba při velkém poměru,
protože se počítá ve vzorcích té pomalejší frekvence; přijímač, který schází z milionů vzorků, to proto
dělá po stupních, nejlevnější první, a lichý poměr si nechá nakonec.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler) a spusť požadavek
níže. Čti `phase` v tabulce shora dolů: 0, 2, 1 a znovu, protože se každý výstup posune o dvě místa po
třech. Všechny tři `gains` jsou 3, takže tenhle filtr konstantu ztrojnásobí; vyděl jeho koeficienty třemi
a výstupy si podrží velikost vzorků.

```json input
{"samples":[0,3,6,3,0,-3,-6,-3],"up":3,"down":2,"filter":[1,2,3,2,1]}
```

## teaching

Nech studenty jednou vypsat nuly na papír, pro třikrát nahoru a dvakrát dolů, a škrtnout každý součin
s nulou a každý výstup, který se zahodí. Co zbude, je algoritmus. Rozbité cvičení začíná každý výstup
u prvního koeficientu; zeptej se, proč to pomalý signál skryje. Řekni nahlas, že soubor v Leanu dokazuje
strukturu pro každý filtr, dobrý i špatný, a neříká nic o tom, který je dobrý.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s nejnovějším vzorkem, fází a hodnotou, takže pořadí
fází se čte jako čísla. `multiplications` a `stuffed` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází výstupy šipkami.

## objective.place-of-an-output

Najít nejnovější vzorek a fázi kteréhokoli výstupu jen z jeho čísla a poměru.

## objective.where-copies-come-from

Vysvětlit, odkud se berou kopie tónu a proč musí filtr řezat v polovině té pomalejší frekvence.

## objective.count-the-products

Spočítat násobení, která výstup stojí, s nulami a bez nich.

## misconception.approximation

Polyfázový tvar není přiblížení; vynechává jen součiny s nulou.

## misconception.larger-up-costs

Větší L nestojí na výstup víc; každá fáze je tak krátká, kolik vzorků pomalejší frekvence je filtr dlouhý.

## misconception.just-skip

Vynechat vzorky bez filtru neznamená jen ztratit podrobnosti; tóny nad polovinou nové frekvence se vrátí jako falešné.
