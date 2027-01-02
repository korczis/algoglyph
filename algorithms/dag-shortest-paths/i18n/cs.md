---
schema: algoglyph.i18n/v1
id: dag-shortest-paths
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:5040ccc8cf2806c9"
  summary: "sha256:fcfa492f2767f39d"
  explanation: "sha256:bde27d0ab8d85f34"
  complexity: "sha256:2f838c97687d0598"
  exercise.lengths-without-sign: "sha256:457d575916fcac39"
  exercise.take-them-by-number: "sha256:d6365b7d5224021d"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.acyclic-weighted-graph-and-a-source: "sha256:3fde5f15d5c156a4"
  property.dag-order-points-every-edge-forward: "sha256:a69e33dd548df213"
  property.dag-distances-least-of-all-paths: "sha256:b577e640fa4d9fac"
  property.dag-parents-carry-the-distances: "sha256:0f80ef8692f42b7a"
  property.one-pass-replays: "sha256:8dbf70f2be36fd2e"
  formal.scope: "sha256:6c5871650d528401"
  param.edges: "sha256:f7ae79bea7387a61"
  param.source: "sha256:19c485b4c95fb1cb"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:2ba5a135bd15b7cb"
  steps: "sha256:d353a2dc11ce40b7"
  complexity-interpretation: "sha256:807d1a279f035922"
  experiment: "sha256:03540c243bfbd44e"
  teaching: "sha256:c40b62a1dab62d3f"
  accessibility: "sha256:78805ecc8f2ca45d"
  objective.order-then-relax-once: "sha256:a7b862380ff70eef"
  objective.why-one-pass: "sha256:2d1d7c84b6ea742b"
  objective.compare-with-bellman-ford: "sha256:2d8158245a2c55ed"
  misconception.negative-needs-slower: "sha256:9580f0156f44a567"
  misconception.sorted-by-weight: "sha256:287cfbdc1af2ef0b"
  misconception.source-comes-first: "sha256:63a17dbc2229e00b"
identical:
  - complexity
---

## title

Nejkratší cesty v acyklickém grafu

## summary

Nejkratší vzdálenosti z jednoho zdroje v orientovaném grafu bez cyklů, jehož hrany mohou mít zápornou váhu:
seřadí vrcholy topologicky a potom v tomto pořadí jednou uvolní hrany z každého dosaženého vrcholu.

## explanation

Každá hrana míří v tomto pořadí dopředu, takže když na vrchol dojde řada, nemůže už jeho vzdálenost nic
snížit a jeden průchod stačí. Pořadí je Kahnovo: nejdřív vzestupně vrcholy, do kterých žádná hrana nevede,
a potom každý vrchol ve chvíli, kdy byl odebrán jeho poslední předchůdce. Graf s orientovaným cyklem takové
pořadí nemá a je odmítnut. `dist` je null tam, kam se ze zdroje nedá dojít; `parent` je vrchol, ze kterého
vzdálenost pochází, −1 u zdroje a u nedosažených. Každý řádek `steps` je jeden dosažený vrchol, na který
došla řada: jeho konečná vzdálenost, hrany z něj a kolik z nich nabídlo kratší cestu.

## complexity

O(V + E)

## motivation

Kroky receptu, předměty studia, buňky tabulky: cokoli má předtím a potom, tvoří graf bez cyklů. Nejlevnější
cestu jím pak najde jediný průchod, i když některé kroky místo placení vynášejí. Zarovnání dvou řetězců
nebo rozdělení řádku textu na slova je tatáž úloha v přestrojení.

## steps

1. Spočítejte hrany, které vedou do každého vrcholu, a zapište si vrcholy, do kterých nevede žádná.
2. Berte zapsané vrcholy jeden po druhém. Škrtněte hrany, které z vrcholu vedou; když škrtnete poslední hranu do jiného vrcholu, připište ho na konec řady.
3. Zdroji dejte vzdálenost 0 a ostatní nechte bez ní.
4. Projděte řadu zleva doprava. Má-li vrchol vzdálenost, zjistěte u každé hrany z něj, zda se přes ni dá na její konec dojít levněji, a vzdálenost tam snižte.
5. Na konci řady jsou všechny vzdálenosti konečné.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

Hrana z u do v s váhou w sníží vzdálenost svého konce, když je cesta přes ni levnější.

## complexity-interpretation

Každý vrchol i každá hrana přijde na řadu jednou při hledání pořadí a nejvýš jednou při uvolňování, takže
dvojnásobný graf znamená dvojnásobnou práci. Dijkstrova metoda k tomu potřebuje prioritní frontu a
Bellmanův–Fordův algoritmus v nejhorším případě kolo za každý vrchol; úsporu platí to, že v grafu nejsou
cykly.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?lang=cs) a spusťte
níže uvedený požadavek. Vrchol 3 dostane nejdřív nabídku 9 a později 1, přes hranu, která vynáší. Potom
změňte zdroj na 2: vrcholy před ním zůstanou bez vzdálenosti. Přidejte hranu `[3,0,1]` a požadavek bude
odmítnut.

```json input
{"vertices":4,"source":0,"edges":[[0,1,2],[1,3,7],[1,2,6],[2,3,-7]]}
```

## teaching

Rozložte vrcholy do řady a nechte studenty ověřit, že žádná šipka nemíří doleva; pak se zeptejte, co by ještě
mohlo snížit vzdálenost, když na vrchol dojde řada. První rozbité cvičení počítá zisk jako náklad. Druhé
počítá správně a zkazí jen pořadí, a zmizí celý kus grafu.

## accessibility

Stopa je tabulka s jedním řádkem na dosažený vrchol: jeho konečná vzdálenost, hrany z něj a kolik z nich
nabídlo kratší cestu. Nedosažitelný vrchol má vzdálenost null, nikdy jen jinou barvu. Tabule uvádí dosažené
vrcholy i největší vzdálenost v textu; velikost nastavuje jezdec, který funguje z klávesnice.

## objective.order-then-relax-once

Nejdřív sestavit topologické pořadí a potom v něm uvolnit hrany z každého dosaženého vrcholu právě jednou.

## objective.why-one-pass

Vysvětlit, proč stačí jeden průchod: všichni předchůdci jsou hotoví dřív, než na vrchol dojde řada, takže
záporné váhy neškodí.

## objective.compare-with-bellman-ford

Porovnat počet uvolnění s koly Bellmanova–Fordova algoritmu na vrstveném acyklickém grafu v laboratoři
nejkratších cest.

## misconception.negative-needs-slower

Záporné váhy si na acyklickém grafu nevynucují pomalejší algoritmus; kde by se Dijkstrovo hladové uzavírání
mohlo zmýlit, dá topologické pořadí jediným průchodem tytéž vzdálenosti jako Bellmanův–Fordův algoritmus.

## misconception.sorted-by-weight

Jeden průchod stačí, protože jsou hrany seřazené podle váhy; váhy však v pořadí nehrají žádnou roli,
rozhodují jen směry hran.

## misconception.source-comes-first

Zdroj musí být v pořadí první; na vrcholy před ním se z něj však nedá dojít a průchod je přeskočí.

## exercise.lengths-without-sign

Vezměte u každé váhy absolutní hodnotu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum
označí. Která cesta k vrcholu 1 má teď přednost a kolik doopravdy stojí?

## exercise.take-them-by-number

Uvolňujte vrcholy podle jejich čísel místo v topologickém pořadí. Na který vrchol tu dojde příliš brzy a ke
kterému se proto nikdy nedojde?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.acyclic-weighted-graph-and-a-source

vertices je celé číslo od 1 do 300; edges je seznam nejvýš 3 000 celočíselných trojic [odkud, kam, váha]
s oběma konci od 0 do vertices − 1, s |váhou| ≤ 1 000 000 a bez orientovaného cyklu; a source je jeden
z vrcholů.

## property.dag-order-points-every-edge-forward

pořadí obsahuje každý vrchol jednou a každá hrana vede z dřívějšího vrcholu do pozdějšího

## property.dag-distances-least-of-all-paths

vrchol má vzdálenost právě tehdy, když se k němu ze zdroje dá dojít, a je to nejmenší cena ze všech cest

## property.dag-parents-carry-the-distances

vzdálenost každého dosaženého vrcholu je vzdálenost jeho rodiče a hrana mezi nimi; zdroj a nedosažené
vrcholy rodiče nemají

## property.one-pass-replays

dosažené vrcholy uvolní své hrany jednou v popsaném pořadí a počty i rodiče jsou ty, které průchod zanechá

## formal.scope

Lean dokazuje, že jeden průchod hranami v topologickém pořadí jejich začátků zanechá nejmenší cenu ze všech
sledů ze zdroje, ať mají váhy jakákoli znaménka, a formuluje pořadí a vzdálenosti každého referenčního
případu; nic nedokazuje, že každý graf bez cyklu takové pořadí má, ani že algorithm.rhai počítá právě tento
model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.source

vrchol, od kterého se vzdálenosti měří

## param.edges

orientované hrany [odkud, kam, váha], |váha| ≤ 1 000 000, bez cyklu
