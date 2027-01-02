---
schema: algoglyph.i18n/v1
id: additive-congruential
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:7eb6886226f0c170"
  summary: "sha256:4b91f89e90c27aa1"
  explanation: "sha256:a2cf4f584f7d9eb3"
  complexity: "sha256:474dc18c27a4823e"
  exercise.wrong-lag: "sha256:616258c5985c6f41"
  exercise.even-first-word: "sha256:06f20eac18a38ffd"
  exercise.check-lies: "sha256:94165420ffb9a7a3"
  precondition.lagged-request-in-range: "sha256:6bd75bfbe49e1de8"
  property.table-from-the-seed: "sha256:30cc33962a8f3af4"
  property.numbers-are-lagged-sums: "sha256:91269dbebc694c0d"
  property.lowest-bit-relation-counted: "sha256:9afecee5526e9d7e"
  property.lagged-statistics: "sha256:872ab665a7f9ef0d"
  property.lagged-trace-replays: "sha256:8e51d82e51c8e6c1"
  formal.scope: "sha256:246d5894e4293772"
  param.count: "sha256:6d710f9569453c8f"
  param.seed: "sha256:9a854d052da46f92"
  motivation: "sha256:0ea9d3dfe2eef77e"
  steps: "sha256:1c82bdbd50f0581e"
  complexity-interpretation: "sha256:b80263a1e0028c15"
  experiment: "sha256:8a7bb3cfd58c0b47"
  teaching: "sha256:4efc72cd19740c29"
  accessibility: "sha256:546e13d31e78c8d4"
  objective.lagged-sum: "sha256:236dadefc51a4387"
  objective.circular-table: "sha256:dac7382c09ba8705"
  objective.lowest-bits: "sha256:8c437651a54c5901"
  misconception.seed-is-first: "sha256:7ad1c877d7558b59"
  misconception.tests-prove-random: "sha256:7ebe56a29f9e4a1b"
  misconception.equal-bits: "sha256:e31afaf792ab9b84"
---

## title

Aditivní kongruenční generátor

## summary

Zpožděný Fibonacciho generátor x_n = (x_{n−24} + x_{n−55}) mod 2^30 uložený v kruhové tabulce
posledních 55 slov: každé nové číslo je součtem slov o 24 a 55 míst zpět a zapíše se přes nejstarší
z nich.

## explanation

Tabulka se ze semínka plní stejně jako na tabuli: 55 čísel z generátoru mulberry32, každé převedené
do rozsahu [0, 2^30), přičemž první slovo se upraví na liché, aby nejnižší bity nikdy nebyly všechny
nulové. Pro nejnižší bity platí b_n = b_{n−24} ⊕ b_{n−55}, tedy lineární posuvný registr se zpětnou
vazbou nad trojčlenem x^55 + x^24 + 1, protože na nejnižší bit součtu nemá žádný přenos vliv;
`bit_relation_held` počítá čísla, pro která vztah platí, a to jsou všechna. `chi_square` je Pearsonovo
χ² čísel převedených do [0, 1) v 16 stejných přihrádkách (15 stupňů volnosti) a `serial_correlation`
jejich korelace se sousedem, obojí ve dvojité přesnosti. `steps` ukazuje prvních 24 čísel se dvěma
slovy, jejichž jsou součtem, a uvádí, zda součet dosáhl 2^30.

## complexity

jedno sčítání na číslo, tabulka 55 slov

## motivation

Násobení bývalo drahé, a tak se vyplatil generátor, který jen sčítá. Stačí si pamatovat posledních 55
čísel a dvě z nich sečíst: vznikne posloupnost s periodou daleko za hranicí jakéhokoli použití, a to
za jedno sčítání na číslo. Cenou je paměť na 55 slov a pravidla, která krátké testy neodhalí.

## steps

1. Naplňte tabulku 55 slovy odvozenými ze semínka a první upravte na liché.
2. K slovu na začátku, které je nejstarší, přičtěte slovo o 31 míst dál, které je staré 24 čísel.
3. Dosáhl-li součet 2^30, tuto hodnotu odečtěte; výsledek je další číslo.
4. Zapište ho přes nejstarší slovo a začátek posuňte o jedno místo, po 55 zpět na první.

Nic se nepřesouvá, pohybuje se jen začátek, takže tabulka vždy obsahuje posledních 55 čísel.

```math
x_n = (x_{n-24} + x_{n-55}) \bmod 2^{30}
```

Každé číslo je součet čísel o 24 a o 55 míst zpět, bez 2 na třicátou, pokud jí dosáhne.

## complexity-interpretation

Každé číslo stojí jedno sčítání, jeden zbytek a jeden zápis bez ohledu na to, co mu předcházelo.
Paměť má 55 slov a nikdy neroste. Pro 4 096 čísel je to tedy 4 096 takových kroků po 55 číslech malého
generátoru, který tabulku naplní.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/additive-congruential?lang=cs) a
spusťte níže uvedený požadavek. V `steps` ručně sečtěte `back_55` a `back_24`: kde je výsledek
`wraps`, součet dosáhl 2^30 a tato hodnota se odečetla. Potom ověřte, že `bit_relation_held` je 64,
tedy jedna za každé číslo, a změňte semínko: počet zůstane stejný.

```json input
{"seed":7,"count":64}
```

## teaching

Začněte na tabuli s pěti slovy a dvěma zpožděními a nechte studenty přepisovat nejstarší slovo. První
rozbité cvičení čte o jedno místo vedle: χ² i korelace vypadají dál dobře, takže chybu prozradí jen
rekurence a nejnižší bit. V tom je poučení: statistický test může generátor odmítnout, ale nemůže ho
potvrdit.

## accessibility

Stopa je tabulka s jedním řádkem pro každé číslo: obě slova, výsledek slovem `fits` (vejde se) nebo
`wraps` (přeteče) a samotné číslo. Nic se nesděluje jen barvou. Tabule obě použitá slova označí
obrysem a χ², korelaci i počet splněných bitových vztahů uvádí textem. Jezdcem kroků lze pohybovat
šipkami.

## objective.lagged-sum

Najít každé číslo jako součet slov o 24 a 55 míst zpět a říct, kdy se odečítá 2^30.

## objective.circular-table

Vysvětlit, proč stačí kruhová tabulka 55 slov a proč se přepisuje právě to nejstarší.

## objective.lowest-bits

Říct, proč nejnižší bity tvoří vlastní posloupnost, do které žádný přenos nezasáhne.

## misconception.seed-is-first

Semínko je první číslo; ve skutečnosti jen naplní tabulku a prvním číslem je součet dvou jejích slov.

## misconception.tests-prove-random

Čísla, která projdou testem χ² a korelace, jsou náhodná; další číslo ale plyne z posledních 55, takže
se z nich nesmí odvozovat nic tajného.

## misconception.equal-bits

Všechny bity jsou stejně dobré; ten nejnižší se však řídí přesným pravidlem, které používá jen dva
dřívější bity.

## exercise.wrong-lag

Čtěte druhé slovo o 25 míst zpět místo 24, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Statistiky vypadají dál dobře.

## exercise.even-first-word

Ponechte první slovo tabulky tak, jak vyšlo, pro semínko, u kterého vyjde sudé. Které vlastnosti si
jediného změněného bitu všimnou?

## exercise.check-lies

Znovu špatné zpoždění, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.lagged-request-in-range

seed je celé číslo od 0 do 2^31 − 1 a count celé číslo od 2 do 65 536.

## property.table-from-the-seed

tabulka obsahuje 55 slov odvozených ze semínka a první je liché

## property.numbers-are-lagged-sums

každé číslo je součet slov o 24 a 55 míst zpět modulo 2^30

## property.lowest-bit-relation-counted

nejnižší bit se u každého čísla řídí dvěma zpožděnými bity a započtena jsou všechna čísla

## property.lagged-statistics

χ² i korelace se sousedem odpovídají vydaným číslům podle přesných součtů

## property.lagged-trace-replays

první řádky ukazují obě slova každého součtu a to, zda dosáhl 2^30

## formal.scope

Lean pro vlastní posloupnost dokazuje, že každé číslo je menší než 2^30, že nejnižší bit je výlučným
součtem obou zpožděných bitů a že kruhová tabulka tuto posloupnost počítá, a uvádí každý referenční
případ i s plněním tabulky; statistiky ve větách Leanu nejsou a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## param.seed

semínko, ze kterého se naplní tabulka 55 slov

## param.count

kolik čísel se má vydat
