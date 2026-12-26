---
schema: algoglyph.i18n/v1
id: breadth-first-search
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:d27cbe1e97d1fc01"
  summary: "sha256:bbd79081e39cb44d"
  explanation: "sha256:acecf11567b825e0"
  complexity: "sha256:2f838c97687d0598"
  exercise.another-shortest-path: "sha256:0fad3f327f5c44df"
  exercise.take-the-newest: "sha256:6329b5be09ad4850"
  exercise.walk-through-walls: "sha256:796d09df1b1e6de9"
  exercise.check-lies: "sha256:7baf609263faaaaf"
  precondition.grid-with-open-ends: "sha256:911ed9778a8a7116"
  property.path-through-open-cells: "sha256:677dd1d9dd6f63fa"
  property.fewest-moves: "sha256:e57ceaf076702c2a"
  property.search-ring-by-ring: "sha256:35ebf98d0d00331d"
  property.queue-trace-replays: "sha256:9b1d94b3c0e9f632"
  formal.scope: "sha256:9f3cd0e2e41fd5f2"
  motivation: "sha256:b46f5b812bbf92bf"
  steps: "sha256:895619fc81dbaeb1"
  complexity-interpretation: "sha256:0fb9c26100d3cece"
  experiment: "sha256:f4446612cc410aa8"
  teaching: "sha256:1451c1025f1c0e5c"
  accessibility: "sha256:938e4abb19beea63"
  objective.queue-by-distance: "sha256:bc848b97849af8fc"
  objective.read-the-tree: "sha256:bd5f0507288569b7"
  objective.diamond-on-the-grid: "sha256:59fc7ffc9a471202"
  objective.compare-small-world: "sha256:d801ed2f88637385"
  misconception.weights-play-no-part: "sha256:ddfe3819a743b44a"
  misconception.whole-grid-needed: "sha256:426d0442ba1f4385"
---

## title

Prohledávání do šířky na mřížce

## summary

Nejmenší počet tahů ze startu do cíle na mřížce volných buněk a zdí, kde má buňka čtyři sousedy:
prochází buňky po prstencích stejné vzdálenosti z fronty a u každé si pamatuje, odkud se k ní poprvé
došlo.

## explanation

Když každý tah stojí jedna, je vzdálenost cíle ve chvíli, kdy poprvé opustí frontu, nejlevnější
možná cena, totéž číslo, které na stejné mřížce hlásí Dijkstra i A*. `distances` má vzdálenost každé
buňky od startu, -1 tam, kam se nedošlo; `processed` počítá buňky vzaté z fronty. Požadavek má tvar,
který čte `algoglyph.pathfinding.compare`, takže jedna mřížka poslouží oběma. Každý řádek `events`
je jeden krok: buňka, ke které se došlo a která šla do fronty (`reach`), nebo buňka vzatá z fronty
(`take`), se vzdáleností a s počtem buněk, které po kroku čekají.

## complexity

O(V + E), tedy lineárně v počtu buněk a tahů mezi nimi

## exercise.another-shortest-path

Zkoušej sousedy nejdřív dolů a pak doprava. Cesta je stejně krátká a každá vzdálenost je správně,
ale je to jiná cesta a na buňky se naráží v jiném pořadí; přečti, které vlastnosti to říkají.

## exercise.take-the-newest

Ber buňku, ke které se došlo naposled, místo té první, tedy zásobník místo fronty. Cesta pořád vede
volnými buňkami, ale nejkratší už není.

## exercise.walk-through-walls

Nedívej se, jestli je buňka zeď. Cesta vyjde kratší než kterákoli skutečná, protože vede zdí.

## exercise.check-lies

Znovu cesta skrz zdi, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku
projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.grid-with-open-ends

grid.width a grid.height jsou celá čísla od 1 do 64, grid.walls je seznam nejvýše 4096 buněk [x, y]
mřížky a start i goal jsou buňky mřížky, které nejsou zdí; zeď může být uvedená dvakrát a start může
být zároveň cíl.

## property.path-through-open-cells

nalezená cesta vede ze startu do cíle po jednom tahu volnými buňkami a její délka je cena; když
cesta není, žádná se nevrátí a cena je −1

## property.fewest-moves

cena je nejmenší možný počet tahů a každá uvedená vzdálenost je nejmenší počet tahů k dané buňce

## property.search-ring-by-ring

z nejkratších cest ta, kterou najde dokumentované hledání, s buňkami, ke kterým došlo a které vzalo:
sousedé v pořadí doprava, dolů, doleva, nahoru, konec v cíli

## property.queue-trace-replays

události jsou dokumentované hledání krok po kroku: každá buňka, ke které se došlo a která se vzala,
její vzdálenost a kolik buněk čeká

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
když má každá buňka číslo, které jedním tahem vzroste nejvýše o jedna, skončí procházka o k tazích z
buňky s číslem 0 na buňce s číslem nejvýše k, a proto vzdálenosti, které balíček vrací, ukazují, že
jeho cesta je nejkratší, a že žádná cesta není kratší než manhattanská vzdálenost. Nemá zdi ani
frontu. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým
orákulem, referenčními případy a pokaženými variantami.

## motivation

Robot v tovární hale, postava ve hře i vlna vody v bludišti chtějí totéž: co nejmíň kroků odsud tam.
Když každý krok stojí stejně, není potřeba žádná chytrost. Podívej se na všechno, co je jeden krok
daleko, pak na všechno, co je dva kroky daleko, a jakmile poprvé uvidíš cíl, znáš jeho vzdálenost.

## steps

1. Dej startu vzdálenost 0 a zařaď ho do fronty.
2. Vezmi z fronty první buňku. Je-li to cíl, skonči.
3. Podívej se doprava, dolů, doleva a nahoru. Volná buňka bez vzdálenosti dostane o jednu víc než
   tato, zapamatuje si, odkud se k ní došlo, a jde na konec fronty.
4. Opakuj od kroku 2, dokud se nevezme cíl nebo se fronta nevyprázdní.
5. Pokud se cíl vzal, jdi od něj zpět po zapamatovaných buňkách: to je cesta.

## complexity-interpretation

Každá volná buňka přijde do fronty jednou a má čtyři strany, kam se podívat, takže práce roste s
počtem buněk, a ne s počtem cest, který je nesrovnatelně větší. `processed` počítá buňky vzaté před
cílem. I u blízkého cíle to může být skoro celá mřížka, protože se hledání šíří na všechny strany
stejně; právě tohle plýtvání ušetří A*, když se zeptá, kterým směrem cíl leží.

## experiment

1. Spusť referenční mřížku a krokuj: vzdálenosti rostou jako kosočtverec, dokud je neohne zeď.
2. Zavři mezeru `[10, 2]`. Stav je `no_path` a `processed` spočítá všechny buňky na straně startu.
3. Přesuň cíl vedle startu a porovnej `processed` s cenou.
4. Otevři druhou mezeru v `[10, 6]` a sleduj, jak se cesta narovná.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Ptej se, jak si může být někdo jistý, že kratší cesta neexistuje, když je nezkusil všechny.
Odpovídají na to vzdálenosti. Rozlož je po mřížce: žádný krok nezvýší číslo o víc než jedna a start
má 0, takže cesta, která končí na buňce s číslem 24, udělala aspoň 24 kroků. Přesně tuto větu Lean
pro balíček dokazuje a přesně tohle na odpovědi zkouší jeho vlastní `check()`. Najít vzdálenosti
znamená hledat; ověřit je znamená podívat se jednou na každou buňku.

## accessibility

Obrázek říká svůj stav textem: ke kolika buňkám se došlo, kolik se jich vzalo a kolik čeká ve
frontě. Každá buňka má svou polohu, stav i vzdálenost popsané slovy, nejen barvou, a každá událost
má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá
šipkami.

## objective.queue-by-distance

Sleduj, jak vrcholy opouštějí frontu v pořadí své vzdálenosti od zdroje v krocích, jedna úroveň za
kolo.

## objective.read-the-tree

Přečti strom prohledávání do šířky, ve kterém každá hrana spojuje vrchol s jiným o krok blíž ke
zdroji.

## objective.diamond-on-the-grid

Všimni si, že navštívená oblast roste na mřížce jako kosočtverec, protože vzdálenost v krocích je
tam manhattanská.

## objective.compare-small-world

Porovnej počet úrovní u vstupu malého světa, kde několik přepojených hran funguje jako zkratky, s
jeho velikostí.

## misconception.weights-play-no-part

Prohledávání do šířky nenajde nejlevnější cestu, když mají hrany váhy; váhy nehrají žádnou roli,
počítají se kroky.

## misconception.whole-grid-needed

Hledání musí projít celou mřížku, než je vzdálenost cíle jistá; jistá je ve chvíli, kdy cíl opustí
frontu, protože žádná později vzatá buňka není blíž.
