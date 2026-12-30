---
schema: algoglyph.i18n/v1
id: dijkstra
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:cda595c4baec55dc"
  summary: "sha256:67126800b9059a4b"
  explanation: "sha256:a93d3f098697dee0"
  complexity: "sha256:6732c8227a13b01b"
  exercise.max-heap: "sha256:d11bddc8fc5ce243"
  exercise.relax-on-ties: "sha256:d55fe82a49964e8d"
  exercise.no-stop-at-target: "sha256:8f1503b704e60eb1"
  exercise.check-lies: "sha256:a0576100fe690dbb"
  precondition.weighted-digraph: "sha256:d1c3065b94bae533"
  precondition.non-negative-costs: "sha256:6ee8b419d8cbc097"
  precondition.endpoints-are-vertices: "sha256:ef972aae8dfc88ef"
  property.certified-by-potentials: "sha256:25f07b05de3fe3ab"
  property.counters-match-strategy: "sha256:0131de4e7d381435"
  property.settled-costs-are-final: "sha256:2b89ea6bca8e0da6"
  property.graph-trace-replays: "sha256:33c223703f1cd5c4"
  formal.scope: "sha256:b8d6122ea836eb55"
  param.edges: "sha256:e35cfd3bb45fc400"
  param.start: "sha256:c669f195923a6359"
  param.target: "sha256:a2ad3633010ef438"
  motivation: "sha256:745e82d400852ed7"
  steps: "sha256:a9d51918ee4b022e"
  complexity-interpretation: "sha256:c626acaa1bbec4a2"
  experiment: "sha256:c47073856e309fcc"
  teaching: "sha256:1254d52c8663e4d3"
  accessibility: "sha256:9db14e5fb9ccff73"
  objective.settle-order: "sha256:5ca077ffcc609f98"
  objective.tree-repointed: "sha256:6bd7720baced9f55"
  objective.compare-regions: "sha256:6f2ab283bc44f562"
  misconception.negative-weights: "sha256:d97fcdddb543897a"
---

## title

Dijkstrův algoritmus

## summary

Nejlevnější cesta z počátečního vrcholu do cíle v orientovaném grafu, jehož hrany nemají zápornou cenu: z prioritní fronty se vezme nejlevnější vrchol, uzavře se a uvolní se každá hrana, která z něj vede; kde hrana nabízí levnější cestu, sníží se dočasná cena jejího koncového vrcholu.

## explanation

Postup je přesně ten, který dokumentuje `algoglyph.graph.dijkstra`, takže čítače jsou přesné: binární halda položek `[cena, pořadí, vrchol]` seřazená podle ceny a při shodě podle pořadí vložení (shodné ceny se uzavírají v pořadí vložení), sousedé v pořadí vstupu, vložení jen při ostrém zlepšení, líné mazání (vybraná položka vrcholu, který je už uzavřený nebo má teď nižší cenu, je zastaralá a přeskočí se) a zastavení, jakmile je uzavřen cíl. `expansions` počítá uzavřené vrcholy, `pushed` vložení (včetně počátku) a `stale_skipped` přeskočené zastaralé položky. `settled` uvádí každý uzavřený vrchol s jeho konečnou cenou v pořadí uzavírání.

Běh odmítne, na co metoda nemá odpověď: prázdný graf, zápornou nebo nekonečnou cenu a počátek či cíl, který není vrcholem. Každý řádek `events` je jedna operace, kterou běh provedl, v typované obálce `{ step, kind, payload }`: `frontier` (vložení do fronty, nebo zahození zastaralé položky), `visit` (vrchol uzavřený s konečnou cenou) a `relaxation` (prozkoumaná hrana z uzavřeného vrcholu a zda zlepšila svůj koncový vrchol). `size` je počet položek, které po operaci zůstaly ve frontě. Žádná cesta je `status: "no_path"` s `cost: ()` a prázdnou `path`, nikdy cena 0. Cena je libovolné číslo (referenční požadavek zapisuje první cenu jako `13.0`, takže odvozené schéma požadavku přijímá i desetinná čísla); celočíselná cena přijde do skriptu jako desetinné číslo, které se sčítá přesně, a každá cena, kterou běh hlásí, je desetinné číslo, včetně počáteční 0.0.

## complexity

O(E log V) s binární haldou

## exercise.max-heap

Otoč prioritní frontu tak, aby vybírala nejdražší položku, spusť referenční graf a přečti, které invarianty nezávislé orákulum jmenuje; teď vyhraje přímá hrana s cenou 13.

## exercise.relax-on-ties

Nech uvolnění, které cenu jen vyrovná, platit jako zlepšení. Cena zůstane optimální a certifikát ji přijme, ale běh už nesleduje dokumentovaný postup a přehrání jeho záznamu ukáže kde.

## exercise.no-stop-at-target

Smaž zastavení u cíle, takže hledání pokračuje i po uzavření cíle. Cena zůstane optimální, ale běh přesáhne dokumentovaný postup, seznam uzavřených vrcholů už nekončí cílem a přehrání ukáže, kde záznam pokračoval.

## exercise.check-lies

Znovu fronta „nejdražší napřed“, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.weighted-digraph

edges je seznam 1 až 2000 orientovaných hran s neprázdnými jmény from a to a konečnou číselnou cenou; start a target jsou jména.

## precondition.non-negative-costs

Každá cena leží v rozsahu 0 až 1000000000; uzavřený vrchol je konečný jen proto, že žádná cena není záporná.

## precondition.endpoints-are-vertices

Počátek i cíl jsou každý koncem nějaké hrany; prázdný graf je odmítnut, stejně jako ho odmítá algoglyph.graph.dijkstra.

## property.certified-by-potentials

certifikát LP duality ji přijme: skutečná cesta, jejíž cena je dolní mez z Bellmanova–Fordova algoritmu, nebo žádná cesta, když je mez nekonečná

## property.counters-match-strategy

expansions, pushed a stale_skipped jsou ty, které dává dokumentovaný postup (binární halda, líné mazání, shody v pořadí vložení)

## property.settled-costs-are-final

každý uzavřený vrchol je uzavřen jednou, v neklesajícím pořadí, se svou skutečnou vzdáleností (Bellman–Ford)

## property.graph-trace-replays

události jsou během metody na tomto grafu: výběr nejlevnější položky, hrany uvolňované v pořadí vstupu, vkládání jen při zlepšení a počty shodné s výstupem

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností, a to certifikátu nejkratší cesty, který kontroluje orákulum, nikoli Dijkstrovy smyčky. Dokazuje, že přípustný potenciál (d(start) = 0, konečné počátky hran dávají konečné konce nejvýše o cenu hrany dražší) omezuje zdola každý sled, takže cesta s cenou d(cíl) je optimální a nekonečné d(cíl) dokazuje, že cesta neexistuje, pro celočíselné ceny. Nic nedokazuje, že algorithm.rhai počítá Dijkstrův algoritmus, ani že kontrola v JavaScriptu počítá tento model nad čísly s plovoucí čárkou; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## param.edges

orientované hrany { from, to, cost }, 0 ≤ cost ≤ 1 000 000 000

## param.start

vrchol, ze kterého cesta vychází

## param.target

vrchol, do kterého musí cesta dojít

## motivation

Plánovače tras, směrovací protokoly sítí i hledání cest ve hrách se ptají na totéž: jaká je nejlevnější cesta z jednoho místa na druhé, když každý krok něco stojí. Zkoušet všechny cesty nemá smysl, jejich počet roste s velikostí grafu exponenciálně. Dijkstrův algoritmus odpoví v čase O(E log V) tím, že uzavřený vrchol už nikdy znovu nezvažuje, a tato hladová volba je správná právě proto, že žádná cena není záporná. Stejná myšlenka s odhadem přičteným k ceně je A*.

## steps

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

## complexity-interpretation

Mez počítá operace s haldou, ne sekundy. Každé zlepšující uvolnění vloží jednu položku, takže fronta drží nejvýše E položek a každé vložení či výběr stojí O(log E) = O(log V) porovnání. Běh hlásí přesně, kolik vrcholů uzavřel (`expansions`), kolik položek vložil (`pushed`) a kolik zastaralých položek zahodil (`stale_skipped`); líné mazání vyměňuje tyto zastaralé výběry za haldu, která nikdy nepotřebuje operaci snížení klíče. Zastavení u cíle často uzavře jen část grafu.

```math
\log E \le \log V^2 = 2 \log V
```

Graf bez rovnoběžných hran má nejvýše V² hran, takže logaritmus počtu hran je nejvýše dvojnásobek
logaritmu počtu vrcholů.

## experiment

1. Spusť referenční graf a projdi záznam krok po kroku: přímá hrana A → B stojí 13, ale běh uzavře B s cenou 10 přes C, D a E.
2. Najdi zastaralý výběr D s cenou 8: D bylo nejprve vloženo s cenou 8 a pak zlepšeno na 5 přes C.
3. Udělej některou cenu zápornou: předpoklad požadavek odmítne dřív, než skript poběží, protože uzavřený vrchol by už nebyl konečný.
4. Zeptej se na cíl, do kterého nevede žádná hrana: odpověď je `no_path` s prázdnou cenou, nikdy 0.
5. Vyzkoušej pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Začni prohledáváním do šířky: když má každá hrana cenu 1, uzavírá vrcholy po vrstvách, a to je Dijkstrův algoritmus s obyčejnou frontou. Pak nech ceny lišit a zeptej se, proč lze nejlevnější vrchol na hranici uzavřít hned: každá jiná cesta k němu opouští uzavřenou oblast přes vrchol hranice, který stojí aspoň stejně, a zbývající hrany ji nemohou zlevnit. Úvaha selže s jedinou zápornou hranou, což je přirozený most k Bellmanovu–Fordovu algoritmu. Certifikát, který kontroluje orákulum (potenciály, které žádná hrana nesníží), je tatáž úvaha zapsaná jako nerovnosti.

## accessibility

Pohled na graf pojmenuje textem každý vrchol, jeho stav (uzavřený, na hranici, nedosažený) a dosavadní cenu; uvolňovaná hrana nese svou cenu a údaj, zda zlepšila. Záznam je seznam operací s popiskem u každé, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## objective.settle-order

Uzavírej vrcholy v pořadí vzdálenosti z binární haldy a uvolňuj hrany každého uzavřeného.

## objective.tree-repointed

Sleduj, jak se strom nejkratších cest přepojí, kdykoli uvolnění zlepší vzdálenost, a počítej zlepšující uvolnění.

## objective.compare-regions

Porovnej rozeklanou uzavřenou oblast na náhodných ciferných vahách mřížky s čistým kosočtvercem prohledávání do šířky a s hrubým kruhem na geometrickém vstupu.

## misconception.negative-weights

Dijkstrův algoritmus nezvládá záporné váhy; uzavřený vrchol je konečný jen proto, že žádná hrana není záporná, a proto jsou vstupy se znaménkem nabízeny Bellmanovu–Fordovu algoritmu, a ne zde.
