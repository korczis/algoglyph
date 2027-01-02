---
schema: algoglyph.i18n/v1
id: farrow-interpolator
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:75e8456d9ddb4387"
  summary: "sha256:b064a1264c8d7ee3"
  explanation: "sha256:69c3f2214d0d4e3b"
  complexity: "sha256:66a9a77a750e1a57"
  exercise.straight-line: "sha256:7a6ecd2d31e304aa"
  exercise.check-lies: "sha256:d6d13d9075dfa374"
  precondition.signal-to-delay: "sha256:045d80b23cff588e"
  precondition.delay-for-every-sample: "sha256:13692f5a396d5252"
  property.delay-cut-in-two: "sha256:ae32066f2a080480"
  property.cubic-through-four-samples: "sha256:0a358e38d9939836"
  property.read-with-the-weights-of-the-delay: "sha256:7866820208fb8cce"
  formal.scope: "sha256:5456c435eab42900"
  param.delays: "sha256:c10f417f557df3d9"
  param.samples: "sha256:1766ac95c34aad1a"
  motivation: "sha256:9f917d59fbffe25c"
  steps: "sha256:b478f3135b9fa9bf"
  complexity-interpretation: "sha256:bfa103892b77e370"
  experiment: "sha256:9c9326fc030e1cf6"
  teaching: "sha256:4cca5141c509150f"
  accessibility: "sha256:06b76fef292c9cee"
  objective.whole-and-part: "sha256:c4b402b7ae447c8f"
  objective.filters-stay: "sha256:db636a115c501598"
  objective.which-tones: "sha256:3f972bd096120bba"
  misconception.a-cubic-each: "sha256:64c30998427ef443"
  misconception.bends-the-pitch: "sha256:e50f6dc4a9add4f5"
  misconception.not-rounding: "sha256:7d7dfd9370931edf"
---

## title

Farrowovo proměnné zlomkové zpoždění

## summary

Zpoždění, které se smí měnit v každém vzorku a nemusí být celé: kubika čtyřmi vzorky, čtená tam, kam zpoždění padne.

## explanation

Pro vzorek n se zpoždění rozdělí na celé vzorky a část `part` od 0 do necelé 1. Hledaná hodnota leží mezi vzorkem `from` = n - celé a tím před ním. Těmito dvěma a ještě jedním na každé straně se proloží kubika. Její koeficienty `c0` až `c3` dají čtyři malé filtry s pevnými činiteli; žádný z nich zpoždění nezná. Zná ho jen poslední řádek: value = ((c3 part + c2) part + c1) part + c0, Hornerovo schéma. Nové zpoždění tak nestojí nic než jinou `part`, kdežto filtr s činiteli spočtenými pro jedno zpoždění by potřeboval nové. Před prvním vzorkem je ticho. Zpoždění je aspoň 1, protože kubika bere i vzorek po `from`.

## complexity

O(n) pro n vzorků, pro každé zpoždění stejně práce

## exercise.straight-line

Vynech v posledním řádku dva horní koeficienty, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Filtry pořád dávají správnou kubiku, ale nikdo ji nečte.

## exercise.check-lies

Zmenši jeden z pevných filtrů na polovinu a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.signal-to-delay

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.delay-for-every-sample

delays má pro každý vzorek jedno číslo od 1 do 2048.

## property.delay-cut-in-two

každý krok čte mezi správnými dvěma vzorky, v té části zpoždění, která zbývá

## property.cubic-through-four-samples

kubika s koeficienty c0 až c3 prochází čtyřmi vzorky kolem místa

## property.read-with-the-weights-of-the-delay

každá hodnota jsou čtyři vzorky s vahami, které patří k jejímu zpoždění

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že čtyři pevné filtry a Hornerovo schéma dají v každém místě totéž co Lagrangeovy váhy, že kubika prochází svými čtyřmi vzorky, že signál se čte přesně všude, kde čtyři vzorky leží na jedné kubice, a o kolik se mine čtvrtá mocnina, že hodnota neskočí tam, kde celá část zpoždění vzroste o jedna, že čtení z druhé strany dá totéž, že celé zpoždění vrátí vzorky, že žádný výstup nezávisí na zpoždění u jiného vzorku a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, o kolik se mine tón, že je sklon hladký, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 4096 hodnot v rozsahu ±1e6

## param.delays

zpoždění u každého vzorku, ve vzorcích od 1 do 2048; tolik jako vzorků

## motivation

Zpoždění o tři a čtvrt vzorku a u dalšího vzorku o trochu víc. Zvuk je třeba číst mezi jeho vzorky, pokaždé jinde,
a filtry, které to dělají, se nikdy nemění.

## steps

1. Rozděl zpoždění na celé vzorky a část menší než jedna.
2. Vrať se o celé vzorky a vezmi tam čtyři: dva kolem místa a ještě jeden na každé straně.
3. Ať čtyři pevné filtry dají koeficienty kubiky, která jimi prochází.
4. Přečti kubiku v té části, Hornerovým schématem.

```math
y = \bigl( (c_3 p + c_2)\,p + c_1 \bigr)\,p + c_0
```

Hodnota y je kubika v části p: začni nejvyšším koeficientem a třikrát vynásob p a přičti další.

## complexity-interpretation

Každý vzorek stojí stejně, ať zpoždění stojí, nebo letí. S nejdelším zpožděním roste jen paměť.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator) a spusť požadavek níže,
jedno lupnutí o síle 16 zpožděné o vzorek a půl. Vyjde jako -1, 9, 9, -1: to jsou váhy místa v půli cesty. Změň
třetí zpoždění na 2 a změní se jen třetí hodnota.

```json input
{"samples":[16,0,0,0,0],"delays":[1.5,1.5,1.5,1.5,1.5]}
```

## teaching

Udělej na čtverečkovaný papír čtyři tečky a veď jimi od ruky hladkou křivku. Ptej se na výšku mezi dvěma
prostředními, nejdřív v půli, pak ve čtvrtině. Křivka se kreslí jednou; hýbe se jen prst.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s místem, částí, čtyřmi koeficienty a hodnotou, takže nic
nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.whole-and-part

Vysvětlit, jak se zpoždění dělí na celé vzorky a část a o čem která z nich rozhoduje.

## objective.filters-stay

Říct, proč čtyři filtry nemusí zpoždění znát.

## objective.which-tones

Říct, které tóny se mezi dvěma vzorky čtou dobře a které ne.

## misconception.a-cubic-each

Kubika se neprokládá signálem jednou; každý výstup má vlastní, čtyřmi vzorky kolem svého místa.

## misconception.bends-the-pitch

Pohyblivé zpoždění zvuk nejen posouvá; dokud se mění, ohýbá i výšku.

## misconception.not-rounding

Přesnější počítání chybu u vysokých tónů neodstraní; čtyři vzorky z nich nenesou dost.
