---
schema: algoglyph.i18n/v1
id: fibonacci-sphere
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:dce48a1dfd3133e1"
  summary: "sha256:6861418a422f5d5b"
  explanation: "sha256:bb6552161b902170"
  complexity: "sha256:f8bd70cebd73ea3e"
  exercise.rational-turn: "sha256:baad04224352eeb8"
  exercise.pole-to-pole: "sha256:8680c64c4fef5e41"
  exercise.one-way-edges: "sha256:917f4d04a1a5eaaf"
  exercise.check-lies: "sha256:cc1b1f2c2e2e0c8c"
  precondition.graph-for-the-sphere: "sha256:d8334e7b54066cf5"
  property.placed-breadth-first: "sha256:ee67e0ab8ae06c72"
  property.points-on-the-lattice: "sha256:8bbae31105ec321c"
  property.evenly-spread: "sha256:908d43225691a853"
  property.chords-are-the-means: "sha256:3529758f6441b3b7"
  property.counts-are-the-lists: "sha256:0e4fcdbaa64c2ff2"
  formal.scope: "sha256:a4a7ecf1a4aab3f4"
  param.vertices: "sha256:cb6713053f809a72"
  param.start: "sha256:ac2b47a7990975a3"
  param.edges: "sha256:7657af930b426c4c"
  motivation: "sha256:9d32ef3fbfc5d923"
  steps: "sha256:80dd9a83efa64388"
  complexity-interpretation: "sha256:37e904af95cdc380"
  experiment: "sha256:4d3d1d343014eb1e"
  teaching: "sha256:63368520b2e23e33"
  accessibility: "sha256:19660990cb6227d6"
  objective.spread-by-one-angle: "sha256:9e5c9c288bda1d1f"
  objective.order-of-the-search: "sha256:04c5e6d9c46f5288"
  objective.the-right-baseline: "sha256:78c3e309fb989d35"
  misconception.four-thirds-at-every-size: "sha256:53cf9ea9b2c25731"
---

## title

Rozvržení na Fibonacciho sféře

## summary

Místo na sféře pro každý vrchol grafu: body rozložené rovnoměrně pomocí zlatého úhlu, které si vrcholy berou v pořadí prohledávání do šířky, a míra toho, co toto pořadí přináší.

## explanation

Bod i z n leží ve výšce y = 1 − (2i + 1)/n a je kolem osy otočený o i zlatých úhlů π(3 − √5). Výšky jsou
středy n stejně vysokých pásů a stejně vysoké pásy mají stejný obsah (Archimédés); otáčení se nikdy
nevrátí na poledník, který už použilo. `placed` vypisuje vrcholy v pořadí bodů, každý s vrcholem, od
kterého byl potkán (`from`, −1 tam, kde prohledávání začíná); když prohledávání skončí, další začne od
nejmenšího zbylého vrcholu. Hrana zadaná dvakrát se počítá dvakrát.

`mean_edge_chord` je průměrná přímá vzdálenost konců hran; smyčka spojuje vrchol se sebou samým v
každém pořadí, a proto se vynechává. `mean_pair_chord` je průměr přes všechny
dvojice bodů: tolik by hrany měřily v průměru, kdyby si vrcholy braly body v náhodném pořadí. Rozvržení,
které drží sousedy pohromadě, zůstává pod ním. Úhel se redukuje v celých číslech a jeho kosinus a sinus
se sčítají z řad, jen pomocí + − · / a druhé odmocniny, takže každý počítač dostane tytéž bity;
souřadnice se od skutečné liší nejvýš o 5e-16 pro každou zde povolenou velikost.

## complexity

O(V + E) na umístění vrcholů; srovnání s náhodným přiřazením přidá O(V²), jednu tětivu pro každou dvojici bodů

## exercise.rational-turn

Otáčej přesně o tři osminy otáčky místo zlatého úhlu, který je jen o necelé tři stupně větší. Spusť to a zjisti, proč se body seřadí na osmi polednících.

## exercise.pole-to-pole

Dej první bod na severní pól a poslední na jižní, se stejnými kroky mezi nimi. Spusť to a zjisti, které vrchlíky teď obsahují příliš mnoho bodů.

## exercise.one-way-edges

Procházej každou hranu jen od prvního vrcholu k druhému. Spusť to a najdi vrcholy, které teď začínají vlastní prohledávání.

## exercise.check-lies

Znovu tři osminy otáčky, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## precondition.graph-for-the-sphere

vertices je celé číslo od 2 do 400, start je jeden z vrcholů 0 až n − 1 a edges je seznam 1 až 4000 dvojic vrcholů [from, to]; hrana smí být zadaná dvakrát, některé, ale ne všechny, smějí být smyčky a graf smí být z více kusů.

## property.placed-breadth-first

placed vypisuje každý vrchol jednou, v pořadí prohledávání do šířky od start, každý s vrcholem, od kterého byl potkán; prohledávání skončí dřív, než další začne v nejmenším zbylém vrcholu

## property.points-on-the-lattice

bod na místě i z n má výšku 1 − (2i + 1)/n a je otočený o i zlatých úhlů; každá souřadnice je nejvýš 5e-16 od mřížky spočítané ve 160bitových celých číslech

## property.evenly-spread

měřeno na vrácených bodech: nad každou rovnoběžkou leží tolik bodů, jaký podíl obsahu má její vrchlík, s odchylkou nejvýš půl bodu, a nejbližší soused každého bodu je vzdálený 2,6/√n až 3,6/√n

## property.chords-are-the-means

mean_edge_chord je průměrná vzdálenost konců hran bez smyček a mean_pair_chord průměr přes všechny dvojice bodů, obojí s přesností na zaokrouhlení, které může způsobit jeho vlastní počet sčítání, nejvýš 1e-12

## property.counts-are-the-lists

edges_examined je dvojnásobek počtu hran, za smyčku jen jednou, a searches je počet kusů grafu

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu v celých číslech. Každý bod leží ve střední výšce svého pásu a vrchlík obsahuje svůj podíl bodů s odchylkou nejvýš půl bodu; žádný celý počet otáček není blíž než 1/(3k) ke k zlatým otočením, takže žádné dva body neleží na témž poledníku; konstanty skriptu udávají zlatý úhel s chybou pod 2^−97 otáčky a odebrání čtvrtotáček v celých číslech je přesné; prohledávání s frontou dá přesně to pořadí do šířky, které popisuje pravidlo bez fronty, i s každou shodou, každým novým začátkem a vrcholem, od kterého byl kdo potkán, každý vrchol umístí jednou a každou hranu prozkoumá dvakrát, smyčku jednou. Není dokázáno, že tento model počítá algorithm.rhai nebo soudce, ani Archimédova věta, řady a zaokrouhlení kosinu a sinu, vzdálenosti či průměr přes všechna pořadí; chyba a rozložení jsou změřené pro každou velikost od 2 do 400.

## param.vertices

kolik je bodů; vrcholy jsou 0 až n − 1

## param.start

vrchol, který dostane první bod, nejvýš ze všech

## param.edges

neorientované hrany [from, to], alespoň jedna z nich mezi dvěma různými vrcholy

## motivation

Graf kreslený v prostoru potřebuje nejdřív místo pro každý vrchol. Náhodné body nechávají díry a shluky
a síť rovnoběžek a poledníků se tísní u pólů. Jediné pravidlo dá n rovnoměrně rozložených míst pro každé
n: klesej o stejné kroky a pokaždé se otoč o zlatý úhel. Zbývá zvolit, který vrchol dostane které místo,
a tuhle volbu lze změřit.

## steps

1. Rozřízni sféru na n stejně vysokých pásů. Podle Archimédovy věty mají stejný obsah. Bod i leží uprostřed pásu i, ve výšce 1 − (2i + 1)/n.
2. Otoč bod i o i zlatých úhlů, každý má (3 − √5)/2 otáčky, asi 137,5 stupně. Nejdřív v celých číslech odeber celé čtvrtotáčky; kosinus a sinus malého zbylého úhlu sečti z řad.
3. Prohledej graf do šířky od startu: vrchol dostane další bod, když je potkán, a na jeho vlastní hrany se hledí, až na něj přijde řada.
4. Když se prohledávání nemá koho ptát, začni znovu od nejmenšího vrcholu bez bodu, dokud nějaký zbývá.
5. Spočítej průměrnou vzdálenost konců hran a průměrnou vzdálenost přes všechny dvojice bodů. Druhé číslo je to, co by v průměru dalo náhodné pořadí.

## complexity-interpretation

Umístění stojí jeden krok na vrchol a dva na hranu (na smyčku jeden), roste tedy s velikostí grafu. Průměr přes všechny
dvojice potřebuje n(n − 1)/2 vzdáleností, pro 400 bodů 79 800. Prohledávání a hrany stojí dohromady nejvýš 12 400 kroků, takže u této velikosti jsou dvojice
většinou práce; u malého grafu s mnoha hranami nejsou. Závisí jen na n,
takže program, který rozvrhuje mnoho stejně velkých grafů, ho potřebuje jednou.

## experiment

1. Spusť referenční zadání. Je průměr přes hrany pod průměrem přes všechny dvojice? O kolik?
2. Spusť `path-from-its-end`, kde vrchol i dostane bod i. Průměr přes hrany je nad průměrem přes všechny dvojice. Proč jsou dva body, které jdou po sobě, tak daleko od sebe?
3. Spusť `start-in-the-middle`, tutéž cestu od prostředního vrcholu. Co prohledávání udělá s pořadím a proč jsou teď hrany kratší?
4. Spusť `every-pair-an-edge`. Než se podíváš, předpověz oba průměry a řekni, proč je žádné pořadí nezmění.
5. Spusť variantu `rational-turn`. Tři osminy otáčky jsou 135 stupňů, necelé tři stupně od zlatého úhlu. Spočítej poledníky, na kterých leží body.
6. Spusť variantu `pole-to-pole` a přečti si, který vrchlík soudce jmenuje. Porovnej počet bodů v něm s jeho podílem obsahu.

## teaching

Dej třídě pomeranč a dvanáct špendlíků a chtěj co nejrovnoměrnější místa. Potom pro každý špendlík otoč
pomeranč o stejný úhel a klesej o stejné kroky. Se čtvrtinou otáčky padnou špendlíky do čtyř řad, s
třetinou do tří. Zeptej se, který úhel řady nikdy neudělá. Každý zlomek otáčky selže po tolika
špendlících, kolik má ve jmenovateli, úhel tedy nesmí být zlomek a zlatý zůstává od všech zlomků nejdál.

## accessibility

Výsledek vypisuje vrcholy v pořadí jejich bodů, každý se třemi souřadnicemi, takže se dá číst bez
obrázku. Každý krok má popisek, který jmenuje vrchol, vrchol, od kterého byl potkán, jeho místo a výšku.
Nejnovější vrchol je nejen barevný, ale i větší, a body vzadu jsou slabší; jak daleko vzadu bod leží, popisek neříká, plyne to ale z jeho souřadnic v seznamu.
Posuvník kroků se ovládá šipkami.

## objective.spread-by-one-angle

Rozložit body na sféře rovnoměrně pomocí zlatého úhlu, jako stabilní domov pro 3D graf.

## objective.order-of-the-search

Rozdat body vrcholům v pořadí prohledávání do šířky od startu a říct, proč pak sousedé většinou sedí na blízkých závitech spirály.

## objective.the-right-baseline

Porovnat průměrnou vzdálenost podél hran s průměrem přes všechny dvojice n bodů, což je to, co by v průměru dalo náhodné pořadí.

## misconception.four-thirds-at-every-size

Že 4/3, střední vzdálenost dvou náhodných bodů sféry, je správné srovnání pro každou velikost; pro n bodů je jím průměr přes jejich dvojice, který je u hrstky bodů výrazně nad 4/3 a blíží se k ní, teprve když n roste.
