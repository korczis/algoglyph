---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dominator-tree (i18n/*.md, algorithm.rhai, contract.json), algorithms/dominator-tree/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dominator-tree
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Strom dominátorů (Lengauer–Tarjan)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dominator-tree?file=algorithms%2Fdominator-tree%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

V orientovaném grafu s kořenem vrchol d dominuje vrcholu w, když každá cesta z kořene do w prochází d. Z vrcholů, které dominují w a nejsou w samo, dominují všechny ostatní jednomu z nich: bezprostřednímu dominátoru idom(w). Hrany idom(w) → w tvoří strom, strom dominátorů.

## Proč na tom záleží

Překladač se ptá, které instrukce proběhnou před danou instrukcí na každé cestě funkcí; bezpečnostní revize se ptá, kterými kontrolami musí projít každý požadavek, než se dostane k souboru; plán vydání se ptá, které schválení nemůže přeskočit žádná cesta k účinku. Je to pořád stejná otázka o grafu s výchozím bodem: kterými vrcholy prochází každá cesta z kořene do w? Strom dominátorů na ni odpoví pro všechna w najednou a odpověď je krátká: jeden rodič na vrchol.

## Jak to funguje

Lengauer a Tarjan ho najdou ve třech průchodech. Prohledávání do hloubky z kořene očísluje vrcholy, na které dosáhne, v pořadí, v jakém do nich vstoupí. Pak, od posledního čísla dolů, dostane každý vrchol w svůj semidominátor: vrchol v s nejnižším číslem, ze kterého vede do w cesta jen přes vrcholy číslované výš než w. Les už prošlých vrcholů odpovídá na otázku „nejmenší semidominátor na stromové cestě až sem“ (eval, zde `lowest`) a cestou své cesty zkracuje. Každý vrchol čeká v přihrádce svého semidominátoru; když se připojí jeho rodič z prohledávání, přihrádka se vyprázdní a vrchol, jehož minimum na cestě má týž semidominátor jako on, dostane ten jako bezprostřední dominátor, ostatní prozatímní. Poslední průchod ve vzestupném pořadí čísel prozatímní odpovědi opraví.

Prohledávání začíná v `root` a hrany každého vrcholu sleduje v pořadí, v jakém jsou uvedené. Každý řádek `events` je jeden krok: vrchol očíslovaný prohledáváním (`visit`), nalezený semidominátor (`semi`, od posledního čísla dolů) a určený bezprostřední dominátor (`idom`, ve vzestupném pořadí čísel). Vrchol, na který kořen nedosáhne, nemá číslo, semidominátor ani dominátor: -1 v každém seznamu. Ani kořen žádný nemá.

### Krok za krokem

1. Prohledávej do hloubky z kořene, hrany každého vrcholu sleduj v pořadí, v jakém jsou uvedené, a vrcholy čísluj v pořadí, v jakém do nich vstoupíš.
2. Od posledního čísla dolů dej každému vrcholu w jeho semidominátor: nejmenší číslo mezi jeho předchůdci nebo mezi semidominátory nalezenými na stromové cestě nad předchůdcem očíslovaným po w.
3. Vlož w do přihrádky jeho semidominátoru a připoj w v lese k jeho rodiči.
4. Vyprázdni přihrádku rodiče: vrchol, jehož nejmenší semidominátor na stromové cestě je jeho vlastní semidominátor, ho dostane jako dominátor; ostatní zatím dostanou vrchol na té cestě.
5. Ve vzestupném pořadí čísel nahraď každou prozatímní odpověď dominátorem vrcholu, který jmenuje.

Rodiče nalezení nakonec tvoří strom dominátorů; vrchol, na který kořen nedosáhne, žádného nemá.

```math
P = \{ v : v \to w \}, \qquad Q = \{ s_u : u > w,\ u \to^{*} v \in P \}, \qquad s_w = \min(P \cup Q)
```

Vrcholy zastupují svá čísla. V P jsou předchůdci v vrcholu w, v Q semidominátory vrcholů u očíslovaných
po w, které leží na stromové cestě k některému z nich. Nejmenší ze všech je semidominátor s vrcholu w.

## Předpoklady

- vertices je celé číslo od 1 do 200, root je jeden z vrcholů a edges je seznam nejvýš 1000 dvojic [from, to] s oběma konci v rozsahu 0 až vertices − 1; smyčky, opakované hrany, cykly i vrcholy, na které kořen nedosáhne, jsou povolené.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [0,2], [0,3], [1,4], … 21 položek]` | nejvýše 1000 položek | orientované hrany [from, to] |
| `root` | celé číslo | `0` | od 0, do 199 | vrchol, ze kterého začíná každá cesta |
| `vertices` | celé číslo | `13` | od 1, do 200 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `depth` | seznam celých čísel |
| `edges` | celé číslo |
| `edges_examined` | celé číslo |
| `events` | [undefined] |
| `idom` | seznam celých čísel |
| `number` | seznam celých čísel |
| `order` | seznam celých čísel |
| `parent` | seznam celých čísel |
| `reachable` | celé číslo |
| `root` | celé číslo |
| `semi` | seznam celých čísel |
| `vertices` | celé číslo |

## Složitost

**O(m log n) s jednoduchou kompresí cest**

Prohledávání sleduje každou hranu z dosaženého vrcholu jednou, takže `edges_examined` se rovná
hranám, jejichž začátek kořen dosáhne. Les dostane otázku na každou hranu do dosaženého vrcholu
jednou a na každý vrchol ještě jednou, když se vyprazdňuje jeho přihrádka; komprese cest drží každou
odpověď kolem O(log n), takže běh trvá O(m log n). Vyvážená verze Lengauera a Tarjana to stáhne na
O(m α(m, n)); tento balíček drží jednoduchou, která je na grafech této velikosti rychlejší.

## Cíle učení

- Řekni, kterými vrcholy musí projít každá cesta z kořene do vrcholu, a pojmenuj poslední z nich, jeho bezprostřední dominátor.
- Očísluj vrcholy prohledáváním do hloubky a najdi semidominátor každého z nich, od posledního čísla dolů, aniž bys zkoušel každou cestu.
- Pochop, proč je semidominátor jen první odpověď a jak ho poslední průchod opraví na bezprostřední dominátor.

## Časté omyly

- Bezprostřední dominátor je rodič ve stromu prohledávání do hloubky; rodičem je jen tehdy, když k vrcholu nevede žádná jiná cesta kolem něj.
- Semidominátor je bezprostřední dominátor; je jím jen tehdy, když nad něj žádná cesta cestou dolů nevystoupá, a ostatní poslední průchod opraví.
- Vrcholu, na který kořen nedosáhne, dominuje každý vrchol, nebo kořen; nemá vůbec žádný dominátor, protože k němu žádná cesta nevede.
- Dominance vyžaduje vyzkoušet každou cestu; rozhodne o ní odebrání jednoho vrcholu a jedno prohledávání, a Lengauer s Tarjanem nepotřebují ani to.

## Cvičení

- **compare-vertex-ids** · Dej každému vrcholu jako semidominátor jeho vlastní id místo čísla z prohledávání, takže porovnání čtou id. Najdi vrchol, jehož dominátor vyjde špatně, a řekni, které číslo mělo porovnání číst.
- **skip-the-correction** · Ponech semidominátor každého vrcholu jako jeho bezprostřední dominátor a vynech opravu v posledním průchodu. V tomto grafu se do vrcholu 5 dostaneš z 1 a kolem 1 ze 4; přečti, kterou odpověď dá semidominátor a kterou odebírání vrcholů.
- **parent-is-dominator** · Když se přihrádka vyprazdňuje, dej každému vrcholu v ní za dominátor rodiče, aniž by ses lesa zeptal na nejmenší semidominátor na cestě. Najdi vrchol, u kterého je rodič příliš nízko.
- **check-lies** · Znovu porovnávaná id, a check() přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a projdi stopu krok za krokem: prohledávání očísluje všech 13 vrcholů, pak přicházejí semidominátory od posledního čísla dolů.
2. Přečti idom vrcholu 10: 7. Každá cesta do 10 prochází 3 a 7; najdi hrany, které to způsobují.
3. Odeber hranu `[0, 3]` a spusť znovu: 3 a všechno, k čemu vedla jen ona, už není dosažené a jejich dominátory se změní na -1.
4. Spusť graf případu `semidominator-is-not-idom` a porovnej `semi` a `idom` vrcholu 5.
5. Spusť rozbité varianty a přečti, které vlastnosti u každé jmenuje nezávislé orákulum.

## Co kontroluje nezávislé orákulum

- `idom-by-removal`: každý bezprostřední dominátor je vrchol nalezený odebíráním vrcholů: odřízne kořen od w a každý jiný vrchol, který to dokáže, odřízne kořen i od něj; žádný pro kořen a pro to, na co kořen nedosáhne
- `depth-in-the-tree`: depth je vzdálenost každého vrcholu od kořene po jeho bezprostředních dominátorech, -1 tam, kam kořen nedosáhne
- `search-matches-documented`: pořadí, čísla a rodiče prohledávání do hloubky z kořene, hrany každého vrcholu v pořadí ze vstupu
- `semi-by-definition`: každý semidominátor je vrchol s nejnižším číslem, ze kterého vede cesta do w jen přes vrcholy číslované výš než w
- `dominator-counts-recount`: vertices, edges, root, dosažené vrcholy a prozkoumané hrany se rovnají nezávislému sčítání
- `dominator-trace-replays`: události jsou běh krok za krokem: každý vrchol očíslovaný, pak každý semidominátor od posledního čísla dolů, pak každý bezprostřední dominátor ve vzestupném pořadí čísel

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností dominance tak, jak ji říká její definice, pro model grafu jako seznamu hran: kořen dominuje každému vrcholu, na který dosáhne, dominance je reflexivní a tranzitivní, vrchol, jehož odebrání odřízne kořen od w, dominuje w a naopak, a dominátor w leží na každém sledu do w, včetně toho z prohledávání do hloubky. Nic nedokazuje, že algorithm.rhai počítá Lengauerovy a Tarjanovy semidominátory nebo opravu správně, ani že orákulum v JavaScriptu nebo jádro v Rustu počítá tento model; Rhai se testuje na shodu orákulem, referenčními případy a rozbitými variantami.

## Poznámky pro výuku

Začni definicí a tužkou: odeber jeden vrchol a zeptej se, jestli kořen pořád dosáhne na w. Tenhle
test o dominanci rozhoduje a orákulum tohoto balíčku nepoužívá nic jiného; je pomalé, jedno
prohledávání na vrchol, ale nemůže se mýlit. Pak ukaž, proč prohledávání do hloubky pomáhá: každý
dominátor w leží na stromové cestě do w, takže kandidáty jsou jen vrcholy té cesty. Semidominátor je
nejvyšší bod, kam může cesta vystoupat zvenku té cesty, a je to první odpověď; když nějaký vrchol
mezi ním a w vystoupá ještě výš, je výš i dominátor a poslední průchod ho tam přečte.

## Přístupnost

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je očíslováno a kolik má
svůj dominátor, a každý vrchol říká, co z toho platí pro něj. Každý krok má popisek s vrcholem a jeho
číslem, semidominátorem nebo dominátorem, takže čtečka obrazovky může běh sledovat krok za krokem.
Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[0,2],[0,3],[1,4],[2,1],[2,4],[2,5],[3,6],[3,7],[4,12],[5,8],[6,9],[7,9],[7,10],[8,5],[8,11],[9,11],[10,9],[11,0],[11,9],[12,8]],"root":0,"vertices":13}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dominator-tree) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dominator-tree) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dominator-tree?file=algorithms%2Fdominator-tree%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[0,2],[0,3],[1,4],[2,1],[2,4],[2,5],[3,6],[3,7],[4,12],[5,8],[6,9],[7,9],[7,10],[8,5],[8,11],[9,11],[10,9],[11,0],[11,9],[12,8]],"root":0,"vertices":13}' \| just capabilities invoke algoglyph.dominator-tree -` |
| HTTP | `POST /capabilities/algoglyph.dominator-tree/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dominator-tree` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:44e54d8e7581e18313d6525510b235509114e79b6dc04992b57e313c7d9970f7` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dominator-tree/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:e8413f31d0bbe93efa9ea05f7382b5b6ee6d0e33f5d7c616389e13e5132a9e23` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
