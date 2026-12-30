---
schema: algoglyph.i18n/v1
id: comb-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:03c48981fd3dd7da"
  summary: "sha256:ae02464ceb236ff6"
  explanation: "sha256:ee693f21da8fa8c2"
  complexity: "sha256:9a9133ca8dc29800"
  exercise.feed-the-sample: "sha256:350dd6a4832bbbee"
  exercise.check-lies: "sha256:d26b4d3822a021c7"
  precondition.samples-to-comb: "sha256:045d80b23cff588e"
  precondition.two-gains-and-a-line: "sha256:948322031a2bb5ed"
  property.sum-of-the-echoes: "sha256:4d8c8544a97f6e01"
  property.peak-is-the-loudest: "sha256:7c23604aa6db4ef1"
  formal.scope: "sha256:a7f6907d0ba3b87f"
  param.back: "sha256:b193fff8b79dfb12"
  param.delay: "sha256:1ee6d330fcf1808a"
  param.forward: "sha256:50151ee63d5cba75"
  param.samples: "sha256:1766ac95c34aad1a"
  motivation: "sha256:a20655116ba2bbc9"
  steps: "sha256:f28d1323c03c77be"
  complexity-interpretation: "sha256:4e5cb02f65009975"
  experiment: "sha256:e77caa080228aeb3"
  teaching: "sha256:7c25110a0c82e0ae"
  accessibility: "sha256:c1a78011589d98fa"
  objective.where-the-teeth-stand: "sha256:6da470ce30df1cf3"
  objective.echo-of-an-echo: "sha256:a9084022f0332a97"
  objective.undo: "sha256:dd39cf28c9fca22b"
  misconception.longer-is-higher: "sha256:a2f4d24931194ce2"
  misconception.doubles-every-pitch: "sha256:7c15953129ae4c4c"
  misconception.full-strength: "sha256:d344cf5c330116cc"
---

## title

Hřebenový filtr

## summary

Zvuk a jeho vlastní ozvěna: výšky v pravidelných rozestupech zesílí a ty mezi nimi zmizí.

## explanation

Linka o `delay` vzorcích drží, co se do ní vložilo. U každého vzorku se vezme její konec. `back` krát tento konec se přičte ke vzorku a vloží dopředu; `forward` krát tento konec se přičte k tomu, co jde ven. Se samotným `forward` je ozvěna jedna a ruší výšky, kterým se do linky vejde o půl otáčky víc. Se samotným `back` se ozývá i ozvěna a zvoní výšky, které v lince udělají celé otáčky. Je-li `forward` opakem `back`, obě se zruší a signál projde, jak přišel. `steps` drží pro každý vzorek konec linky, vložené a hodnotu, která jde ven; `peak` je velikost největší hodnoty.

## complexity

O(n) pro n vzorků, v paměti na jednu zpožďovací linku

## exercise.feed-the-sample

Vkládej do linky holý vzorek, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Ozvěna přijde jednou a dost.

## exercise.check-lies

Tvrď, že vrchol je nula, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-comb

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.two-gains-and-a-line

forward je od -1 do 1, back od -0,999 do 0,999 a delay celé číslo od 1 do 1024.

## property.sum-of-the-echoes

každá hodnota je součet známých odpovědí na vzorky před ní

## property.peak-is-the-loudest

peak je velikost největší hodnoty

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že pro každý signál, oba zisky a každou linku druhý hřeben s prohozenými zisky opačného znaménka vrátí signál přesně, když obě začnou se stejnou linkou, že za každou hodnotu dovnitř jde jedna ven, že sama smyčka od prázdné linky splňuje v každém vzorku rekurenci mezi vstupem a výstupem, že výstup je tedy vstup a jeho ozvěny s uvedenými vahami a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, kde zuby leží a jak jsou vysoké, že výstup zůstane omezený, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 4096 hodnot v rozsahu ±1e6

## param.forward

kolik z konce linky se přičte k tomu, co jde ven, -1 až 1

## param.back

kolik z konce linky se vrací dovnitř, -0,999 až 0,999

## param.delay

délka linky ve vzorcích, 1 až 1024

## motivation

Kdekoli jde zvuk nebo rádiová vlna dvěma cestami, potká sama sebe. Hřeben je to, co s ní to setkání udělá. Kdo
zná zpoždění, může ho využít: vzít brum i se všemi násobky, rozeznít strunu, nebo ozvěnu zase odstranit.

## steps

1. Vezmi, co stojí na konci linky.
2. Vlož vzorek a zisk back krát ten konec.
3. Vydej to, co se vložilo, a zisk forward krát týž konec.

```math
u_n = x_n + b\,u_{n-D}, \qquad y_n = u_n + f\,u_{n-D}
```

Vkládá se u, tedy vzorek plus zisk back b krát konec linky, který se vložil před D vzorky. Ven jde y,
tedy u plus zisk forward f krát týž konec.

## complexity-interpretation

Dva součiny a dva součty na vzorek, ať je linka jakkoli dlouhá. Se zpožděním roste jen paměť.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/comb-filter) a spusť požadavek níže, jedno
lupnutí o síle 16 linkou dvou vzorků, která vrací polovinu svého konce. Hodnoty jsou 16, 0, 8, 0, 4, 0, 2, 0.
Nastav `forward` na -0,5 a lupnutí vyjde samotné.

```json input
{"samples":[16,0,0,0,0,0,0,0],"forward":0,"back":0.5,"delay":2}
```

## teaching

Tleskněte před dlouhou zdí a spočítejte zpoždění ozvěny. Ať třída odvodí, které výšky zeď zesílí, pak totéž
zpoždění nastavte na stránce a porovnejte.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co opouští linku, co se vkládá a co jde ven,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.where-the-teeth-stand

Říct z délky linky, kde stojí zuby.

## objective.echo-of-an-echo

Rozeznat podle tvaru zubů jednu ozvěnu od ozvěny, která se ozývá znovu.

## objective.undo

Zrušit hřeben jiným hřebenem.

## misconception.longer-is-higher

Delší linka zuby nezvýší; jen je přiblíží k sobě.

## misconception.doubles-every-pitch

Jedna ozvěna v plné síle nezdvojí každou výšku; některé úplně odstraní.

## misconception.full-strength

Vrácená ozvěna musí být slabší než zvuk; v plné síle nikdy neskončí.
