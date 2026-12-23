---
# Derived by `node scripts/i18n.mjs --write` from algorithms/topological-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/topological-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: topological-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Topologické uspořádání

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/topological-sort?file=algorithms%2Ftopological-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí vrcholy orientovaného acyklického grafu tak, aby každá hrana mířila dopředu: z každého dosud nenavštíveného vrcholu spustí prohledávání do hloubky a vezme opačné pořadí, než v jakém se vrcholy dokončují.

## Proč na tom záleží

Nástroje pro sestavení, správci balíčků, tabulkové procesory i systémy pro řízení postupů řeší tutéž otázku: když víme, co na čem závisí, v jakém pořadí se to dá udělat? Odpovídá na ni topologické uspořádání: každá závislost stojí před tím, co ji potřebuje. Když závislosti vedou v kruhu, žádné takové pořadí není a užitečnou odpovědí je ten kruh sám, protože právě ten musí člověk rozpojit.

## Jak to funguje

Vrchol se dokončí až po všem, na co ukazuje, a k-tý dokončený dostane místo n − 1 − k, takže se nejdřív plní poslední místa a kořen posledního hledání dostane místo 0. Každý řádek `events` je jeden vrchol, do kterého se vstoupilo nebo který se dokončil, s hloubkou a při dokončení i s místem; hledání začínají z vrcholů ve vzestupném pořadí a hrany každého vrcholu procházejí tak, jak jsou vypsané, takže se každá hrana prozkoumá jednou. Hrana k vrcholu, který je ještě na cestě hledání, uzavírá cyklus: pak topologické uspořádání neexistuje, hledání se zastaví a `cycle` vypíše vrcholy toho cyklu v pořadí hran. `backward` počítá hrany, které v pořadí míří dozadu: na každém acyklickém grafu 0.

### Krok za krokem

1. Projdi vrcholy od 0 nahoru a z každého, do kterého se ještě nevstoupilo, spusť prohledávání do hloubky.
2. Při vstupu dej vrchol na cestu hledání a procházej jeho hrany v pořadí, v jakém jsou vypsané.
3. Hrana k vrcholu, do kterého se ještě nevstoupilo: vstup do něj. Hrana k dokončenému vrcholu: pokračuj.
4. Hrana k vrcholu, který je ještě na cestě, uzavírá cyklus: zastav se a nahlas cestu od toho vrcholu dál.
5. Když vrcholu nezbývá žádná hrana, je dokončený: dej mu poslední volné místo a odeber ho z cesty.

Pokud se cyklus nenašel, místa čtená od 0 nahoru dávají hledané pořadí.

## Předpoklady

- vertices je celé číslo od 1 do 300 a edges je seznam nejvýše 3000 dvojic [odkud, kam], oba konce v rozsahu 0 až vertices − 1; smyčky, opakované hrany i cykly jsou povolené.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[2,3], [0,6], [0,1], [2,0], … 15 položek]` | nejvýše 3000 položek | orientované hrany [odkud, kam] |
| `vertices` | celé číslo | `13` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `acyclic` | ano, nebo ne |
| `backward` | celé číslo |
| `cycle` | seznam celých čísel |
| `edges` | celé číslo |
| `edges_examined` | celé číslo |
| `events` | seznam záznamů (depth, event, place, vertex) |
| `order` | seznam celých čísel |
| `place` | seznam celých čísel |
| `searches` | celé číslo |
| `vertices` | celé číslo |

## Složitost

**O(V + E), tedy lineárně v počtu vrcholů a hran**

Na acyklickém grafu se do každého vrcholu jednou vstoupí a jednou se dokončí a každá vypsaná hrana se prozkoumá jednou, takže práce roste s V + E, ne s počtem možných pořadí. Počet hlásí `edges_examined`: bez cyklu se rovná počtu hran a může být menší, když cyklus hledání zastaví dřív. Běh počítá i svá hledání: jedno za každý vrchol, do kterého žádné dřívější hledání nevstoupilo.

## Cíle učení

- Nasměruj každou hranu dopředu tím, že vezmeš opačné pořadí dokončení při prohledávání do hloubky.
- Sleduj, jak vrcholy při dokončení dostávají místo ve výsledném pořadí; nejdřív se plní poslední místa, protože se vrchol dokončí až po všem, na co ukazuje.
- Najdi kořen posledního hledání na místě 0; každá hrana vede z dřívějšího místa na pozdější.

## Časté omyly

- Graf má jediné topologické uspořádání; většina acyklických grafů jich má mnoho a které z nich vyjde, závisí na pořadí hledání a hran.
- Topologické uspořádání porovnává klíče jako každé jiné řazení; čte jen to, které vrcholy jsou spojené, takže dva vrcholy bez cesty mezi sebou mohou stát v libovolném pořadí.
- Stačí vzít vrcholy v pořadí, v jakém do nich hledání vstupuje; vrchol musí počkat, až se dokončí vše, na co ukazuje.
- Na grafu s cyklem algoritmus stejně vrátí nejlepší pořadí, jaké umí; žádné pořadí tehdy neexistuje a odpovědí je sám cyklus.

## Cvičení

- **another-valid-order** · Spouštěj hledání od posledního vrcholu dolů místo od 0 nahoru. Každá hrana stále míří dopředu, takže certifikát i Kahnův algoritmus odpověď přijmou, ale je to jiné pořadí než dokumentované a vede k němu jiný počet hledání; přečti, které vlastnosti to říkají.
- **forget-to-reverse** · Dej prvnímu dokončenému vrcholu místo 0 místo posledního, takže se pořadí dokončení už neotočí. Najdi hranu, která míří dozadu, a řekni, proč teď dozadu míří všechny.
- **miss-the-cycle** · Zařiď, aby skript nepoznal hranu zpět k vrcholu na vlastní cestě, a spusť ho na grafu s cyklem. Teď tvrdí, že pořadí existuje; Kahnův algoritmus, který vrcholy cyklu umístit nemůže, ho odmítne.
- **check-lies** · Znovu pořadí, které se neotočilo, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a projdi záznam krok po kroku: vrchol 4 se dokončí první a dostane místo 12, to poslední.
2. Přidej hranu `[4, 0]`. Běh skončí cyklem; projdi jeho vrcholy a každou jeho hranu najdi v seznamu.
3. Přidej smyčku, třeba `[5, 5]`: cyklem může být i jediný vrchol.
4. Přeházej hrany referenčního grafu. Pořadí se může změnit a každá hrana stále míří dopředu.
5. Spusť pokažené varianty a přečti, které vlastnosti nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `forward-order-or-real-cycle`: buď pořadí všech vrcholů, ve kterém každá hrana míří dopředu, a žádný cyklus, nebo cyklus z vlastních hran grafu a žádné pořadí
- `agrees-with-kahn`: acyklický právě tehdy, když Kahnův algoritmus, jiná metoda, nenechá žádný vrchol; nahlášený cyklus leží mezi vrcholy, které nechá
- `answer-matches-documented-search`: z mnoha platných odpovědí ta, kterou dává dokumentované hledání: opačné pořadí dokončení při startech od vrcholu 0 nahoru a hranách v pořadí vstupu, nebo první cyklus, který uzavře
- `counts-recount`: počty vrcholů, hran, hledání, prozkoumaných hran a hran mířících dozadu se rovnají nezávislému přepočtu
- `search-trace-replays`: události jsou dokumentované hledání na tomto grafu krok po kroku: vstup do každého vrcholu a jeho dokončení, hloubka a místo při dokončení

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností, a to obou certifikátů, které kontroluje orákulum, a Kahnova algoritmu jako modelu. Dokazuje, že pořadí všech vrcholů, ve kterém každá hrana míří dopředu, vylučuje každý orientovaný cyklus, že uzavřený sled hran vylučuje každé pořadí a že Kahnův algoritmus na konečném grafu buď seřadí všechny vrcholy se všemi hranami dopředu, nebo nechá neprázdnou množinu, ve které má každý vrchol předchůdce, přičemž první možnost nastane právě tehdy, když je graf acyklický. Nic nedokazuje, že algorithm.rhai počítá své prohledávání do hloubky správně, ani že orákulum v JavaScriptu nebo funkce topo_order v Rustu počítají tento model; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Nejdřív se zeptej, jak odpověď zkontrolovat, a teprve pak, jak ji najít. Pořadí se ověří jedním pohledem na každou hranu, cyklus tím, že se obejde dokola, a ani jedna kontrola nemusí vědět, jak odpověď vznikla. Pak porovnej dvě metody. Prohledávání do hloubky plní pořadí od konce: vrchol dostane místo, až když ho má vše, co stojí za ním. Kahnův algoritmus ho plní od začátku: bere vrchol, do kterého už nevede žádná zbývající hrana. Když Kahnův algoritmus uvázne, má každý zbylý vrchol předchůdce, který zbyl také; kdo jde mezi konečně mnoha vrcholy stále zpět, musí se na některý vrátit, a to je cyklus.

## Přístupnost

Obrázek říká svůj stav textem: kolik událostí je zobrazeno, kolik vrcholů má místo a kolik jich je na cestě hledání; každý vrchol navíc uvádí, zda má místo, je na cestě, nebo se do něj nevstoupilo. Každá událost má popisek s vrcholem, hloubkou a místem, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.topological-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/topological-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/topological-sort?file=algorithms%2Ftopological-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[2,3],[0,6],[0,1],[2,0],[11,12],[9,12],[9,10],[9,11],[3,5],[8,7],[5,4],[0,5],[6,4],[6,9],[7,6]],"vertices":13}' \| just capabilities invoke algoglyph.topological-sort -` |
| HTTP | `POST /capabilities/algoglyph.topological-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_topological-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:227da79a323dafa6abe5f0dd935b270cb8463bba07b7414e144b39ad4621e23f` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/topological-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:cd6e757d919049c6c8c3f27cec9e7115de755223ce1d46294e73d261b232c7cb` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
