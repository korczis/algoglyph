---
schema: algoglyph.i18n/v1
id: articulation-points
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:c6b11edf67c48980"
  summary: "sha256:738f007219ae5527"
  explanation: "sha256:0e611aa16fa7d25a"
  complexity: "sha256:2f838c97687d0598"
  exercise.any-root-separates: "sha256:0e7aaebd4f32f970"
  exercise.climb-above-only: "sha256:eb29c1b5d1262a78"
  exercise.bridge-counted-as-cycle: "sha256:f6acf2842c1c3a86"
  exercise.check-lies: "sha256:e1ac74eeb0b96ab6"
  precondition.cut-vertex-graph: "sha256:62d58ffa90800e43"
  property.cut-iff-deletion-separates: "sha256:2515f2463f1d8b16"
  property.blocks-stay-joined: "sha256:4aa9ab7ea10a43ae"
  property.blocks-in-order-closed: "sha256:af97cc645966ded4"
  property.cut-counts-recount: "sha256:ffa7689cf224a380"
  property.cut-trace-replays: "sha256:50c6c63a061e3ee4"
  formal.scope: "sha256:4f2d82a45ec34c35"
  param.edges: "sha256:ce6b23c881666e84"
  param.start: "sha256:58734eb5b77c922d"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:5ccb62ba0fde1377"
  steps: "sha256:e28e0e4df4113d22"
  complexity-interpretation: "sha256:890baa0072ae72fd"
  experiment: "sha256:05955d62b64a2c66"
  teaching: "sha256:cc779fab1e9db31e"
  accessibility: "sha256:d92dd2d6e5aae608"
  objective.low-points-decide: "sha256:a1328f5616f918e1"
  objective.read-the-low-points: "sha256:45860efa2539149c"
  objective.count-the-blocks: "sha256:dbcddfac5f50a4c4"
  misconception.a-cycle-spares: "sha256:1d633f4edd046445"
  misconception.every-bridge-end: "sha256:d8782e3962e47216"
---

## title

Artikulační body

## summary

Najde vrcholy neorientovaného grafu, jejichž odebráním se jejich kus rozpadne na dva, a dvojitě
souvislé bloky mezi nimi: jedno prohledávání do hloubky s low-pointy, ze `start` a potom z každého
dosud nenavštíveného vrcholu.

## explanation

Vrchol u, který není kořen, odděluje podstrom svého potomka v, když žádná zpětná hrana z toho
podstromu nestoupá nad u, tedy `low[v] >= disc[u]`; kořen odděluje, když má ve stromu dva potomky
nebo víc. Hrany, které přibyly na zásobník od hrany stromu z u do v, pak tvoří jeden dvojitě
souvislý blok a `block` dává každé hraně její blok v pořadí, v jakém se bloky uzavírají; smyčka do
žádného nepatří a má −1. `cut` má pro každý vrchol jeden příznak, `points` označené vrcholy; blok z
jediné hrany je most a `on_cycle` počítá artikulační body, které leží v bloku ze dvou nebo více
hran, kde každým vrcholem prochází cyklus. `scans` počítá prozkoumané hrany. Každý řádek `events` je
jeden krok: vstup do vrcholu, hrana, která stoupá k dříve navštívenému vrcholu (`back`), nebo
dokončení vrcholu, s hodnotou `low` známou v tu chvíli a s rodičem nebo vrcholem, ke kterému se
stoupá, v poli `other`. `block` je blok, který dokončení uzavře, −1 pro žádný.

## complexity

O(V + E), tedy lineárně v počtu vrcholů a hran

## exercise.any-root-separates

Označ kořen už při jednom potomkovi ve stromu místo dvou. Start referenčního grafu leží v
trojúhelníku a jeho odebráním se nic neoddělí; orákulum ho jmenuje.

## exercise.climb-above-only

Uzavři blok, jen když podstrom nedosáhne ani na samotný vrchol, tedy podle pravidla pro mosty.
Vrcholy, kde se setkávají cykly, se pak přehlédnou a hrany cyklu zůstanou bez bloku.

## exercise.bridge-counted-as-cycle

Počítej blok z jediné hrany jako blok s cyklem. Na cestě je prostřední vrchol artikulační bod a na
žádném cyklu neleží, a přesto teď `on_cycle` říká 1.

## exercise.check-lies

Znovu přehlédnuté artikulační body, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola
balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.cut-vertex-graph

vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1 a edges je seznam
nejvýše 600 neorientovaných hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované hrany jsou
povolené a třetí číslo v hraně se nečte.

## property.cut-iff-deletion-separates

vrchol je označený právě tehdy, když po jeho odebrání zůstane víc kusů, než graf měl

## property.blocks-stay-joined

dvě hrany sdílejí blok právě tehdy, když je spojuje řetěz hran, které se potkávají ve vrcholu a
zůstanou spojené i bez něj; smyčka nemá žádný

## property.blocks-in-order-closed

bloky jsou číslované od 0 v pořadí, v jakém je dokumentované hledání uzavírá

## property.cut-counts-recount

seznam artikulačních bodů, jejich počet, počet bloků, artikulační body na cyklu a počet
prozkoumaných hran se rovnají nezávislému přepočtu

## property.cut-trace-replays

události jsou dokumentované hledání krok po kroku, každá s low-pointem známým v tu chvíli a každý
blok tam, kde se uzavře

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
vrchol s nejvýše jedním sousedem, nepočítaje smyčky, nikdy není artikulační bod: každá procházka
mezi dvěma jinými vrcholy má náhradu, která se mu vyhne. Low-pointy s definicí nespojuje a o blocích
neříká nic. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu
nezávislým orákulem, referenčními případy a pokaženými variantami.

## param.edges

neorientované hrany [odkud, kam]

## param.start

vrchol, ze kterého začíná první hledání

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Který jediný směrovač při poruše odřízne část sítě? Který člověk je posledním poutem mezi dvěma
týmy? Takový vrchol je artikulační bod. Mezi nimi zůstávají bloky, části, které přežijí ztrátu
kteréhokoli jednoho vrcholu, a kdo zná obojí, ví, kde se druhé spojení vyplatí.

## steps

1. Prohledávej do hloubky a dej každému vrcholu čas vstupu; jeho low-point začíná na stejném čísle.
2. Každou hranu dej při prvním průchodu na druhý zásobník, ať je to hrana stromu, nebo cesta zpět
   nahoru.
3. Cesta zpět nahoru sníží low-point na čas vstupu vrcholu, ke kterému vede.
4. Když se vrchol dokončí, porovnej jeho low-point s časem vstupu rodiče. Není-li dřívější, nic pod
   ním nestoupá nad rodiče: odeber hrany z druhého zásobníku až po hranu mezi nimi. Tvoří jeden
   blok.
5. Rodič je pak artikulační bod, pokud to není kořen. Kořen jím je, jen když má ve stromu dva
   potomky nebo víc.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c \ge t_v
```

Low-point l vrcholu v je nejmenší z jeho času vstupu t, z časů vstupu, kam vedou jeho cesty zpět nahoru,
a z low-pointů jeho potomků c. Není-li low-point potomka dřív než vstup do v, uzavírají spolu blok.

## complexity-interpretation

Jediné prohledávání do hloubky najde artikulační body i bloky zároveň. Každá hrana se prozkoumá z
obou konců kromě hran stromu, po kterých se zpět nejde, a každá jde jednou na druhý zásobník a
jednou z něj, takže práce roste s V + E. Odebrat postupně každý vrchol a spočítat kusy, jak odpověď
posuzuje orákulum, stojí V-krát tolik.

## experiment

1. Spusť referenční graf a krokuj, dokud se neuzavře první blok: je to jediná hrana 5–6.
2. Přidej hranu `[6, 0]`. Oba trojúhelníky i hrany mezi nimi se spojí v jeden blok a žádný
   artikulační bod tam nezbude.
3. Změň `start` na 3. Bloky se uzavírají v jiném pořadí, artikulační body zůstanou.
4. Udělej z vrcholu 2 list tím, že odebereš hrany `[1, 2]` a `[2, 0]`: už nic neodděluje.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Past je v kořeni. Každý jiný vrchol má nad sebou něco, od čeho může odříznout; kořen ne, takže jeden
potomek nedokazuje nic a dva dokazují všechno. Nech třídu prohledat trojúhelník z každého rohu a pak
cestu od prostředka. Stojí za to zeptat se i na to, proč tady porovnání připouští rovnost, a u mostů
ne: cyklus procházející vrcholem zachrání hranu nad ním, ale vrchol sám nezachrání.

## accessibility

Obrázek říká svůj stav textem: do kolika vrcholů se vstoupilo a kolik artikulačních bodů se našlo;
každý low-point stojí u svého vrcholu. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen
barvou, a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník
kroků se ovládá šipkami.

## objective.low-points-decide

Najdi artikulační body jedním prohledáváním do hloubky s low-pointy: vrchol jím je právě tehdy, když
podstrom některého potomka nemá zpětnou hranu, která by stoupala nad něj.

## objective.read-the-low-points

Přečti low-pointy ze stromu hledání (silné hrany) a ze zpětných hran (barva čela), ze kterých se
počítají.

## objective.count-the-blocks

Spočítej dvojitě souvislé bloky, tedy kusy, které zůstanou souvislé po odebrání kteréhokoli jednoho
vrcholu a sdílejí spolu nejvýše jeden vrchol, vždy artikulační bod.

## misconception.a-cycle-spares

Ležet na cyklu vrchol neušetří; vrchol, kde se cyklus potkává s větví nebo s jiným cyklem, je pořád
jedinou cestou mezi nimi a obrázek je počítá zvlášť jako artikulační body na cyklu.

## misconception.every-bridge-end

Každý konec mostu je artikulační bod; konec bez další hrany není, protože jeho odebráním zůstane
zbytek v jednom kuse.
