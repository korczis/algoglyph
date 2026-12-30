---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dijkstra (i18n/*.md, algorithm.rhai, contract.json), algorithms/dijkstra/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dijkstra
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dijkstrův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dijkstra?file=algorithms%2Fdijkstra%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Nejlevnější cesta z počátečního vrcholu do cíle v orientovaném grafu, jehož hrany nemají zápornou cenu: z prioritní fronty se vezme nejlevnější vrchol, uzavře se a uvolní se každá hrana, která z něj vede; kde hrana nabízí levnější cestu, sníží se dočasná cena jejího koncového vrcholu.

## Proč na tom záleží

Plánovače tras, směrovací protokoly sítí i hledání cest ve hrách se ptají na totéž: jaká je nejlevnější cesta z jednoho místa na druhé, když každý krok něco stojí. Zkoušet všechny cesty nemá smysl, jejich počet roste s velikostí grafu exponenciálně. Dijkstrův algoritmus odpoví v čase O(E log V) tím, že uzavřený vrchol už nikdy znovu nezvažuje, a tato hladová volba je správná právě proto, že žádná cena není záporná. Stejná myšlenka s odhadem přičteným k ceně je A*.

## Jak to funguje

Postup je přesně ten, který dokumentuje `algoglyph.graph.dijkstra`, takže čítače jsou přesné: binární halda položek `[cena, pořadí, vrchol]` seřazená podle ceny a při shodě podle pořadí vložení (shodné ceny se uzavírají v pořadí vložení), sousedé v pořadí vstupu, vložení jen při ostrém zlepšení, líné mazání (vybraná položka vrcholu, který je už uzavřený nebo má teď nižší cenu, je zastaralá a přeskočí se) a zastavení, jakmile je uzavřen cíl. `expansions` počítá uzavřené vrcholy, `pushed` vložení (včetně počátku) a `stale_skipped` přeskočené zastaralé položky. `settled` uvádí každý uzavřený vrchol s jeho konečnou cenou v pořadí uzavírání.

Běh odmítne, na co metoda nemá odpověď: prázdný graf, zápornou nebo nekonečnou cenu a počátek či cíl, který není vrcholem. Každý řádek `events` je jedna operace, kterou běh provedl, v typované obálce `{ step, kind, payload }`: `frontier` (vložení do fronty, nebo zahození zastaralé položky), `visit` (vrchol uzavřený s konečnou cenou) a `relaxation` (prozkoumaná hrana z uzavřeného vrcholu a zda zlepšila svůj koncový vrchol). `size` je počet položek, které po operaci zůstaly ve frontě. Žádná cesta je `status: "no_path"` s `cost: ()` a prázdnou `path`, nikdy cena 0. Cena je libovolné číslo (referenční požadavek zapisuje první cenu jako `13.0`, takže odvozené schéma požadavku přijímá i desetinná čísla); celočíselná cena přijde do skriptu jako desetinné číslo, které se sčítá přesně, a každá cena, kterou běh hlásí, je desetinné číslo, včetně počáteční 0.0.

### Krok za krokem

1. Přiřaď počátku cenu 0 a vlož ho do prioritní fronty seřazené podle ceny (při shodě v pořadí vložení).
2. Vyber nejlevnější položku. Je-li její vrchol už uzavřený, nebo je položka dražší než současná cena vrcholu, je zastaralá: zahoď ji a vyber znovu.
3. Jinak vrchol uzavři: jeho cena je konečná. Je-li to cíl, skonči.
4. Uvolni každou hranu, která z něj vede, v pořadí vstupu: je-li cena přes něj ostře nižší než dosavadní cena koncového vrcholu, sniž ji, zapamatuj si hranu jako rodiče koncového vrcholu a vlož ho do fronty.
5. Když je fronta prázdná a cíl nebyl uzavřen, cesta neexistuje.

Cestu přečteš od cíle zpět po rodičích.

```math
d(s) = 0, \qquad d(v) = \min_{(u,v) \in E} \bigl( d(u) + c(u,v) \bigr)
```

Počátek nestojí nic. Každý další vrchol stojí nejmenší ze součtů ceny vrcholu, z něhož do něj hrana vede,
a ceny té hrany.

## Předpoklady

- edges je seznam 1 až 2000 orientovaných hran s neprázdnými jmény from a to a konečnou číselnou cenou; start a target jsou jména.
- Každá cena leží v rozsahu 0 až 1000000000; uzavřený vrchol je konečný jen proto, že žádná cena není záporná.
- Počátek i cíl jsou každý koncem nějaké hrany; prázdný graf je odmítnut, stejně jako ho odmítá algoglyph.graph.dijkstra.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | seznam záznamů (cost, from, to) | `[{"cost":13,"from":"A","to":"B"}, {"cost":2,"from":"A","to":"C"}, {"cost":8,"from":"A","to":"D"}, {"cost":3,"from":"C","to":"D"}, … 13 položek]` | nejvýše 2000 položek | orientované hrany { from, to, cost }, 0 ≤ cost ≤ 1 000 000 000 |
| `start` | text | `"A"` |  | vrchol, ze kterého cesta vychází |
| `target` | text | `"B"` |  | vrchol, do kterého musí cesta dojít |

## Výstup

| Pole | Typ |
|---|---|
| `cost` | číslo |
| `events` | [undefined] |
| `expansions` | celé číslo |
| `path` | seznam textů |
| `pushed` | celé číslo |
| `settled` | seznam záznamů (cost, vertex) |
| `stale_skipped` | celé číslo |
| `start` | text |
| `status` | text |
| `target` | text |
| `vertices` | celé číslo |

## Složitost

**O(E log V) s binární haldou**

Mez počítá operace s haldou, ne sekundy. Každé zlepšující uvolnění vloží jednu položku, takže fronta drží nejvýše E položek a každé vložení či výběr stojí O(log E) = O(log V) porovnání. Běh hlásí přesně, kolik vrcholů uzavřel (`expansions`), kolik položek vložil (`pushed`) a kolik zastaralých položek zahodil (`stale_skipped`); líné mazání vyměňuje tyto zastaralé výběry za haldu, která nikdy nepotřebuje operaci snížení klíče. Zastavení u cíle často uzavře jen část grafu.

```math
\log E \le \log V^2 = 2 \log V
```

Graf bez rovnoběžných hran má nejvýše V² hran, takže logaritmus počtu hran je nejvýše dvojnásobek
logaritmu počtu vrcholů.

## Cíle učení

- Uzavírej vrcholy v pořadí vzdálenosti z binární haldy a uvolňuj hrany každého uzavřeného.
- Sleduj, jak se strom nejkratších cest přepojí, kdykoli uvolnění zlepší vzdálenost, a počítej zlepšující uvolnění.
- Porovnej rozeklanou uzavřenou oblast na náhodných ciferných vahách mřížky s čistým kosočtvercem prohledávání do šířky a s hrubým kruhem na geometrickém vstupu.

## Časté omyly

- Dijkstrův algoritmus nezvládá záporné váhy; uzavřený vrchol je konečný jen proto, že žádná hrana není záporná, a proto jsou vstupy se znaménkem nabízeny Bellmanovu–Fordovu algoritmu, a ne zde.

## Cvičení

- **max-heap** · Otoč prioritní frontu tak, aby vybírala nejdražší položku, spusť referenční graf a přečti, které invarianty nezávislé orákulum jmenuje; teď vyhraje přímá hrana s cenou 13.
- **relax-on-ties** · Nech uvolnění, které cenu jen vyrovná, platit jako zlepšení. Cena zůstane optimální a certifikát ji přijme, ale běh už nesleduje dokumentovaný postup a přehrání jeho záznamu ukáže kde.
- **no-stop-at-target** · Smaž zastavení u cíle, takže hledání pokračuje i po uzavření cíle. Cena zůstane optimální, ale běh přesáhne dokumentovaný postup, seznam uzavřených vrcholů už nekončí cílem a přehrání ukáže, kde záznam pokračoval.
- **check-lies** · Znovu fronta „nejdražší napřed“, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a projdi záznam krok po kroku: přímá hrana A → B stojí 13, ale běh uzavře B s cenou 10 přes C, D a E.
2. Najdi zastaralý výběr D s cenou 8: D bylo nejprve vloženo s cenou 8 a pak zlepšeno na 5 přes C.
3. Udělej některou cenu zápornou: předpoklad požadavek odmítne dřív, než skript poběží, protože uzavřený vrchol by už nebyl konečný.
4. Zeptej se na cíl, do kterého nevede žádná hrana: odpověď je `no_path` s prázdnou cenou, nikdy 0.
5. Vyzkoušej pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `certified-by-potentials`: certifikát LP duality ji přijme: skutečná cesta, jejíž cena je dolní mez z Bellmanova–Fordova algoritmu, nebo žádná cesta, když je mez nekonečná
- `counters-match-strategy`: expansions, pushed a stale_skipped jsou ty, které dává dokumentovaný postup (binární halda, líné mazání, shody v pořadí vložení)
- `settled-costs-are-final`: každý uzavřený vrchol je uzavřen jednou, v neklesajícím pořadí, se svou skutečnou vzdáleností (Bellman–Ford)
- `graph-trace-replays`: události jsou během metody na tomto grafu: výběr nejlevnější položky, hrany uvolňované v pořadí vstupu, vkládání jen při zlepšení a počty shodné s výstupem

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností, a to certifikátu nejkratší cesty, který kontroluje orákulum, nikoli Dijkstrovy smyčky. Dokazuje, že přípustný potenciál (d(start) = 0, konečné počátky hran dávají konečné konce nejvýše o cenu hrany dražší) omezuje zdola každý sled, takže cesta s cenou d(cíl) je optimální a nekonečné d(cíl) dokazuje, že cesta neexistuje, pro celočíselné ceny. Nic nedokazuje, že algorithm.rhai počítá Dijkstrův algoritmus, ani že kontrola v JavaScriptu počítá tento model nad čísly s plovoucí čárkou; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Začni prohledáváním do šířky: když má každá hrana cenu 1, uzavírá vrcholy po vrstvách, a to je Dijkstrův algoritmus s obyčejnou frontou. Pak nech ceny lišit a zeptej se, proč lze nejlevnější vrchol na hranici uzavřít hned: každá jiná cesta k němu opouští uzavřenou oblast přes vrchol hranice, který stojí aspoň stejně, a zbývající hrany ji nemohou zlevnit. Úvaha selže s jedinou zápornou hranou, což je přirozený most k Bellmanovu–Fordovu algoritmu. Certifikát, který kontroluje orákulum (potenciály, které žádná hrana nesníží), je tatáž úvaha zapsaná jako nerovnosti.

## Přístupnost

Pohled na graf pojmenuje textem každý vrchol, jeho stav (uzavřený, na hranici, nedosažený) a dosavadní cenu; uvolňovaná hrana nese svou cenu a údaj, zda zlepšila. Záznam je seznam operací s popiskem u každé, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[{"cost":13,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dijkstra) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dijkstra) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dijkstra?file=algorithms%2Fdijkstra%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[{"cost":13,"from":"A","to":"B"},{"cost":2,"from":"A","to":"C"},{"cost":8,"from":"A","to":"D"},{"cost":3,"from":"C","to":"D"},{"cost":9,"from":"C","to":"E"},{"cost":6,"from":"D","to":"B"},{"cost":1,"from":"D","to":"E"},{"cost":4,"from":"E","to":"B"},{"cost":5,"from":"E","to":"F"},{"cost":12,"from":"F","to":"B"},{"cost":11,"from":"B","to":"F"},{"cost":7,"from":"C","to":"A"},{"cost":10,"from":"G","to":"B"}],"start":"A","target":"B"}' \| just capabilities invoke algoglyph.dijkstra -` |
| HTTP | `POST /capabilities/algoglyph.dijkstra/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dijkstra` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:aaf88d6703231879a116ba95da26d378296e4717a4259152dffcdcc0b4ccb5b3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dijkstra/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c309e7a33927d14e3e5699fe3051b829ba24fb0461b590fb68dcef177b292d70` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
