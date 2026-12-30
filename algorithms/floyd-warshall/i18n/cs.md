---
schema: algoglyph.i18n/v1
id: floyd-warshall
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:2ad5d6258a6cfb8f"
  summary: "sha256:b4a19092b6f5f180"
  explanation: "sha256:73d547494b50e84b"
  complexity: "sha256:b3e064023e0db443"
  exercise.skip-the-last-vertex: "sha256:559ccf02c8b2ff04"
  exercise.no-way-to-itself: "sha256:06f37fecbcfe5531"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.weighted-graph-of-all-pairs: "sha256:6f4fb9c6e36641ec"
  property.distances-least-of-all-pairs: "sha256:652b0a9144c3d294"
  property.negative-cycle-on-the-diagonal: "sha256:d1dd992e807fec9b"
  property.intermediate-rounds-replay: "sha256:60f16872d8fed36b"
  formal.scope: "sha256:1458ac11daaaea0c"
  param.edges: "sha256:18983b46ad653f6d"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:e493a5ba9e75a7ee"
  steps: "sha256:6f675a5342a94769"
  complexity-interpretation: "sha256:19199336390c82a0"
  experiment: "sha256:c1478afd92e53bf8"
  teaching: "sha256:9022f3df0f802c7a"
  accessibility: "sha256:d42658efaf247d1d"
  objective.one-stop-at-a-time: "sha256:391d83cd1c33a1c9"
  objective.read-the-matrix: "sha256:ba9ce351e7542e68"
  objective.negative-on-the-diagonal: "sha256:d49c85479157fa83"
  misconception.negative-weights-break-it: "sha256:6a7ea0b861c13350"
  misconception.any-loop-order: "sha256:ce236596e541a8b0"
  misconception.one-pass-is-enough: "sha256:a5ce7eee243ca2f5"
identical:
  - complexity
---

## title

Floydův–Warshallův algoritmus

## summary

Nejkratší vzdálenost mezi každými dvěma vrcholy orientovaného grafu s váženými hranami, i zápornými:
hrany zapíše do matice a v kole k pak dovolí každé cestě procházet vrcholem k, přičemž d[i][k] + d[k][j]
ponechá všude, kde je menší než d[i][j].

## explanation

Jedno kolo zapíše hrany a po něm následuje jedno pro každý z n mezilehlých vrcholů, takže kol je n + 1.
`dist[i][j]` je vzdálenost z i do j, null tam, kde žádná cesta není; každý řádek `by_round` je jedno kolo,
jeho mezilehlý vrchol (−1 u kola, které zapisuje hrany) a počet hodnot, které zlepšilo. Záporné váhy
metodě nevadí, vadí jen záporný cyklus: projeví se zápornou hodnotou na diagonále a výpočet se zastaví
prvním kolem, které nějakou zanechá.

## complexity

O(V³)

## motivation

Autoatlas tiskne trojúhelník vzdáleností mezi všemi městy. Dá se vyplnit hledáním z každého města, ale
Robert Floyd v roce 1962 otiskl několikařádkový program, který to zvládne třemi vnořenými cykly, a navázal
na metodu Stephena Warshalla pro otázku, zda cesta vůbec existuje. Tytéž cykly najdou nejvyšší podjezd nebo
nejspolehlivější spojení, když „sečti“ a „menší“ dostanou jiný význam.

## steps

1. Na diagonálu zapište 0 a pro každou dvojici její nejlehčí hranu. Ostatní pole nechte prázdná.
2. Vezměte první vrchol jako mezizastávku.
3. U každé dvojice zjistěte, zda je cesta na zastávku a odtud dál kratší než zapsaná hodnota; pokud ano, zapište ji.
4. Totéž opakujte s každým dalším vrcholem jako zastávkou.
5. Po posledním smí každá cesta procházet každým vrcholem, takže hodnoty jsou nejmenší vzdálenosti.
6. Je-li na diagonále kdykoli záporná hodnota, skončete: okruh zpět na začátek se vyplácí, takže nejkratší cesta neexistuje.

```math
d_{ij} \leftarrow \min(d_{ij}, d_{ik} + d_{kj})
```

Se zastávkou k je cesta z i do j ta kratší ze zapsané hodnoty a cesty přes k.

## complexity-interpretation

Tři cykly přes vrcholy dávají V³ kroků bez ohledu na počet hran: 40 vrcholů znamená 64 000, dvojnásobek
osmkrát tolik. Na hustém grafu se to těžko překonává, protože krok je jedno sčítání a jedno porovnání. Na
řídkém je rychlejší hledat z každého vrcholu zvlášť.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?lang=cs) a spusťte níže
uvedený požadavek. Přímá hrana z 0 do 1 stojí 9, ale poslední kolo najde cestu přes vrchol 2 za 3. Teď
přidejte hranu `[1,0,-4]`: okruh 0, 2, 1 stojí −1 a odpověď ohlásí záporný cyklus.

```json input
{"vertices":3,"edges":[[0,2,4],[2,1,-1],[0,1,9]]}
```

## teaching

Pověste matici na zeď a nechte jednoho studenta hrát zastávku, která se každé dvojice ptá: „nešli byste
přese mě?“. První rozbité cvičení zapomene na poslední zastávku a chybuje jen tam, kde tento vrchol pomáhá,
takže nedbalým testem projde. Potom se zeptejte, proč musí být zastávka vnějším cyklem.

## accessibility

Stopa je tabulka s jedním řádkem na kolo: kolo, vrchol, kterým teď smí každá cesta procházet, a počet
zlepšených hodnot. Pole bez cesty je v odpovědi null a v matici na tabuli prázdné, nikdy jen jinak barevné.
Počet kol i záporný cyklus jsou údaje v textu a počet vrcholů je jezdec ovladatelný šipkami.

## objective.one-stop-at-a-time

Zlepšovat vzdálenosti všech dvojic přes jeden mezilehlý vrchol po druhém, kolo k dovolí každé cestě
procházet vrcholem k.

## objective.read-the-matrix

Číst matici d[i][j], obarvenou od krátkých po dlouhé a prázdnou tam, kde zatím žádná cesta není známa.

## objective.negative-on-the-diagonal

Poznat záporný cyklus podle záporné hodnoty na diagonále na konci výpočtu.

## misconception.negative-weights-break-it

Záporné váhy Floydovu–Warshallovu algoritmu nevadí; vadí jen záporný cyklus a ten se projeví zápornou
hodnotou na diagonále.

## misconception.any-loop-order

Tři cykly mohou stát v libovolném pořadí; mezilehlý vrchol však patří ven, protože kolo k spoléhá na to, že
cesty přes předchozí vrcholy jsou už hotové.

## misconception.one-pass-is-enough

Stačí jeden průchod maticí; ten je ale jen jedním mezilehlým vrcholem a teprve po všech n smí každá cesta
procházet každým vrcholem.

## exercise.skip-the-last-vertex

Skončete před posledním mezilehlým vrcholem, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Která vzdálenost stále přehlíží cestu přes vrchol 2?

## exercise.no-way-to-itself

Nechte diagonálu na začátku prázdnou. Co teď matice říká o cestě z vrcholu do něj samotného?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.weighted-graph-of-all-pairs

vertices je celé číslo od 1 do 40 a edges seznam nejvýš 1 600 celočíselných trojic [odkud, kam, váha]
s oběma konci od 0 do vertices − 1 a s |váhou| ≤ 1 000 000.

## property.distances-least-of-all-pairs

bez záporného cyklu je každá hodnota nejmenší cenou ze všech sledů a prázdná je právě tam, kde žádný není

## property.negative-cycle-on-the-diagonal

záporný cyklus se hlásí právě tehdy, když ho graf má, a na diagonále je pak záporná hodnota

## property.intermediate-rounds-replay

kola zapíšou hrany a pak projdou po jednom vrcholu a matice i počty jsou ty, které zanechají

## formal.scope

Lean dokazuje pro graf bez záporného cyklu, že po k kolech nepřevýší hodnota cenu žádného sledu s vnitřními
vrcholy menšími než k a že všech n kol dá nejmenší ceny, a v každém grafu, že záporná hodnota na diagonále
je záporný cyklus, a formuluje matici každého referenčního případu; nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.edges

orientované hrany [odkud, kam, váha], |váha| ≤ 1 000 000
