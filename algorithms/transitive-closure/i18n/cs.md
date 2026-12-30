---
schema: algoglyph.i18n/v1
id: transitive-closure
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:0bdfd3b9315bea3d"
  summary: "sha256:70f33e9ca9e10d5d"
  explanation: "sha256:3dd02de718c56f68"
  complexity: "sha256:b3e064023e0db443"
  exercise.ask-the-wrong-way-round: "sha256:feb2450b0749f70f"
  exercise.skip-the-first-stop: "sha256:e976a40a80a19de4"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.edges-among-at-most-64: "sha256:d4c46384a7e23f6a"
  property.closure-lists-what-a-search-meets: "sha256:68d8d8c519fa5b5d"
  property.closure-holds-edges-and-is-transitive: "sha256:20c670fe09bc3dae"
  property.warshall-rounds-recounted: "sha256:f62ac5a55879c440"
  formal.scope: "sha256:d7f208f623827056"
  param.edges: "sha256:b8aa20789a910545"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:9964cb769ae6574f"
  steps: "sha256:f257e8cfd63bebb9"
  complexity-interpretation: "sha256:6de014f60b8683f7"
  experiment: "sha256:8ca9c9a91c164e6a"
  teaching: "sha256:1244f1c114f32d5b"
  accessibility: "sha256:29556985873e7a97"
  objective.fill-the-matrix: "sha256:48e8d285d42c504a"
  objective.vertex-as-stepping-stone: "sha256:6e04b44d8e8b7554"
  objective.component-rows-agree: "sha256:796a779773bfb20c"
  misconception.loops-in-any-order: "sha256:140270bcc750991d"
  misconception.round-counts-edges: "sha256:158d4fb72fbc6855"
  misconception.itself-only-on-a-cycle: "sha256:fd14285c820bc8b7"
identical:
  - complexity
---

## title

Tranzitivní uzávěr (Warshall)

## summary

Zjistí pro každou dvojici vrcholů orientovaného grafu, zda se z prvního dá dojít do druhého: zapíše hrany
do matice a potom v kole k dovolí každé cestě projít vrcholem k, takže kdo dojde do k, dojde i všude tam,
kam se dá dojít z k (Warshallův algoritmus).

## explanation

Každý vrchol dosáhne sám na sebe. Jedno kolo zapíše diagonálu a hrany a pro každý z n mezilehlých vrcholů
následuje jedno další, kol je tedy n + 1. `reaches[i]` uvádí vzestupně vrcholy, do kterých se dá dojít
z i, a `pairs` je všechny počítá. Každý řádek `by_round` je jedno kolo: jeho mezilehlý vrchol (−1 u kola,
které zapisuje hrany) a buňky, které vyplnilo. Vyplněná buňka se už znovu nevyplňuje, takže součet buněk
ze všech kol je `pairs`.

## complexity

O(V³)

## motivation

Smí člen této skupiny otevřít tamten soubor, dotkne se změna knihovny onoho programu, mohou peníze z jednoho
účtu skončit na jiném? Pokaždé jde o to, zda existuje řetěz jednotlivých kroků. Na jednu otázku odpoví
prohledávání; když se ptáte celý den, je lepší mít odpovědi spočítané předem pro všechny dvojice. Krátkou
trojitou smyčku, která to udělá, zveřejnil Stephen Warshall v roce 1962.

## steps

1. Nakreslete matici s řádkem a sloupcem pro každý vrchol. Vyplňte diagonálu, protože vrchol dosáhne sám na sebe, a jednu buňku za každou hranu.
2. Vezměte vrchol 0 jako zastávku, kterou teď smí každá cesta projít.
3. Podívejte se na každý řádek, který má ve sloupci této zastávky vyplněnou buňku: jeho vrchol na zastávku dosáhne, přidejte mu tedy vše z řádku zastávky.
4. Totéž udělejte s vrcholem 1, potom 2 a tak dál, s každou zastávkou jednou.
5. Po poslední zastávce jsou vyplněné buňky řádku právě vrcholy, do kterých se z jeho vrcholu dá dojít.

```math
r_{ij} \leftarrow r_{ij} \lor (r_{ik} \land r_{kj})
```

Se zastávkou k se z i dá dojít do j, pokud to šlo už dřív, nebo pokud se z i dá dojít do k a z k do j.

## complexity-interpretation

Každé z V kol projde matici o V × V buňkách, takže dvojnásobný počet vrcholů znamená osminásobnou práci, ať
je hran sebeméně. U řídkého grafu je levnější prohledávání z každého vrcholu. Pro matici mluví to, že se
řádek dá přičíst k jinému po celých strojových slovech.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/transitive-closure?lang=cs) a spusťte
níže uvedený požadavek. Cesta z 0 do 4 má zastávky 3, 2 a 1, tedy proti pořadí kol, a přesto každé kolo
spojí dva hotové kusy. Najděte kolo, ve kterém vrchol 0 získá nejvíc.

```json input
{"vertices":5,"edges":[[0,3],[3,2],[2,1],[1,4]]}
```

## teaching

Před prvním kolem se zeptejte, které dvojice spojí cesta s jedinou zastávkou ve vrcholu 0; tatáž otázka
opakovaná v každém kole je celý důkaz. První rozbité cvičení čte matici podle špatné osy a ukáže, co
vyplněná buňka znamená. Druhé jednu zastávku vynechá a ztratí právě ty cesty, které ji potřebují.

## accessibility

Stopa je tabulka s jedním řádkem na kolo: vrchol, kterým teď smí každá cesta projít, a počet vyplněných
buněk. Výsledkem je pro každý vrchol seznam čísel vrcholů, takže nikdo nemusí rozeznávat vyplněné buňky od
prázdných zrakem. Tabule uvádí zápisy do matice i dosažitelné dvojice v textu a její nabídka a jezdce
fungují z klávesnice.

## objective.fill-the-matrix

Vyplňovat po jednom mezilehlém vrcholu, kdo na koho dosáhne; vyplněná buňka (i, j) matice říká, že z i se
dá dojít do j.

## objective.vertex-as-stepping-stone

Sledovat, jak kolo k používá vrchol k jako můstek: každý řádek, který na k dosáhne, získá řádek vrcholu k.

## objective.component-rows-agree

Všimnout si, že vrcholy jedné silné komponenty skončí se stejnými řádky, protože každý dosáhne všude tam,
kam ostatní.

## misconception.loops-in-any-order

Tři smyčky mohou stát v libovolném pořadí; mezilehlý vrchol však musí být ve vnější, jinak může cesta přes
dvě zastávky uniknout.

## misconception.round-counts-edges

Kolo k najde cesty o k hranách; ve skutečnosti najde cesty se zastávkami mezi prvními k + 1 vrcholy, ať
mají hran kolik chtějí.

## misconception.itself-only-on-a-cycle

Vrchol dosáhne sám na sebe, jen když leží na cyklu; tady na sebe dosáhne každý vrchol, a to cestou, která
nepoužije žádnou hranu.

## exercise.ask-the-wrong-way-round

Ptejte se, zda k dosáhne na i, místo zda i dosáhne na k, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí. Která dvojice této cesty se ztratí a která nepravdivá přibude?

## exercise.skip-the-first-stop

Nechte kola začít vrcholem 1, takže se žádná cesta nesmí zastavit ve vrcholu 0. Která dvojice tuto zastávku
potřebuje?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.edges-among-at-most-64

vertices je celé číslo od 1 do 64 a edges je seznam nejvýš 2 000 celočíselných dvojic [odkud, kam] s oběma
konci od 0 do vertices − 1.

## property.closure-lists-what-a-search-meets

seznam každého vrcholu obsahuje vzestupně právě ty vrcholy, na které narazí prohledávání z něj

## property.closure-holds-edges-and-is-transitive

každý vrchol dosáhne sám na sebe, na konec každé své hrany a všude tam, kam vrchol, na který dosáhne

## property.warshall-rounds-recounted

každé kolo vyplní tolik buněk, kolik jich vyplní nad řádky bitů, a kola, vrcholy i dvojice jsou spočítané
správně

## formal.scope

Lean dokazuje, že po k kolech je buňka vyplněná právě tehdy, když její dvojici spojuje sled, jehož všechny
vnitřní vrcholy jsou menší než k, takže n kol dává dosažitelnost, a formuluje seznamy každého referenčního
případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.edges

orientované hrany [odkud, kam]
