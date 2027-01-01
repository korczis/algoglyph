---
schema: algoglyph.i18n/v1
id: connected-components
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:65f253dc905b7f5d"
  summary: "sha256:248010503e96e5f9"
  explanation: "sha256:ad2d3f1a0a2d412f"
  complexity: "sha256:2f838c97687d0598"
  exercise.label-from-the-last: "sha256:93f611529dc661cd"
  exercise.one-way-edges: "sha256:bb5a4bebe1af51d2"
  exercise.forget-to-count: "sha256:2e4bfd9fa737a5ac"
  exercise.check-lies: "sha256:061d08792ce50356"
  precondition.undirected-graph: "sha256:dc4c6734cf38c36a"
  property.one-label-per-piece: "sha256:98840ee23eea61e1"
  property.labels-in-order-met: "sha256:bd9ea4cfaa5c2ff5"
  property.component-counts-recount: "sha256:042d28e5d572a338"
  property.component-trace-replays: "sha256:8c305d2b66b3f066"
  formal.scope: "sha256:a5f51dcff86e3aa7"
  param.edges: "sha256:ce6b23c881666e84"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:c38c7c21dfb9463b"
  steps: "sha256:cc0bb3c985d1c89b"
  complexity-interpretation: "sha256:1857edb6f3699095"
  experiment: "sha256:5513e6b918e02e33"
  teaching: "sha256:ef31ed2aee83b3fd"
  accessibility: "sha256:122dce16982d179f"
  objective.label-every-piece: "sha256:019fdd20a6aa9389"
  objective.compare-the-inputs: "sha256:8cf2222225a10698"
  objective.watch-pieces-merge: "sha256:faeea39690ee69c1"
  misconception.edge-order-decides-labels: "sha256:40b89d828f812421"
  misconception.one-search-suffices: "sha256:034ce585b1083a8f"
---

## title

Souvislé komponenty

## summary

Rozdělí neorientovaný graf na kusy, které spolu nesouvisejí: z každého dosud neoznačeného vrcholu,
vzestupně, prohledá vše, kam se dá dojít, a dá tomu další číslo.

## explanation

Každé hledání vezme vrchol ze zásobníku, označí jeho neoznačené sousedy a položí je na zásobník,
hrany každého vrcholu v pořadí, v jakém jsou vypsané, takže se každý vrchol označí jednou a každá
hrana prozkoumá z obou konců. `comp` je číslo kusu u každého vrcholu, 0 pro kus s vrcholem 0 a dál
podle toho, v jakém pořadí se na kusy narazilo; `sizes` je počet vrcholů každého kusu a `largest`
největší z nich. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: nový kus u
svého prvního vrcholu (`seed`), vrchol vzatý ze zásobníku (`take`) nebo soused, který dostal číslo
(`label`), s vrcholem, odkud přišlo, v poli `other`.

## complexity

O(V + E), tedy lineárně v počtu vrcholů a hran

## exercise.label-from-the-last

Hledej neoznačené vrcholy od posledního dolů. Každý kus dostane pořád jedno vlastní číslo, takže
kusy jsou správně, ale jsou očíslované v jiném pořadí; přečti, které vlastnosti to říkají.

## exercise.one-way-edges

Dovol jít po každé hraně jen od jejího prvního vrcholu ke druhému. Vrchol 0 se pak nedostane k
vrcholu 1, i když je spojuje hrana; orákulum jmenuje dva spojené vrcholy s různými čísly.

## exercise.forget-to-count

Nepočítej vrchol, když dostane číslo. Čísla zůstanou správně a každý kus o sobě tvrdí, že má jediný
vrchol.

## exercise.check-lies

Znovu jednosměrné hrany, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku
projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.undirected-graph

vertices je celé číslo od 1 do 400 a edges je seznam nejvýše 4000 neorientovaných hran [odkud, kam]
mezi vrcholy 0 až vertices − 1; smyčky a opakované hrany jsou povolené a třetí číslo v hraně se
nečte.

## property.one-label-per-piece

dva vrcholy mají stejné číslo právě tehdy, když je spojuje procházka po hranách

## property.labels-in-order-met

čísla jdou od 0 v pořadí, v jakém přicházejí nejmenší vrcholy kusů

## property.component-counts-recount

počet kusů, velikost každého, největší z nich a počet prozkoumaných hran se rovnají nezávislému
přepočtu

## property.component-trace-replays

události jsou dokumentované hledání krok po kroku: nový kus, vrchol vzatý ze zásobníku, označený
soused

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že být
spojen procházkou je ekvivalence, že číslování stejné na obou koncích každé hrany je stejné podél
každé procházky, takže vrcholy s různými čísly leží v různých kusech, a že čísla referenčního
požadavku takové číslování tvoří. Nedokazuje, že se počet čísel rovná počtu kusů. Nic nedokazuje, že
algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým orákulem, referenčními
případy a pokaženými variantami.

## param.edges

neorientované hrany [odkud, kam]

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Souvisí tu všechno se vším? Síťař se na to ptá u kabelů, biolog u sítě proteinů, grafický program u
bodů jednoho tvaru a vyšetřovatel u lidí se společnou adresou. Odpověď rozdělí graf na kusy: uvnitř
kusu se dá z každého vrcholu dojít do každého jiného a mezi dvěma kusy nevede žádná cesta.

[weapon](https://github.com/korczis/weapon) se ho ptá, kteří hostitelé při skenu sítě odpověděli
stejně: vrcholem je hostitel i to, co má s jinými společné, a kusy odpovědi jsou skupiny. Na co
weapon spoléhá, říká [ARCHITECTURE.md](https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#runtime-capabilities); přečti si
to, než změníš požadavek, odpověď nebo meze.

## steps

1. Vezmi nejmenší vrchol bez čísla a dej mu další číslo.
2. Polož ho na zásobník.
3. Vezmi vrchol ze zásobníku a projdi jeho hrany.
4. Soused bez čísla dostane totéž číslo a jde na zásobník.
5. Když je zásobník prázdný, je kus hotový: zapiš jeho velikost.

Opakuj od kroku 1, dokud nemá číslo každý vrchol.

## complexity-interpretation

Každý vrchol dostane číslo jednou a jednou se dostane na zásobník a na každou hranu se hledání
podívá z obou konců, takže `scans` je na každém vstupu dvojnásobek počtu hran, za každou smyčku o
jednu méně. Počet ani tvar kusů na tom nic nemění: graf z jednoho kusu stojí stejně jako stejný
počet hran ve stovce kusů.

## experiment

1. Spusť referenční graf: sedm vrcholů, dvojice a jeden osamělý vrchol.
2. Přidej hranu `[6, 7]`. Ze dvou kusů je jeden a další čísla se posunou o jedno dolů.
3. Přidej hranu uvnitř kusu: žádné číslo se nezmění, jen `scans` vzroste o dvě.
4. Přeházej hrany. Záznam se změní, čísla ne.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Nech třídu najít kusy dvěma způsoby a porovnejte je. Napoprvé se všichni rozlévají ze startu ven,
jako to dělá skript. Napodruhé každý vrchol zvedne své vlastní číslo a stále je nahrazuje nejmenším
číslem mezi sousedy, dokud se něco mění; tak skript posuzuje orákulum. Oba způsoby nemají společný
jediný krok a končí stejnými kusy, protože oba jen předávají něco po hraně, a kde není procházka,
tam nic neprojde.

## accessibility

Obrázek říká svůj stav textem: kolik vrcholů má číslo, na kolik kusů se narazilo a kolik vrcholů
čeká na zásobníku. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen barvou, a každá
událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá
šipkami.

## objective.label-every-piece

Označ každý vrchol komponentou, kam se z něj dá dojít: jedno prohledávání do hloubky z každého dosud
neoznačeného vrcholu, každá komponenta vlastní barvou.

## objective.compare-the-inputs

Porovnej vstup s oddělenými ostrovy, který má několik komponent už z konstrukce, s náhodným řídkým
vstupem, kde bývá jedna velká a několik malých, a se souvislými vstupy, geometrickým a mřížkou.

## objective.watch-pieces-merge

Zvyšuj počet hran na vrchol u náhodného vstupu a sleduj, jak se mnoho malých komponent slije v jednu
velkou.

## misconception.edge-order-decides-labels

Čísla závisí na pořadí, v jakém jsou hrany vypsané; závisí na něm jen záznam, protože kus dostává
číslo podle svého nejmenšího vrcholu.

## misconception.one-search-suffices

Jedno hledání najde všechny kusy; hledání se zastaví na hranici svého kusu a každý další kus
potřebuje nový start.
