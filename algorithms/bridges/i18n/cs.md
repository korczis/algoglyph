---
schema: algoglyph.i18n/v1
id: bridges
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:d982f029f5c8ab32"
  summary: "sha256:6ee6922b9bba8141"
  explanation: "sha256:6a8b6647c85c5556"
  complexity: "sha256:2f838c97687d0598"
  exercise.reach-the-end-itself: "sha256:e65d4b519752b5ff"
  exercise.skip-by-vertex: "sha256:b0986ecae78b4130"
  exercise.keep-the-low-point: "sha256:3ccc5878934deda1"
  exercise.check-lies: "sha256:2079053bc887146c"
  precondition.bridge-graph: "sha256:62d58ffa90800e43"
  property.bridge-iff-deletion-separates: "sha256:517717f8c85976a6"
  property.bridge-counts-recount: "sha256:c48c19dec9508769"
  property.bridge-trace-replays: "sha256:e49a07c9f4b8c442"
  formal.scope: "sha256:daa5b6453e383d30"
  param.edges: "sha256:ce6b23c881666e84"
  param.start: "sha256:58734eb5b77c922d"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:6e7ccf77074c0c6f"
  steps: "sha256:43298e8876c6c060"
  complexity-interpretation: "sha256:59758b8591a18a10"
  experiment: "sha256:e600758d3f6c5f40"
  teaching: "sha256:377a2de65eac320c"
  accessibility: "sha256:5a9a4b057949b12a"
  objective.low-points-decide: "sha256:e731b2987a47ab88"
  objective.cycles-save-edges: "sha256:76086e4df126320f"
  objective.compare-the-inputs: "sha256:2c8372f32a0ed25c"
  misconception.high-degree-saves: "sha256:0d7fc1774fb573c7"
  misconception.both-of-two-parallel: "sha256:a2e404592970002b"
---

## title

Mosty

## summary

Najde hrany neorientovaného grafu, jejichž odebráním se graf rozpadne: jedno prohledávání do hloubky
s low-pointy, ze `start` a potom z každého dosud nenavštíveného vrcholu.

## explanation

`low[v]` je nejdřívější čas objevení, kam se dá z podstromu vrcholu v dostat po hranách stromu dolů
a jednou zpětnou hranou nahoru. Hrana stromu z u do potomka v je most právě tehdy, když nic v
podstromu v nedosáhne na u ani výš, tedy `low[v] > disc[u]`; hrana mimo strom leží na cyklu a mostem
není nikdy. Druhá hrana mezi stejnými dvěma vrcholy je zpětná, takže most není ani jedna z nich, a
smyčka také ne. `bridge` má pro každou hranu jeden příznak v pořadí vstupu, `bridges` čísla
označených hran; `roots` počítá stromy hledání, jeden na komponentu, takže les má `vertices − roots`
hran. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: vstup do vrcholu, hrana,
která stoupá k dříve navštívenému vrcholu (`back`), nebo dokončení vrcholu, s hodnotou `low` známou
v tu chvíli a s rodičem nebo vrcholem, ke kterému se stoupá, v poli `other`. `edge` je hrana, kterou
se vstoupilo nebo na kterou se narazilo, a při dokončení právě nalezený most, −1 pro žádný.

## complexity

O(V + E), tedy lineárně v počtu vrcholů a hran

## exercise.reach-the-end-itself

Prohlas hranu stromu za most i tehdy, když její podstrom dosáhne na horní konec téže hrany. Každý
cyklus teď přijde o svou první hranu; najdi v referenčním grafu takovou a obejdi ji.

## exercise.skip-by-vertex

Zakaž návrat do rodičovského vrcholu místo návratu po hraně, kterou se vstoupilo. Při jediné hraně
mezi dvěma vrcholy je to totéž; při dvou se ta druhá přehlédne a ohlásí se most, který mostem není.

## exercise.keep-the-low-point

Nepředávej low-point dokončeného vrcholu rodiči. V kruhu ví o cestě zpět jen poslední vrchol, takže
hrany nad ním vypadají jako mosty.

## exercise.check-lies

Znovu mosty na cyklech, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku
projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.bridge-graph

vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1 a edges je seznam
nejvýše 600 neorientovaných hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované hrany jsou
povolené a třetí číslo v hraně se nečte.

## property.bridge-iff-deletion-separates

hrana je označená právě tehdy, když po jejím odebrání leží její konce v různých kusech

## property.bridge-counts-recount

seznam mostů, jejich počet, počet kusů grafu a počet prozkoumaných hran se rovnají nezávislému
přepočtu

## property.bridge-trace-replays

události jsou dokumentované hledání krok po kroku, každá s low-pointem známým v tu chvíli a každý
most tam, kde se najde

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
odebrání hrany, jejíž konce zůstanou spojené, nechá spojené všechny dvojice vrcholů, a že odebrání
každé jiné hrany oddělí její vlastní konce, takže stačí zkoušet dva konce. Low-pointy s touto
definicí nespojuje. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu
nezávislým orákulem, referenčními případy a pokaženými variantami.

## param.edges

neorientované hrany [odkud, kam]

## param.start

vrchol, ze kterého začíná první hledání

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Který jediný kabel po přeseknutí rozdělí síť na dvě? Která silnice po uzavření odřízne vesnici?
Taková hrana je most. Vyzkoušet postupně každou hranu otázku zodpoví, ale stojí to pokaždé celé
hledání; Tarjan v roce 1974 ukázal, že všechny najde jediné prohledávání do hloubky.

## steps

1. Prohledávej do hloubky a dej každému vrcholu čas vstupu; jeho low-point začíná na stejném čísle.
2. Když hrana stoupá k dříve navštívenému vrcholu, sniž low-point na jeho čas vstupu.
3. Když se vrchol dokončí, předej jeho low-point rodiči, pokud je nižší.
4. Pak porovnej: je-li low-point dokončeného vrcholu pozdější než čas vstupu rodiče, nic pod hranou
   nedosáhne na rodiče ani výš a hrana mezi nimi je most.
5. Přeskoč jen hranu, kterou se do vrcholu vstoupilo, ne rodiče: druhá hrana k rodiči je objížďka.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c > t_v
```

Low-point l vrcholu v je nejmenší z jeho času vstupu t, z časů vstupu, kam vedou jeho hrany zpět nahoru,
a z low-pointů jeho potomků c. Je-li low-point potomka později než vstup do v, je hrana k němu most.

## complexity-interpretation

Všechno udělá jedno hledání, takže cena je cena prohledávání do hloubky: každá hrana se prozkoumá z
obou konců kromě hran stromu, po kterých se zpět nejde. `scans` je proto bez smyček 2E − V + počet
kusů, ať graf vypadá jakkoli. Odebrat každou hranu a hledat znovu, jak odpověď posuzuje orákulum,
stojí E-krát tolik.

## experiment

1. Spusť referenční graf a krokuj k prvnímu mostu: přečti low-point vrcholu pod ním.
2. Přidej hranu `[6, 0]`. Mosty 2–3 a 5–6 teď leží na cyklu a mosty už nejsou.
3. Zapiš hranu `[7, 8]` dvakrát: mostem není ani jedna z nich.
4. Změň `start`. Low-pointy se změní, mosty ne.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Začni definicí a nech třídu odebírat hrany ručně. Někdo si brzy všimne, že na hraně ležící na cyklu
nikdy nezáleží; ta poznámka je věta a Lean ji v tomto balíčku dokazuje. Low-point je pak jen levný
způsob, jak se zeptat, zda hrana leží na cyklu: říká, jak vysoko se podstrom pod hranou dostane bez
ní. Obvyklá chyba je přeskočit rodičovský vrchol místo rodičovské hrany; nech třídu najít graf, na
kterém to selže.

## accessibility

Obrázek říká svůj stav textem: do kolika vrcholů se vstoupilo a kolik mostů se našlo; každý
low-point stojí u svého vrcholu. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen
barvou, a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník
kroků se ovládá šipkami.

## objective.low-points-decide

Najdi mosty prohledáváním do hloubky s low-pointy: hrana stromu je most právě tehdy, když nic pod ní
nemá zpětnou hranu k jejímu hornímu konci nebo výš.

## objective.cycles-save-edges

Všimni si, že každá hrana na cyklu přežije, takže most je jediné spojení obou stran, které spojuje.

## objective.compare-the-inputs

Porovnej vstupy: náhodný řídký, kde mnoho vrcholů visí na jedné hraně, a kruh malého světa, kde most
obvykle není žádný, protože každá hrana leží na nějakém cyklu kolem kruhu.

## misconception.high-degree-saves

Hrana mezi dvěma vrcholy s mnoha hranami nemůže být most; zachrání ji jedině cyklus, který jí
prochází, ať mají konce hran, kolik chtějí.

## misconception.both-of-two-parallel

Dvě hrany mezi stejnými dvěma vrcholy jsou obě mosty; každá je objížďkou té druhé, takže mostem není
ani jedna.
