---
# Derived by `node scripts/i18n.mjs --write` from algorithms/transitive-closure (i18n/*.md, algorithm.rhai, contract.json), algorithms/transitive-closure/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: transitive-closure
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Tranzitivní uzávěr (Warshall)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/transitive-closure?file=algorithms%2Ftransitive-closure%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zjistí pro každou dvojici vrcholů orientovaného grafu, zda se z prvního dá dojít do druhého: zapíše hrany
do matice a potom v kole k dovolí každé cestě projít vrcholem k, takže kdo dojde do k, dojde i všude tam,
kam se dá dojít z k (Warshallův algoritmus).

## Proč na tom záleží

Smí člen této skupiny otevřít tamten soubor, dotkne se změna knihovny onoho programu, mohou peníze z jednoho
účtu skončit na jiném? Pokaždé jde o to, zda existuje řetěz jednotlivých kroků. Na jednu otázku odpoví
prohledávání; když se ptáte celý den, je lepší mít odpovědi spočítané předem pro všechny dvojice. Krátkou
trojitou smyčku, která to udělá, zveřejnil Stephen Warshall v roce 1962.

## Jak to funguje

Každý vrchol dosáhne sám na sebe. Jedno kolo zapíše diagonálu a hrany a pro každý z n mezilehlých vrcholů
následuje jedno další, kol je tedy n + 1. `reaches[i]` uvádí vzestupně vrcholy, do kterých se dá dojít
z i, a `pairs` je všechny počítá. Každý řádek `by_round` je jedno kolo: jeho mezilehlý vrchol (−1 u kola,
které zapisuje hrany) a buňky, které vyplnilo. Vyplněná buňka se už znovu nevyplňuje, takže součet buněk
ze všech kol je `pairs`.

### Krok za krokem

1. Nakreslete matici s řádkem a sloupcem pro každý vrchol. Vyplňte diagonálu, protože vrchol dosáhne sám na sebe, a jednu buňku za každou hranu.
2. Vezměte vrchol 0 jako zastávku, kterou teď smí každá cesta projít.
3. Podívejte se na každý řádek, který má ve sloupci této zastávky vyplněnou buňku: jeho vrchol na zastávku dosáhne, přidejte mu tedy vše z řádku zastávky.
4. Totéž udělejte s vrcholem 1, potom 2 a tak dál, s každou zastávkou jednou.
5. Po poslední zastávce jsou vyplněné buňky řádku právě vrcholy, do kterých se z jeho vrcholu dá dojít.

```math
r_{ij} \leftarrow r_{ij} \lor (r_{ik} \land r_{kj})
```

Se zastávkou k se z i dá dojít do j, pokud to šlo už dřív, nebo pokud se z i dá dojít do k a z k do j.

## Předpoklady

- vertices je celé číslo od 1 do 64 a edges je seznam nejvýš 2 000 celočíselných dvojic [odkud, kam] s oběma konci od 0 do vertices − 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0, 3], [3, 5], [5, 1], [1, 3], [2, 0], [4, 4]]` | nejvýše 2000 položek | orientované hrany [odkud, kam] |
| `vertices` | celé číslo | `6` | od 1, do 64 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `by_round` | seznam záznamů (filled, round, via) |
| `pairs` | celé číslo |
| `reaches` | [array] |
| `rounds` | celé číslo |
| `vertices` | celé číslo |

## Složitost

**O(V³)**

Každé z V kol projde matici o V × V buňkách, takže dvojnásobný počet vrcholů znamená osminásobnou práci, ať
je hran sebeméně. U řídkého grafu je levnější prohledávání z každého vrcholu. Pro matici mluví to, že se
řádek dá přičíst k jinému po celých strojových slovech.

## Cíle učení

- Vyplňovat po jednom mezilehlém vrcholu, kdo na koho dosáhne; vyplněná buňka (i, j) matice říká, že z i se dá dojít do j.
- Sledovat, jak kolo k používá vrchol k jako můstek: každý řádek, který na k dosáhne, získá řádek vrcholu k.
- Všimnout si, že vrcholy jedné silné komponenty skončí se stejnými řádky, protože každý dosáhne všude tam, kam ostatní.

## Časté omyly

- Tři smyčky mohou stát v libovolném pořadí; mezilehlý vrchol však musí být ve vnější, jinak může cesta přes dvě zastávky uniknout.
- Kolo k najde cesty o k hranách; ve skutečnosti najde cesty se zastávkami mezi prvními k + 1 vrcholy, ať mají hran kolik chtějí.
- Vrchol dosáhne sám na sebe, jen když leží na cyklu; tady na sebe dosáhne každý vrchol, a to cestou, která nepoužije žádnou hranu.

## Cvičení

- **ask-the-wrong-way-round** · Ptejte se, zda k dosáhne na i, místo zda i dosáhne na k, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která dvojice této cesty se ztratí a která nepravdivá přibude?
- **skip-the-first-stop** · Nechte kola začít vrcholem 1, takže se žádná cesta nesmí zastavit ve vrcholu 0. Která dvojice tuto zastávku potřebuje?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/transitive-closure?lang=cs) a spusťte
níže uvedený požadavek. Cesta z 0 do 4 má zastávky 3, 2 a 1, tedy proti pořadí kol, a přesto každé kolo
spojí dva hotové kusy. Najděte kolo, ve kterém vrchol 0 získá nejvíc.

```json input
{"vertices":5,"edges":[[0,3],[3,2],[2,1],[1,4]]}
```

## Co kontroluje nezávislé orákulum

- `closure-lists-what-a-search-meets`: seznam každého vrcholu obsahuje vzestupně právě ty vrcholy, na které narazí prohledávání z něj
- `closure-holds-edges-and-is-transitive`: každý vrchol dosáhne sám na sebe, na konec každé své hrany a všude tam, kam vrchol, na který dosáhne
- `warshall-rounds-recounted`: každé kolo vyplní tolik buněk, kolik jich vyplní nad řádky bitů, a kola, vrcholy i dvojice jsou spočítané správně

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že po k kolech je buňka vyplněná právě tehdy, když její dvojici spojuje sled, jehož všechny
vnitřní vrcholy jsou menší než k, takže n kol dává dosažitelnost, a formuluje seznamy každého referenčního
případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Před prvním kolem se zeptejte, které dvojice spojí cesta s jedinou zastávkou ve vrcholu 0; tatáž otázka
opakovaná v každém kole je celý důkaz. První rozbité cvičení čte matici podle špatné osy a ukáže, co
vyplněná buňka znamená. Druhé jednu zastávku vynechá a ztratí právě ty cesty, které ji potřebují.

## Přístupnost

Stopa je tabulka s jedním řádkem na kolo: vrchol, kterým teď smí každá cesta projít, a počet vyplněných
buněk. Výsledkem je pro každý vrchol seznam čísel vrcholů, takže nikdo nemusí rozeznávat vyplněné buňky od
prázdných zrakem. Tabule uvádí zápisy do matice i dosažitelné dvojice v textu a její nabídka a jezdce
fungují z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,3],[3,5],[5,1],[1,3],[2,0],[4,4]],"vertices":6}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.transitive-closure) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/transitive-closure) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/transitive-closure?file=algorithms%2Ftransitive-closure%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,3],[3,5],[5,1],[1,3],[2,0],[4,4]],"vertices":6}' \| just capabilities invoke algoglyph.transitive-closure -` |
| HTTP | `POST /capabilities/algoglyph.transitive-closure/invoke` (`just capabilities http`) |
| MCP | `algoglyph_transitive-closure` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:24d230fc12278ef48036eae79940c6c957bfc7abe1e39d53de86db12f2629d4d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/transitive-closure/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:1379c55c3f7efbbda911496d3075cc0cab9de1e0c0fe842472974c0e946382a4` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
