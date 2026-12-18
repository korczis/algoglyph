---
schema: algoglyph.i18n/v1
id: topological-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:bf3a77ca17b4a63e"
  summary: "sha256:c394fccab8e4a909"
  explanation: "sha256:038d3c7f29190640"
  complexity: "sha256:2f838c97687d0598"
  exercise.another-valid-order: "sha256:ff6b07ac8a03b999"
  exercise.forget-to-reverse: "sha256:0899cecd95dd728f"
  exercise.miss-the-cycle: "sha256:a427774aff99e3fb"
  exercise.check-lies: "sha256:ce7737e2a9cdfa5b"
  precondition.digraph-in-range: "sha256:de0a7287e4289434"
  property.forward-order-or-real-cycle: "sha256:958f8a501ac9229e"
  property.agrees-with-kahn: "sha256:0d3bb1afd9499029"
  property.answer-matches-documented-search: "sha256:3483b9ab5911600a"
  property.counts-recount: "sha256:b4da32929fc96218"
  property.search-trace-replays: "sha256:dff4ed5b6ff0dbd1"
  formal.scope: "sha256:8ca7fdad376245ec"
  param.edges: "sha256:b8aa20789a910545"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:d0f35a5e613c2c63"
  steps: "sha256:0b129c0afcc1dc02"
  complexity-interpretation: "sha256:eeb2efdad272b5b5"
  experiment: "sha256:067d507062678e6e"
  teaching: "sha256:590c35b28e861627"
  accessibility: "sha256:4a6f90a3af06401f"
  objective.reverse-postorder: "sha256:7bdef68d0d7562d6"
  objective.last-places-first: "sha256:42978c438e8fba94"
  objective.root-in-place-0: "sha256:8b03ab27534faa9e"
  misconception.one-order: "sha256:e30b74c10f61ad95"
  misconception.compares-keys: "sha256:7ea29cd0fb3a369f"
  misconception.order-of-entry: "sha256:f2c97ce0faaa2c16"
  misconception.best-order-on-a-cycle: "sha256:0653bd758c4a0e72"
---

## title

Topologické uspořádání

## summary

Seřadí vrcholy orientovaného acyklického grafu tak, aby každá hrana mířila dopředu: z každého dosud nenavštíveného vrcholu spustí prohledávání do hloubky a vezme opačné pořadí, než v jakém se vrcholy dokončují.

## explanation

Vrchol se dokončí až po všem, na co ukazuje, a k-tý dokončený dostane místo n − 1 − k, takže se nejdřív plní poslední místa a kořen posledního hledání dostane místo 0. Každý řádek `events` je jeden vrchol, do kterého se vstoupilo nebo který se dokončil, s hloubkou a při dokončení i s místem; hledání začínají z vrcholů ve vzestupném pořadí a hrany každého vrcholu procházejí tak, jak jsou vypsané, takže se každá hrana prozkoumá jednou. Hrana k vrcholu, který je ještě na cestě hledání, uzavírá cyklus: pak topologické uspořádání neexistuje, hledání se zastaví a `cycle` vypíše vrcholy toho cyklu v pořadí hran. `backward` počítá hrany, které v pořadí míří dozadu: na každém acyklickém grafu 0.

## complexity

O(V + E), tedy lineárně v počtu vrcholů a hran

## exercise.another-valid-order

Spouštěj hledání od posledního vrcholu dolů místo od 0 nahoru. Každá hrana stále míří dopředu, takže certifikát i Kahnův algoritmus odpověď přijmou, ale je to jiné pořadí než dokumentované a vede k němu jiný počet hledání; přečti, které vlastnosti to říkají.

## exercise.forget-to-reverse

Dej prvnímu dokončenému vrcholu místo 0 místo posledního, takže se pořadí dokončení už neotočí. Najdi hranu, která míří dozadu, a řekni, proč teď dozadu míří všechny.

## exercise.miss-the-cycle

Zařiď, aby skript nepoznal hranu zpět k vrcholu na vlastní cestě, a spusť ho na grafu s cyklem. Teď tvrdí, že pořadí existuje; Kahnův algoritmus, který vrcholy cyklu umístit nemůže, ho odmítne.

## exercise.check-lies

Znovu pořadí, které se neotočilo, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.digraph-in-range

vertices je celé číslo od 1 do 300 a edges je seznam nejvýše 3000 dvojic [odkud, kam], oba konce v rozsahu 0 až vertices − 1; smyčky, opakované hrany i cykly jsou povolené.

## property.forward-order-or-real-cycle

buď pořadí všech vrcholů, ve kterém každá hrana míří dopředu, a žádný cyklus, nebo cyklus z vlastních hran grafu a žádné pořadí

## property.agrees-with-kahn

acyklický právě tehdy, když Kahnův algoritmus, jiná metoda, nenechá žádný vrchol; nahlášený cyklus leží mezi vrcholy, které nechá

## property.answer-matches-documented-search

z mnoha platných odpovědí ta, kterou dává dokumentované hledání: opačné pořadí dokončení při startech od vrcholu 0 nahoru a hranách v pořadí vstupu, nebo první cyklus, který uzavře

## property.counts-recount

počty vrcholů, hran, hledání, prozkoumaných hran a hran mířících dozadu se rovnají nezávislému přepočtu

## property.search-trace-replays

události jsou dokumentované hledání na tomto grafu krok po kroku: vstup do každého vrcholu a jeho dokončení, hloubka a místo při dokončení

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností, a to obou certifikátů, které kontroluje orákulum, a Kahnova algoritmu jako modelu. Dokazuje, že pořadí všech vrcholů, ve kterém každá hrana míří dopředu, vylučuje každý orientovaný cyklus, že uzavřený sled hran vylučuje každé pořadí a že Kahnův algoritmus na konečném grafu buď seřadí všechny vrcholy se všemi hranami dopředu, nebo nechá neprázdnou množinu, ve které má každý vrchol předchůdce, přičemž první možnost nastane právě tehdy, když je graf acyklický. Nic nedokazuje, že algorithm.rhai počítá své prohledávání do hloubky správně, ani že orákulum v JavaScriptu nebo funkce topo_order v Rustu počítají tento model; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## param.edges

orientované hrany [odkud, kam]

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Nástroje pro sestavení, správci balíčků, tabulkové procesory i systémy pro řízení postupů řeší tutéž otázku: když víme, co na čem závisí, v jakém pořadí se to dá udělat? Odpovídá na ni topologické uspořádání: každá závislost stojí před tím, co ji potřebuje. Když závislosti vedou v kruhu, žádné takové pořadí není a užitečnou odpovědí je ten kruh sám, protože právě ten musí člověk rozpojit.

## steps

1. Projdi vrcholy od 0 nahoru a z každého, do kterého se ještě nevstoupilo, spusť prohledávání do hloubky.
2. Při vstupu dej vrchol na cestu hledání a procházej jeho hrany v pořadí, v jakém jsou vypsané.
3. Hrana k vrcholu, do kterého se ještě nevstoupilo: vstup do něj. Hrana k dokončenému vrcholu: pokračuj.
4. Hrana k vrcholu, který je ještě na cestě, uzavírá cyklus: zastav se a nahlas cestu od toho vrcholu dál.
5. Když vrcholu nezbývá žádná hrana, je dokončený: dej mu poslední volné místo a odeber ho z cesty.

Pokud se cyklus nenašel, místa čtená od 0 nahoru dávají hledané pořadí.

## complexity-interpretation

Na acyklickém grafu se do každého vrcholu jednou vstoupí a jednou se dokončí a každá vypsaná hrana se prozkoumá jednou, takže práce roste s V + E, ne s počtem možných pořadí. Počet hlásí `edges_examined`: bez cyklu se rovná počtu hran a může být menší, když cyklus hledání zastaví dřív. Běh počítá i svá hledání: jedno za každý vrchol, do kterého žádné dřívější hledání nevstoupilo.

## experiment

1. Spusť referenční graf a projdi záznam krok po kroku: vrchol 4 se dokončí první a dostane místo 12, to poslední.
2. Přidej hranu `[4, 0]`. Běh skončí cyklem; projdi jeho vrcholy a každou jeho hranu najdi v seznamu.
3. Přidej smyčku, třeba `[5, 5]`: cyklem může být i jediný vrchol.
4. Přeházej hrany referenčního grafu. Pořadí se může změnit a každá hrana stále míří dopředu.
5. Spusť pokažené varianty a přečti, které vlastnosti nezávislé orákulum u každé jmenuje.

## teaching

Nejdřív se zeptej, jak odpověď zkontrolovat, a teprve pak, jak ji najít. Pořadí se ověří jedním pohledem na každou hranu, cyklus tím, že se obejde dokola, a ani jedna kontrola nemusí vědět, jak odpověď vznikla. Pak porovnej dvě metody. Prohledávání do hloubky plní pořadí od konce: vrchol dostane místo, až když ho má vše, co stojí za ním. Kahnův algoritmus ho plní od začátku: bere vrchol, do kterého už nevede žádná zbývající hrana. Když Kahnův algoritmus uvázne, má každý zbylý vrchol předchůdce, který zbyl také; kdo jde mezi konečně mnoha vrcholy stále zpět, musí se na některý vrátit, a to je cyklus.

## accessibility

Obrázek říká svůj stav textem: kolik událostí je zobrazeno, kolik vrcholů má místo a kolik jich je na cestě hledání; každý vrchol navíc uvádí, zda má místo, je na cestě, nebo se do něj nevstoupilo. Každá událost má popisek s vrcholem, hloubkou a místem, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## objective.reverse-postorder

Nasměruj každou hranu dopředu tím, že vezmeš opačné pořadí dokončení při prohledávání do hloubky.

## objective.last-places-first

Sleduj, jak vrcholy při dokončení dostávají místo ve výsledném pořadí; nejdřív se plní poslední místa, protože se vrchol dokončí až po všem, na co ukazuje.

## objective.root-in-place-0

Najdi kořen posledního hledání na místě 0; každá hrana vede z dřívějšího místa na pozdější.

## misconception.one-order

Graf má jediné topologické uspořádání; většina acyklických grafů jich má mnoho a které z nich vyjde, závisí na pořadí hledání a hran.

## misconception.compares-keys

Topologické uspořádání porovnává klíče jako každé jiné řazení; čte jen to, které vrcholy jsou spojené, takže dva vrcholy bez cesty mezi sebou mohou stát v libovolném pořadí.

## misconception.order-of-entry

Stačí vzít vrcholy v pořadí, v jakém do nich hledání vstupuje; vrchol musí počkat, až se dokončí vše, na co ukazuje.

## misconception.best-order-on-a-cycle

Na grafu s cyklem algoritmus stejně vrátí nejlepší pořadí, jaké umí; žádné pořadí tehdy neexistuje a odpovědí je sám cyklus.
