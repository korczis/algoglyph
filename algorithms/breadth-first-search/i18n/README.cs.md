---
# Derived by `node scripts/i18n.mjs --write` from algorithms/breadth-first-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/breadth-first-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: breadth-first-search
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Prohledávání do šířky na mřížce

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/breadth-first-search?file=algorithms%2Fbreadth-first-search%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejmenší počet tahů ze startu do cíle na mřížce volných buněk a zdí, kde má buňka čtyři sousedy:
prochází buňky po prstencích stejné vzdálenosti z fronty a u každé si pamatuje, odkud se k ní poprvé
došlo.

## Proč na tom záleží

Robot v tovární hale, postava ve hře i vlna vody v bludišti chtějí totéž: co nejmíň kroků odsud tam.
Když každý krok stojí stejně, není potřeba žádná chytrost. Podívej se na všechno, co je jeden krok
daleko, pak na všechno, co je dva kroky daleko, a jakmile poprvé uvidíš cíl, znáš jeho vzdálenost.

## Jak to funguje

Když každý tah stojí jedna, je vzdálenost cíle ve chvíli, kdy poprvé opustí frontu, nejlevnější
možná cena, totéž číslo, které na stejné mřížce hlásí Dijkstra i A*. `distances` má vzdálenost každé
buňky od startu, -1 tam, kam se nedošlo; `processed` počítá buňky vzaté z fronty. Požadavek má tvar,
který čte `algoglyph.pathfinding.compare`, takže jedna mřížka poslouží oběma. Každý řádek `events`
je jeden krok: buňka, ke které se došlo a která šla do fronty (`reach`), nebo buňka vzatá z fronty
(`take`), se vzdáleností a s počtem buněk, které po kroku čekají.

### Krok za krokem

1. Dej startu vzdálenost 0 a zařaď ho do fronty.
2. Vezmi z fronty první buňku. Je-li to cíl, skonči.
3. Podívej se doprava, dolů, doleva a nahoru. Volná buňka bez vzdálenosti dostane o jednu víc než
   tato, zapamatuje si, odkud se k ní došlo, a jde na konec fronty.
4. Opakuj od kroku 2, dokud se nevezme cíl nebo se fronta nevyprázdní.
5. Pokud se cíl vzal, jdi od něj zpět po zapamatovaných buňkách: to je cesta.

## Předpoklady

- grid.width a grid.height jsou celá čísla od 1 do 64, grid.walls je seznam nejvýše 4096 buněk [x, y] mřížky a start i goal jsou buňky mřížky, které nejsou zdí; zeď může být uvedená dvakrát a start může být zároveň cíl.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `goal` | seznam celých čísel | `[18, 6]` | nejvýše 65536 položek |  |
| `grid.height` |  | `13` | od 1, do 64 |  |
| `grid.walls` |  | `[[10,0], [10,1], [10,3], [10,4], … 12 položek]` | nejvýše 4096 položek |  |
| `grid.width` |  | `21` | od 1, do 64 |  |
| `start` | seznam celých čísel | `[2, 6]` | nejvýše 65536 položek |  |

## Výstup

| Pole | Typ |
|---|---|
| `cost` | celé číslo |
| `distances` | [array] |
| `events` | seznam záznamů (distance, event, queue, x, y) |
| `path` | [array] |
| `processed` | celé číslo |
| `status` | text |

## Složitost

**O(V + E), tedy lineárně v počtu buněk a tahů mezi nimi**

Každá volná buňka přijde do fronty jednou a má čtyři strany, kam se podívat, takže práce roste s
počtem buněk, a ne s počtem cest, který je nesrovnatelně větší. `processed` počítá buňky vzaté před
cílem. I u blízkého cíle to může být skoro celá mřížka, protože se hledání šíří na všechny strany
stejně; právě tohle plýtvání ušetří A*, když se zeptá, kterým směrem cíl leží.

## Cíle učení

- Sleduj, jak vrcholy opouštějí frontu v pořadí své vzdálenosti od zdroje v krocích, jedna úroveň za kolo.
- Přečti strom prohledávání do šířky, ve kterém každá hrana spojuje vrchol s jiným o krok blíž ke zdroji.
- Všimni si, že navštívená oblast roste na mřížce jako kosočtverec, protože vzdálenost v krocích je tam manhattanská.
- Porovnej počet úrovní u vstupu malého světa, kde několik přepojených hran funguje jako zkratky, s jeho velikostí.

## Časté omyly

- Prohledávání do šířky nenajde nejlevnější cestu, když mají hrany váhy; váhy nehrají žádnou roli, počítají se kroky.
- Hledání musí projít celou mřížku, než je vzdálenost cíle jistá; jistá je ve chvíli, kdy cíl opustí frontu, protože žádná později vzatá buňka není blíž.

## Cvičení

- **another-shortest-path** · Zkoušej sousedy nejdřív dolů a pak doprava. Cesta je stejně krátká a každá vzdálenost je správně, ale je to jiná cesta a na buňky se naráží v jiném pořadí; přečti, které vlastnosti to říkají.
- **take-the-newest** · Ber buňku, ke které se došlo naposled, místo té první, tedy zásobník místo fronty. Cesta pořád vede volnými buňkami, ale nejkratší už není.
- **walk-through-walls** · Nedívej se, jestli je buňka zeď. Cesta vyjde kratší než kterákoli skutečná, protože vede zdí.
- **check-lies** · Znovu cesta skrz zdi, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční mřížku a krokuj: vzdálenosti rostou jako kosočtverec, dokud je neohne zeď.
2. Zavři mezeru `[10, 2]`. Stav je `no_path` a `processed` spočítá všechny buňky na straně startu.
3. Přesuň cíl vedle startu a porovnej `processed` s cenou.
4. Otevři druhou mezeru v `[10, 6]` a sleduj, jak se cesta narovná.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `path-through-open-cells`: nalezená cesta vede ze startu do cíle po jednom tahu volnými buňkami a její délka je cena; když cesta není, žádná se nevrátí a cena je −1
- `fewest-moves`: cena je nejmenší možný počet tahů a každá uvedená vzdálenost je nejmenší počet tahů k dané buňce
- `search-ring-by-ring`: z nejkratších cest ta, kterou najde dokumentované hledání, s buňkami, ke kterým došlo a které vzalo: sousedé v pořadí doprava, dolů, doleva, nahoru, konec v cíli
- `queue-trace-replays`: události jsou dokumentované hledání krok po kroku: každá buňka, ke které se došlo a která se vzala, její vzdálenost a kolik buněk čeká

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
když má každá buňka číslo, které jedním tahem vzroste nejvýše o jedna, skončí procházka o k tazích z
buňky s číslem 0 na buňce s číslem nejvýše k, a proto vzdálenosti, které balíček vrací, ukazují, že
jeho cesta je nejkratší, a že žádná cesta není kratší než manhattanská vzdálenost. Nemá zdi ani
frontu. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým
orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Ptej se, jak si může být někdo jistý, že kratší cesta neexistuje, když je nezkusil všechny.
Odpovídají na to vzdálenosti. Rozlož je po mřížce: žádný krok nezvýší číslo o víc než jedna a start
má 0, takže cesta, která končí na buňce s číslem 24, udělala aspoň 24 kroků. Přesně tuto větu Lean
pro balíček dokazuje a přesně tohle na odpovědi zkouší jeho vlastní `check()`. Najít vzdálenosti
znamená hledat; ověřit je znamená podívat se jednou na každou buňku.

## Přístupnost

Obrázek říká svůj stav textem: ke kolika buňkám se došlo, kolik se jich vzalo a kolik čeká ve
frontě. Každá buňka má svou polohu, stav i vzdálenost popsané slovy, nejen barvou, a každá událost
má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.breadth-first-search) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/breadth-first-search) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/breadth-first-search?file=algorithms%2Fbreadth-first-search%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"goal":[18,6],"grid":{"height":13,"walls":[[10,0],[10,1],[10,3],[10,4],[10,5],[10,6],[10,7],[10,8],[10,9],[10,10],[10,11],[10,12]],"width":21},"start":[2,6]}' \| just capabilities invoke algoglyph.breadth-first-search -` |
| HTTP | `POST /capabilities/algoglyph.breadth-first-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_breadth-first-search` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:4445a0e5a59bc09ee1cb575eaa8a2dea867c8538c1df1e64e935296c24355bcc` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/breadth-first-search/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:76acd080bee4723ffb0a95a762c9b7fc2f4a31028f42938850edb526cb110677` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
