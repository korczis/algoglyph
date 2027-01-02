---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bridges (i18n/*.md, algorithm.rhai, contract.json), algorithms/bridges/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bridges
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Mosty

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bridges?file=algorithms%2Fbridges%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde hrany neorientovaného grafu, jejichž odebráním se graf rozpadne: jedno prohledávání do hloubky
s low-pointy, ze `start` a potom z každého dosud nenavštíveného vrcholu.

## Proč na tom záleží

Který jediný kabel po přeseknutí rozdělí síť na dvě? Která silnice po uzavření odřízne vesnici?
Taková hrana je most. Vyzkoušet postupně každou hranu otázku zodpoví, ale stojí to pokaždé celé
hledání; Tarjan v roce 1974 ukázal, že všechny najde jediné prohledávání do hloubky.

## Jak to funguje

`low[v]` je nejdřívější čas objevení, kam se dá z podstromu vrcholu v dostat po hranách stromu dolů
a jednou zpětnou hranou nahoru. Hrana stromu z u do potomka v je most právě tehdy, když nic v
podstromu v nedosáhne na u ani výš, tedy `low[v] > disc[u]`; hrana mimo strom leží na cyklu a mostem
není nikdy. Druhá hrana mezi stejnými dvěma vrcholy je zpětná, takže most není ani jedna z nich, a
smyčka také ne. `bridge` má pro každou hranu jeden příznak v pořadí vstupu, `bridges` čísla
označených hran; `roots` počítá stromy hledání, jeden na komponentu, takže les má `vertices − roots`
hran. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: vstup do vrcholu, hrana,
která stoupá k dříve navštívenému vrcholu (`back`), nebo dokončení vrcholu, s hodnotou `low` známou
v tu chvíli a s rodičem nebo vrcholem, ke kterému se stoupá, v poli `other`. `edge` je hrana, kterou
se vstoupilo nebo na kterou se narazilo, a při dokončení právě nalezený most, −1 pro žádný.

### Krok za krokem

1. Prohledávej do hloubky a dej každému vrcholu čas vstupu; jeho low-point začíná na stejném čísle.
2. Když hrana stoupá k dříve navštívenému vrcholu, sniž low-point na jeho čas vstupu.
3. Když se vrchol dokončí, předej jeho low-point rodiči, pokud je nižší.
4. Pak porovnej: je-li low-point dokončeného vrcholu pozdější než čas vstupu rodiče, nic pod hranou
   nedosáhne na rodiče ani výš a hrana mezi nimi je most.
5. Přeskoč jen hranu, kterou se do vrcholu vstoupilo, ne rodiče: druhá hrana k rodiči je objížďka.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c > t_v
```

Low-point l vrcholu v je nejmenší z jeho času vstupu t, z časů vstupu, kam vedou jeho hrany zpět nahoru,
a z low-pointů jeho potomků c. Je-li low-point potomka později než vstup do v, je hrana k němu most.

## Předpoklady

- vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1 a edges je seznam nejvýše 600 neorientovaných hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované hrany jsou povolené a třetí číslo v hraně se nečte.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 položek]` | nejvýše 600 položek | neorientované hrany [odkud, kam] |
| `start` | celé číslo | `0` | od 0, do 299 | vrchol, ze kterého začíná první hledání |
| `vertices` | celé číslo | `10` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `bridge` | seznam logických hodnot |
| `bridges` | seznam celých čísel |
| `count` | celé číslo |
| `events` | seznam záznamů (edge, event, low, other, vertex) |
| `roots` | celé číslo |
| `scans` | celé číslo |

## Složitost

**O(V + E), tedy lineárně v počtu vrcholů a hran**

Všechno udělá jedno hledání, takže cena je cena prohledávání do hloubky: každá hrana se prozkoumá z
obou konců kromě hran stromu, po kterých se zpět nejde. `scans` je proto bez smyček 2E − V + počet
kusů, ať graf vypadá jakkoli. Odebrat každou hranu a hledat znovu, jak odpověď posuzuje orákulum,
stojí E-krát tolik.

## Cíle učení

- Najdi mosty prohledáváním do hloubky s low-pointy: hrana stromu je most právě tehdy, když nic pod ní nemá zpětnou hranu k jejímu hornímu konci nebo výš.
- Všimni si, že každá hrana na cyklu přežije, takže most je jediné spojení obou stran, které spojuje.
- Porovnej vstupy: náhodný řídký, kde mnoho vrcholů visí na jedné hraně, a kruh malého světa, kde most obvykle není žádný, protože každá hrana leží na nějakém cyklu kolem kruhu.

## Časté omyly

- Hrana mezi dvěma vrcholy s mnoha hranami nemůže být most; zachrání ji jedině cyklus, který jí prochází, ať mají konce hran, kolik chtějí.
- Dvě hrany mezi stejnými dvěma vrcholy jsou obě mosty; každá je objížďkou té druhé, takže mostem není ani jedna.

## Cvičení

- **reach-the-end-itself** · Prohlas hranu stromu za most i tehdy, když její podstrom dosáhne na horní konec téže hrany. Každý cyklus teď přijde o svou první hranu; najdi v referenčním grafu takovou a obejdi ji.
- **skip-by-vertex** · Zakaž návrat do rodičovského vrcholu místo návratu po hraně, kterou se vstoupilo. Při jediné hraně mezi dvěma vrcholy je to totéž; při dvou se ta druhá přehlédne a ohlásí se most, který mostem není.
- **keep-the-low-point** · Nepředávej low-point dokončeného vrcholu rodiči. V kruhu ví o cestě zpět jen poslední vrchol, takže hrany nad ním vypadají jako mosty.
- **check-lies** · Znovu mosty na cyklech, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a krokuj k prvnímu mostu: přečti low-point vrcholu pod ním.
2. Přidej hranu `[6, 0]`. Mosty 2–3 a 5–6 teď leží na cyklu a mosty už nejsou.
3. Zapiš hranu `[7, 8]` dvakrát: mostem není ani jedna z nich.
4. Změň `start`. Low-pointy se změní, mosty ne.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `bridge-iff-deletion-separates`: hrana je označená právě tehdy, když po jejím odebrání leží její konce v různých kusech
- `bridge-counts-recount`: seznam mostů, jejich počet, počet kusů grafu a počet prozkoumaných hran se rovnají nezávislému přepočtu
- `bridge-trace-replays`: události jsou dokumentované hledání krok po kroku, každá s low-pointem známým v tu chvíli a každý most tam, kde se najde

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
odebrání hrany, jejíž konce zůstanou spojené, nechá spojené všechny dvojice vrcholů, a že odebrání
každé jiné hrany oddělí její vlastní konce, takže stačí zkoušet dva konce. Low-pointy s touto
definicí nespojuje. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu
nezávislým orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Začni definicí a nech třídu odebírat hrany ručně. Někdo si brzy všimne, že na hraně ležící na cyklu
nikdy nezáleží; ta poznámka je věta a Lean ji v tomto balíčku dokazuje. Low-point je pak jen levný
způsob, jak se zeptat, zda hrana leží na cyklu: říká, jak vysoko se podstrom pod hranou dostane bez
ní. Obvyklá chyba je přeskočit rodičovský vrchol místo rodičovské hrany; nech třídu najít graf, na
kterém to selže.

## Přístupnost

Obrázek říká svůj stav textem: do kolika vrcholů se vstoupilo a kolik mostů se našlo; každý
low-point stojí u svého vrcholu. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen
barvou, a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník
kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bridges) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bridges) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bridges?file=algorithms%2Fbridges%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.bridges -` |
| HTTP | `POST /capabilities/algoglyph.bridges/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bridges` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:da650de39dc169c423777d3be50e8b46d0387752ff1de022a410d46a29f96038` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bridges/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:34e0bd0a6250811b5010f81c4c1989e322bbe124b73ed4d5cfbe6966567dc8a7` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
