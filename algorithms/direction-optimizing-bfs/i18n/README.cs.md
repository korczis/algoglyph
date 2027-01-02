---
# Derived by `node scripts/i18n.mjs --write` from algorithms/direction-optimizing-bfs (i18n/*.md, algorithm.rhai, contract.json), algorithms/direction-optimizing-bfs/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: direction-optimizing-bfs
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Prohledávání do šířky s volbou směru

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/direction-optimizing-bfs?file=algorithms%2Fdirection-optimizing-bfs%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Kolik odkazů je od zdroje ke každému vrcholu orientovaného grafu, hledáno úroveň po úrovni. Úroveň se dá najít z obou stran. Shora se sleduje každý odkaz z čela, a jakmile je čelo velké, většina odkazů vede k vrcholům, které už prohledávání zná. Zdola se každý dosud nedosažený vrchol podívá na odkazy, které vedou do něj, hledá mezi nimi odkaz z čela a u prvního skončí.

## Proč na tom záleží

Kolik kliknutí je stránka od úvodní stránky? Přes kolik známých se dostaneš k cizímu člověku? Jak
daleko se změna rozšíří po balíčcích, které na ní závisejí? Pokaždé se počítají odkazy v grafu, kde
pár kroků dosáhne skoro na všechno. Právě tam obyčejné prohledávání do šířky promarní nejvíc práce:
jakmile zná většinu grafu, vede skoro každý odkaz, který sleduje, zpátky.

## Jak to funguje

Beamer, Asanović a Patterson volí stranu před každou úrovní. Od hledání shora přejde k hledání zdola, jakmile čelo roste a odkazů z něj, vynásobených `alpha`, je víc než odkazů do dosud nedosažených vrcholů. K hledání shora se vrátí, jakmile se čelo zmenšuje a jeho velikost, vynásobená `beta`, je menší než počet vrcholů. První úroveň se vždy hledá shora. S `alpha` rovným 0 k hledání zdola nepřejde nikdy, a to je obyčejné prohledávání do šířky; 14 a 24 jsou hodnoty z článku. Vzdálenosti jsou stejné, ať se zvolí kterákoli strana; vrchol jen může jmenovat jiného, stejně blízkého rodiče.

Běhové prostředí zastaví skript po 200 milionech operací. Hluboké prohledávání, které hledá stále zdola vedle mnoha odkazů do vrcholů, na které nedosáhne, na tento limit může narazit; s `alpha` rovným 0 nenarazí žádné.

`links[v]` vyjmenovává vrcholy, na které v odkazuje; odkaz se smí opakovat nebo vést zpět do v. `distance` je nejmenší počet odkazů od zdroje a `parent` vrchol, ze kterého nejkratší cesta přichází; obojí je -1 tam, kam zdroj nedosáhne. `edges_examined` počítá prohlédnuté odkazy, `top_down_edges` ty, které by prohlédlo obyčejné prohledávání. Každý řádek `events` je jeden krok: dosažený vrchol (`reach`), nebo dokončená úroveň (`level`) se stranou, ze které se našla, a s tím, kolik to stálo.

### Krok za krokem

1. Sestav i obrácené odkazy, aby každý vrchol věděl, kdo na něj odkazuje. Dej zdroj do čela se vzdáleností 0.
2. Před každou úrovní kromě první zvol stranu. Hledáš-li shora, přejdi k hledání zdola, když čelo vyrostlo a odkazů z něj, vynásobených alpha, je víc než odkazů do dosud nedosažených vrcholů. Hledáš-li zdola, vrať se k hledání shora, když se čelo zmenšilo a jeho velikost, vynásobená beta, je menší než počet vrcholů.
3. Shora: sleduj každý odkaz z čela; vrchol, který vidíš poprvé, dostane další vzdálenost a za rodiče vrchol z čela.
4. Zdola: každý dosud nedosažený vrchol ať projde odkazy, které vedou do něj, a skončí u prvního, který přichází z čela.
5. Nalezené vrcholy jsou nové čelo. Skonči, když úroveň nenajde žádný.

Vrchol, který žádná úroveň nenajde, má vzdálenost -1: od zdroje k němu žádné odkazy nevedou.

```math
\alpha\,m_f > m_u, \qquad \beta\,n_f < n
```

K hledání zdola se přejde, když je odkazů m z rostoucího čela krát alpha víc než odkazů do dosud
nedosažených vrcholů. Shora se hledá zase, když je velikost zmenšujícího se čela krát beta menší než
počet vrcholů n.

## Předpoklady

- links je seznam 1 až 4096 seznamů, jeden na vrchol, a každý jmenuje vrcholy od 0 do počtu seznamů bez jedné, nejvýš 65536 odkazů z jednoho vrcholu a 200000 celkem; source je vrchol; alpha je celé číslo od 0 do 1000000 a beta od 1 do 1000000; odkazy zpět do téhož vrcholu, opakované odkazy, cykly i vrcholy, na které zdroj nedosáhne, jsou povolené.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `alpha` | celé číslo | `14` | od 0, do 1000000 | jak brzy prohledávání přejde k hledání zdola; při 0 nikdy |
| `beta` | celé číslo | `24` | od 1, do 1000000 | jak pozdě se prohledávání vrátí k hledání shora |
| `links` | [array] | `[[1,2,3], [0,4,5,6], [0,5,7,8], [0,1,2,9], … 16 položek]` | nejvýše 4096 položek | pro každý vrchol ty, na které odkazuje; dohromady nejvýš 200000 odkazů |
| `source` | celé číslo | `0` | od 0, do 4095 | vrchol, od kterého se počítají vzdálenosti |

## Výstup

| Pole | Typ |
|---|---|
| `bottom_up_levels` | celé číslo |
| `distance` | seznam celých čísel |
| `edges` | celé číslo |
| `edges_examined` | celé číslo |
| `events` | [undefined] |
| `farthest` | celé číslo |
| `parent` | seznam celých čísel |
| `reachable` | celé číslo |
| `source` | celé číslo |
| `top_down_edges` | celé číslo |
| `vertices` | celé číslo |

## Složitost

**O(V + E) shora; zdola nejhůř O(V + E) na každou úroveň, která projde všechny vrcholy a prohlíží odkazy do těch dosud nedosažených**

Shora se každý odkaz z dosaženého vrcholu prohlédne jednou, a to je `top_down_edges`. Úroveň zdola
stojí nejvýš tolik, kolik odkazů vede do dosud nedosažených vrcholů, a obvykle mnohem méně, protože
vrchol skončí u prvního zásahu. Ty, které nic nenajdou, projdou všechny své odkazy a na další úrovni
zdola je projdou znovu. Na dlouhém úzkém grafu nebo vedle davu, na který zdroj nedosáhne, proto
může prohledávání prohlédnout víc než to obyčejné. Taková úroveň navíc projde všechny vrcholy,
dosažené i nedosažené, a to `edges_examined` nepočítá; hluboké prohledávání, které hledá stále zdola
vedle mnoha odkazů, které mu k ničemu nejsou, může narazit na limit 200 milionů operací. `edges_examined` říká, kolik jich opravdu
prohlédlo; než uvěříš názvu, obě čísla porovnej.

## Cíle učení

- Najdi vzdálenost každého vrcholu od zdroje v odkazech, úroveň po úrovni, a pojmenuj vrchol, ze kterého nejkratší cesta přichází.
- Řekni, kolik úroveň stojí z každé strany, a pochop, proč je hledání rodiče levné, jakmile je čelo velké.
- Sleduj pravidlo, které volí stranu, a z počtů přečti, co proti obyčejnému prohledávání ušetřilo nebo ztratilo.

## Časté omyly

- Obě strany mohou dát různé vzdálenosti; na každé úrovni najdou tytéž vrcholy a liší se jen práce, i když vrchol může jmenovat jiného, stejně dobrého rodiče.
- Zdola je to vždycky levnější; s malým čelem projde většina vrcholů všechny své odkazy a nic nenajde.
- Vrchol hledající zdola se smí zastavit u kteréhokoli už dosaženého souseda; počítá se jen soused z čela, protože ten, který byl dosažen teprve na téhle úrovni, je o odkaz dál.

## Cvičení

- **any-reached-neighbour** · Dovol vrcholu, který hledá rodiče, přijmout kteréhokoli už dosaženého souseda, ne jen souseda z čela. Najdi vrcholy, jejichž vzdálenost vyjde špatně, a u každého odkaz, který ho zmátl.
- **count-vertices-not-links** · Přecházej k hledání zdola podle počtu vrcholů v čele místo podle počtu odkazů z nich. Vzdálenosti zůstanou správné; přečti, která úroveň se teď hledá z druhé strany a kolik stojí.
- **keep-looking** · Vynech break, takže se vrchol, který už rodiče našel, dívá i na zbytek svých odkazů. Přečti, kolikrát se najde a o co krok zdola přijde.
- **check-lies** · Znovu se přijímá kterýkoli dosažený soused, a check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## Experiment

1. Spusť referenční web a projdi stopu krok za krokem. První úroveň se hledá shora, druhá už zdola.
2. Porovnej `edges_examined` s `top_down_edges`, pak nastav alpha na 0 a spusť znovu: vzdálenosti jsou stejné a obě čísla se rovnají.
3. Nastav alpha na 2 a beta na 3: prohledávání hledá zdola jen jednu úroveň.
4. Spusť případ `bottom-up-costs-more` a najdi vrcholy, jejichž odkazy se na každé úrovni po první čtou zbytečně.
5. Spusť rozbité varianty a přečti, které vlastnosti u každé jmenuje nezávislé orákulum.

## Co kontroluje nezávislé orákulum

- `fewest-links`: distance je nejmenší počet odkazů od zdroje ke každému vrcholu, nalezený uvolňováním každého odkazu, dokud lze něco snížit; -1 tam, kam žádné odkazy nevedou
- `parent-one-link-nearer`: každý dosažený vrchol kromě zdroje jmenuje rodiče, který na něj odkazuje a je o jeden odkaz blíž; zdroj a to, na co nedosáhne, nejmenují žádného
- `side-by-the-rule`: každá úroveň se hledá ze strany, kterou určí pravidlo podle velikosti čela, odkazů z něj, odkazů do dosud nedosažených vrcholů, alpha a beta
- `link-counts-recount`: vertices, edges, source, dosažené vrcholy, největší vzdálenost, prohlédnuté odkazy, odkazy prohlédnuté obyčejným prohledáváním a úrovně hledané zdola se rovnají nezávislému sčítání
- `level-trace-replays`: události jsou běh krok za krokem: každý vrchol, když je dosažen, v pořadí, v jakém na něj jeho úroveň narazí, a pak úroveň se svou stranou a cenou; a rodiče jsou ti, které události jmenují

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy, pro model grafu jako seznamu odkazů, že osvědčení, které čte vlastní kontrola balíčku (zdroj na 0, žádný odkaz nevede o víc než jeden dál, každý jiný označený vrchol má rodiče o jeden blíž), splňují jen pravé vzdálenosti, takže ho splní nejvýš jedno označení, a že úroveň nalezená shora obsahuje tytéž vrcholy jako úroveň nalezená zdola. Nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho frontu, počítadla nebo pravidlo s alpha a beta, ani že ho počítá orákulum v JavaScriptu; Rhai se testuje na shodu orákulem, referenčními případy a rozbitými variantami.

## Poznámky pro výuku

Zeptej se třídy, kdo už slyšel novinku. Dokud ji zná jen pár lidí, je rychlejší, když ji řeknou
ostatním; jakmile ji zná většina, je rychlejší, když se zbytek zeptá prvního, koho potká. Pak se
zeptej, čí odpověď se počítá: kdo ji slyšel teprve v tomhle kole, je o krok dál, a proto vrchol
přijme jen souseda z čela. Nakonec ať třída nakreslí graf, na kterém se ptát stojí víc než říkat.

## Přístupnost

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je dosaženo, kolik úrovní je
dokončeno a kolik odkazů se prohlédlo. Každý vrchol říká svou vzdálenost a každá dokončená úroveň
svou stranu a cenu; strany od sebe odliší šipka nahoru nebo dolů i bez barvy. Každý krok má popisek,
takže čtečka obrazovky může běh sledovat. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"alpha":14,"beta":24,"links":[[1,2,3],[0,4,5,6],[0,5,7,8],[0,1,2,9],[0,1,2,3,10],[0,1,2,3,4],[0,1,2,3,11],[0,1,2,3,6],[0,1,2,3,12],[0,1,2,3,13],[0,4,11],[0,6,10],[0,8,14],[0,9,12],[0,12,13],[0,14]],"source":0}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direction-optimizing-bfs) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/direction-optimizing-bfs) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/direction-optimizing-bfs?file=algorithms%2Fdirection-optimizing-bfs%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"alpha":14,"beta":24,"links":[[1,2,3],[0,4,5,6],[0,5,7,8],[0,1,2,9],[0,1,2,3,10],[0,1,2,3,4],[0,1,2,3,11],[0,1,2,3,6],[0,1,2,3,12],[0,1,2,3,13],[0,4,11],[0,6,10],[0,8,14],[0,9,12],[0,12,13],[0,14]],"source":0}' \| just capabilities invoke algoglyph.direction-optimizing-bfs -` |
| HTTP | `POST /capabilities/algoglyph.direction-optimizing-bfs/invoke` (`just capabilities http`) |
| MCP | `algoglyph_direction-optimizing-bfs` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:abf600341066583c3468b6d2d120325b1d60f43f4dc8170828f317b37f3ce11a` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/direction-optimizing-bfs/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:db51220d61996bb55a8eedbd3c115a352b113c552d32aef72245181a421719ae` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
