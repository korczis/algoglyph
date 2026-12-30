---
schema: algoglyph.i18n/v1
id: cic-decimator
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:c50fe848e776f6a5"
  summary: "sha256:ecbc6ec50db0f6e2"
  explanation: "sha256:1ef14dafef1f07ca"
  complexity: "sha256:c290d63fffd6986b"
  exercise.difference-too-short: "sha256:aaab5863b333c3c0"
  exercise.check-lies: "sha256:293a2d47d205617d"
  precondition.whole-samples-that-fit: "sha256:65645489161ab21e"
  precondition.sizes-and-gain: "sha256:db0dc87892214643"
  property.one-output-a-block: "sha256:e43e4819bcb0f59a"
  property.values-are-the-weighted-sums: "sha256:e8bffeff888d6887"
  property.sums-are-the-samples-added-up: "sha256:28115981fd371311"
  property.gain-and-width: "sha256:d5c3224acf7a5c86"
  property.wraps-of-the-running-sums: "sha256:d06b72e8f3561f15"
  formal.scope: "sha256:b564147d4f6add8f"
  param.bits: "sha256:e8b926829b3c4247"
  param.delay: "sha256:a8b41bbeee413a17"
  param.down: "sha256:e3265e2bbfe0fa6f"
  param.samples: "sha256:3ea99cbea8db7095"
  param.stages: "sha256:213670230f378119"
  motivation: "sha256:53c46a0908e70656"
  steps: "sha256:e22e7e4656d710ed"
  complexity-interpretation: "sha256:5885482d639dc2c8"
  experiment: "sha256:c01d4cc76d09d676"
  teaching: "sha256:bab04236c228c1a4"
  accessibility: "sha256:2dc5ea0a87554278"
  objective.moving-sum: "sha256:67afb5f7b3127fcf"
  objective.register-width: "sha256:4737a99865b7fb15"
  objective.zeros: "sha256:059c06db0e61c8d6"
  misconception.overflow-is-a-fault: "sha256:8c90bdb6063138f8"
  misconception.flat-band: "sha256:ca255b26759f489d"
  misconception.wider-differences: "sha256:6e62728182a4d9c3"
---

## title

Decimační filtr CIC

## summary

Vzorkovací frekvence snížená `down`-krát pouhým sčítáním: `stages` průběžných součtů, jedna ponechaná hodnota z každých `down` a `stages` rozdílů přes `delay` ponechaných hodnot.

## explanation

Průběžný součet bez sebe sama před několika vzorky je součet vzorků mezi tím. Každý stupeň je tedy klouzavý součet `down`·`delay` vzorků a filtr je `stages` takových součtů za sebou; rozdíly se berou až po zahození hodnot, kde potřebují jen `delay` registrů. Průběžné součty rostou bez mezí a přetékají. Nevadí to: registry mají `bits` bitů a přetáčejí se, každé sčítání je správné až na násobek 2^`bits`, a kde se odpověď do registru vejde, je přesná. Odpověď je nejvýš `gain` = (`down`·`delay`)^`stages` krát největší vzorek a `needed` je počet bitů, které to zabere. `wraps` počítá sčítání, která přešla přes konec registru, a `fits` říká, jestli je `bits` aspoň `needed`. `steps` drží pro každý výstup poslední průběžný součet ve chvíli, kdy byl ponechán, a hodnotu; velikost vzorků dostaneš dělením hodnoty číslem `gain`.

## complexity

N sčítání na příchozí vzorek a dalších N na výstup, žádné násobení a N(1 + M) registrů, ať je decimace jakákoli

## exercise.difference-too-short

Vezmi každý rozdíl od hodnoty samé, ne od té ponechané předtím: přečti řádek až potom, co do něj hodnota vešla. Se zpožděním jedna nevyjde vůbec nic; spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.check-lies

Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.whole-samples-that-fit

bits je celé číslo od 2 do 48 a samples drží 1 až 1024 celých čísel, která se vejdou do registru o tolika bitech.

## precondition.sizes-and-gain

down je 1 až 64, stages 1 až 6 a delay 1 nebo 2, vše celá čísla, a (down·delay)^stages je nejvýš 2^40 a krát největší vzorek méně než 2^62.

## property.one-output-a-block

na každý plný blok vzorků připadá jeden krok, v pořadí, a jeho čísla se vejdou do registru

## property.values-are-the-weighted-sums

každá hodnota je součet vzorků pod vahami filtru, přesně tam, kde je registr dost široký, a jinak až na násobek jeho velikosti

## property.sums-are-the-samples-added-up

každý ponechaný průběžný součet jsou dosavadní vzorky, každý započtený tolikrát, kolikrát ho stupně sečtou, až na násobek velikosti registru

## property.gain-and-width

gain je součet vah, needed nejmenší počet bitů, do kterých se vejde gain krát největší vzorek, a fits je porovnává

## property.wraps-of-the-running-sums

wraps jsou sčítání, jejichž přesný výsledek se nevejde do registru, jedno po druhém

## formal.scope

Lean dokazuje pro vlastní model v celých číslech, že průběžné součty, decimace a rozdíly dají stejné výstupy jako tolik klouzavých součtů ponechaných jednou z down, že registry, které se přetáčejí při každém sčítání, se od té odpovědi liší o násobek své velikosti, že odpověď je přesná tam, kde se gain krát největší vzorek vejde do registru, že konstanta vyjde gain-krát větší, jakmile se filtr naplní, a že každý referenční případ má hodnoty uvedené o klouzavých součtech. Nic nedokazuje, co filtr propustí nebo zadrží, ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 celých čísel, která se vejdou do registru

## param.down

kolik vzorků přijde do jednoho, R

## param.stages

průběžné součty a stejně tolik rozdílů, N

## param.delay

přes kolik ponechaných hodnot sahá rozdíl, M

## param.bits

bity každého registru včetně znaménka

## motivation

Softwarové rádio poslouchá pásmo široké dva miliony vzorků, aby slyšelo stanici, které stačí padesát
tisíc. Všechno ostatní musí pryč dřív, než se na ni složí, a filtr, který to udělá, běží na plné frekvenci.
Násobení je tam to, co si čip může dovolit nejméně. Tenhle filtr žádné nemá a nevadí mu ani to, že jeho
registry přetékají.

## steps

1. Přičti vzorek k prvnímu průběžnému součtu, ten k druhému a tak dál přes všechny stupně (`stages`).
2. Po každých `down` vzorcích si nech poslední průběžný součet; ostatní, které prošly, zapomeň.
3. Odečti od ponechané hodnoty tu, která byla ponechaná o `delay` dřív; udělej to jednou za každý stupeň.
4. Nech každý registr přetočit se na jeho konci; počítej to do `wraps`, ale neopravuj.
5. Vyděl číslem `gain`, pokud chceš velikost vzorků.

```math
s_n = s_{n-1} + x_n, \qquad y_m = c_m - c_{m-M}
```

Průběžný součet přičte každý vzorek k součtu před ním. Rozdíl odečte od ponechané hodnoty c tu, která
byla ponechaná o M míst dřív, kde M je `delay`.

## complexity-interpretation

Dvojnásobná decimace nestojí víc sčítání ani víc registrů, jen jeden bit navíc v každém za každý stupeň.
Platí se jinde: pásmo se ke krajům propadá a musí ho srovnat filtr s násobením, ten ale běží na nízké
frekvenci, kde je času dost.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/cic-decimator) a spusť požadavek níže,
konstantu jedna. Poslední hodnoty jsou 16, tedy `gain`, přestože průběžný součet (`sum`) šel cestou z 10 na
-28. Pak nastav `bits` na 5: `fits` se změní na false a stejná konstanta vyjde jako -16.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"down":4,"stages":2,"delay":1,"bits":6}
```

## teaching

Použij hodiny: od deseti do dvou jsou čtyři hodiny, i když dvě je méně než deset. Registr jsou takové
hodiny a rozdíl z nich přečtený je správný, dokud je kratší než jedna otočka. Nech studenty najít šířku, při
které to selže, ručně. Řekni nahlas, že soubor v Leanu to dokazuje pro každý signál a každou velikost
registru, což by žádný počet spuštění nedokázal.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s průběžným součtem a hodnotou, takže součet, který
mění znaménko, zatímco hodnota stojí, se dá přečíst jako čísla. `gain`, `needed`, `fits` a `wraps` jsou
jednotlivé hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází výstupy šipkami.

## objective.moving-sum

Vysvětlit, proč je průběžný součet bez své minulosti klouzavý součet a proč se rozdíl smí brát až po decimaci.

## objective.register-width

Spočítat šířku registru z decimace, počtu stupňů a vzorků.

## objective.zeros

Najít frekvence, které filtr odstraní úplně, a říct, proč jsou to ty správné.

## misconception.overflow-is-a-fault

Průběžné součty přetékají pořád a není to závada; tou je jen odpověď, která se do registru nevejde.

## misconception.flat-band

Filtr není v pásmu plochý; ke krajům klesá, s každým stupněm víc.

## misconception.wider-differences

Širší registr v rozdílech nepomůže tam, kde byly průběžné součty užší.
