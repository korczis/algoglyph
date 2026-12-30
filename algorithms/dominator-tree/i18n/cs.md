---
schema: algoglyph.i18n/v1
id: dominator-tree
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:3e115168c57a68cd"
  summary: "sha256:132a0f8ea7d0c37b"
  explanation: "sha256:21bf577a0ee698f8"
  complexity: "sha256:d0132a4ea7b00984"
  exercise.compare-vertex-ids: "sha256:5f9fdbf111231064"
  exercise.skip-the-correction: "sha256:9aeb8f3b309c155f"
  exercise.parent-is-dominator: "sha256:ccfa11ec6f039e41"
  exercise.check-lies: "sha256:4ff06ccb11ae33e2"
  precondition.flowgraph-in-range: "sha256:c6a1a3f71384341f"
  property.idom-by-removal: "sha256:7cc03e773ab08313"
  property.depth-in-the-tree: "sha256:f5c1f913f8a657b7"
  property.search-matches-documented: "sha256:2a7443980863a630"
  property.semi-by-definition: "sha256:15d8c832ffd5b702"
  property.dominator-counts-recount: "sha256:f441ca7de17e1695"
  property.dominator-trace-replays: "sha256:47f87399b07e10a3"
  formal.scope: "sha256:56d35f4276a46bb0"
  param.edges: "sha256:b8aa20789a910545"
  param.root: "sha256:6f2d03f71a601524"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:5a61d5d3e7d52734"
  steps: "sha256:9999a344aca3b45c"
  complexity-interpretation: "sha256:836a148f6ef52e84"
  experiment: "sha256:1b7c24304325ddc9"
  teaching: "sha256:a684e3c9ed35e975"
  accessibility: "sha256:7040185586d19349"
  objective.which-vertices: "sha256:08b342274bf07fa2"
  objective.semidominators: "sha256:250bf01c4227992e"
  objective.correction: "sha256:a7aa722f5dc1aead"
  misconception.dfs-parent: "sha256:8c6707bfb285e7e1"
  misconception.semi-is-idom: "sha256:0c9a7d819155bcda"
  misconception.unreached: "sha256:f7024063333872eb"
  misconception.every-path: "sha256:5049558cb854f338"
---

## title

Strom dominátorů (Lengauer–Tarjan)

## summary

V orientovaném grafu s kořenem vrchol d dominuje vrcholu w, když každá cesta z kořene do w prochází d. Z vrcholů, které dominují w a nejsou w samo, dominují všechny ostatní jednomu z nich: bezprostřednímu dominátoru idom(w). Hrany idom(w) → w tvoří strom, strom dominátorů.

## explanation

Lengauer a Tarjan ho najdou ve třech průchodech. Prohledávání do hloubky z kořene očísluje vrcholy, na které dosáhne, v pořadí, v jakém do nich vstoupí. Pak, od posledního čísla dolů, dostane každý vrchol w svůj semidominátor: vrchol v s nejnižším číslem, ze kterého vede do w cesta jen přes vrcholy číslované výš než w. Les už prošlých vrcholů odpovídá na otázku „nejmenší semidominátor na stromové cestě až sem“ (eval, zde `lowest`) a cestou své cesty zkracuje. Každý vrchol čeká v přihrádce svého semidominátoru; když se připojí jeho rodič z prohledávání, přihrádka se vyprázdní a vrchol, jehož minimum na cestě má týž semidominátor jako on, dostane ten jako bezprostřední dominátor, ostatní prozatímní. Poslední průchod ve vzestupném pořadí čísel prozatímní odpovědi opraví.

Prohledávání začíná v `root` a hrany každého vrcholu sleduje v pořadí, v jakém jsou uvedené. Každý řádek `events` je jeden krok: vrchol očíslovaný prohledáváním (`visit`), nalezený semidominátor (`semi`, od posledního čísla dolů) a určený bezprostřední dominátor (`idom`, ve vzestupném pořadí čísel). Vrchol, na který kořen nedosáhne, nemá číslo, semidominátor ani dominátor: -1 v každém seznamu. Ani kořen žádný nemá.

## complexity

O(m log n) s jednoduchou kompresí cest

## exercise.compare-vertex-ids

Dej každému vrcholu jako semidominátor jeho vlastní id místo čísla z prohledávání, takže porovnání čtou id. Najdi vrchol, jehož dominátor vyjde špatně, a řekni, které číslo mělo porovnání číst.

## exercise.skip-the-correction

Ponech semidominátor každého vrcholu jako jeho bezprostřední dominátor a vynech opravu v posledním průchodu. V tomto grafu se do vrcholu 5 dostaneš z 1 a kolem 1 ze 4; přečti, kterou odpověď dá semidominátor a kterou odebírání vrcholů.

## exercise.parent-is-dominator

Když se přihrádka vyprazdňuje, dej každému vrcholu v ní za dominátor rodiče, aniž by ses lesa zeptal na nejmenší semidominátor na cestě. Najdi vrchol, u kterého je rodič příliš nízko.

## exercise.check-lies

Znovu porovnávaná id, a check() přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## precondition.flowgraph-in-range

vertices je celé číslo od 1 do 200, root je jeden z vrcholů a edges je seznam nejvýš 1000 dvojic [from, to] s oběma konci v rozsahu 0 až vertices − 1; smyčky, opakované hrany, cykly i vrcholy, na které kořen nedosáhne, jsou povolené.

## property.idom-by-removal

každý bezprostřední dominátor je vrchol nalezený odebíráním vrcholů: odřízne kořen od w a každý jiný vrchol, který to dokáže, odřízne kořen i od něj; žádný pro kořen a pro to, na co kořen nedosáhne

## property.depth-in-the-tree

depth je vzdálenost každého vrcholu od kořene po jeho bezprostředních dominátorech, -1 tam, kam kořen nedosáhne

## property.search-matches-documented

pořadí, čísla a rodiče prohledávání do hloubky z kořene, hrany každého vrcholu v pořadí ze vstupu

## property.semi-by-definition

každý semidominátor je vrchol s nejnižším číslem, ze kterého vede cesta do w jen přes vrcholy číslované výš než w

## property.dominator-counts-recount

vertices, edges, root, dosažené vrcholy a prozkoumané hrany se rovnají nezávislému sčítání

## property.dominator-trace-replays

události jsou běh krok za krokem: každý vrchol očíslovaný, pak každý semidominátor od posledního čísla dolů, pak každý bezprostřední dominátor ve vzestupném pořadí čísel

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností dominance tak, jak ji říká její definice, pro model grafu jako seznamu hran: kořen dominuje každému vrcholu, na který dosáhne, dominance je reflexivní a tranzitivní, vrchol, jehož odebrání odřízne kořen od w, dominuje w a naopak, a dominátor w leží na každém sledu do w, včetně toho z prohledávání do hloubky. Nic nedokazuje, že algorithm.rhai počítá Lengauerovy a Tarjanovy semidominátory nebo opravu správně, ani že orákulum v JavaScriptu nebo jádro v Rustu počítá tento model; Rhai se testuje na shodu orákulem, referenčními případy a rozbitými variantami.

## param.edges

orientované hrany [from, to]

## param.root

vrchol, ze kterého začíná každá cesta

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Překladač se ptá, které instrukce proběhnou před danou instrukcí na každé cestě funkcí; bezpečnostní revize se ptá, kterými kontrolami musí projít každý požadavek, než se dostane k souboru; plán vydání se ptá, které schválení nemůže přeskočit žádná cesta k účinku. Je to pořád stejná otázka o grafu s výchozím bodem: kterými vrcholy prochází každá cesta z kořene do w? Strom dominátorů na ni odpoví pro všechna w najednou a odpověď je krátká: jeden rodič na vrchol.

## steps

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

## complexity-interpretation

Prohledávání sleduje každou hranu z dosaženého vrcholu jednou, takže `edges_examined` se rovná
hranám, jejichž začátek kořen dosáhne. Les dostane otázku na každou hranu do dosaženého vrcholu
jednou a na každý vrchol ještě jednou, když se vyprazdňuje jeho přihrádka; komprese cest drží každou
odpověď kolem O(log n), takže běh trvá O(m log n). Vyvážená verze Lengauera a Tarjana to stáhne na
O(m α(m, n)); tento balíček drží jednoduchou, která je na grafech této velikosti rychlejší.

## experiment

1. Spusť referenční graf a projdi stopu krok za krokem: prohledávání očísluje všech 13 vrcholů, pak přicházejí semidominátory od posledního čísla dolů.
2. Přečti idom vrcholu 10: 7. Každá cesta do 10 prochází 3 a 7; najdi hrany, které to způsobují.
3. Odeber hranu `[0, 3]` a spusť znovu: 3 a všechno, k čemu vedla jen ona, už není dosažené a jejich dominátory se změní na -1.
4. Spusť graf případu `semidominator-is-not-idom` a porovnej `semi` a `idom` vrcholu 5.
5. Spusť rozbité varianty a přečti, které vlastnosti u každé jmenuje nezávislé orákulum.

## teaching

Začni definicí a tužkou: odeber jeden vrchol a zeptej se, jestli kořen pořád dosáhne na w. Tenhle
test o dominanci rozhoduje a orákulum tohoto balíčku nepoužívá nic jiného; je pomalé, jedno
prohledávání na vrchol, ale nemůže se mýlit. Pak ukaž, proč prohledávání do hloubky pomáhá: každý
dominátor w leží na stromové cestě do w, takže kandidáty jsou jen vrcholy té cesty. Semidominátor je
nejvyšší bod, kam může cesta vystoupat zvenku té cesty, a je to první odpověď; když nějaký vrchol
mezi ním a w vystoupá ještě výš, je výš i dominátor a poslední průchod ho tam přečte.

## accessibility

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je očíslováno a kolik má
svůj dominátor, a každý vrchol říká, co z toho platí pro něj. Každý krok má popisek s vrcholem a jeho
číslem, semidominátorem nebo dominátorem, takže čtečka obrazovky může běh sledovat krok za krokem.
Posuvník Krok se ovládá šipkami.

## objective.which-vertices

Řekni, kterými vrcholy musí projít každá cesta z kořene do vrcholu, a pojmenuj poslední z nich, jeho bezprostřední dominátor.

## objective.semidominators

Očísluj vrcholy prohledáváním do hloubky a najdi semidominátor každého z nich, od posledního čísla dolů, aniž bys zkoušel každou cestu.

## objective.correction

Pochop, proč je semidominátor jen první odpověď a jak ho poslední průchod opraví na bezprostřední dominátor.

## misconception.dfs-parent

Bezprostřední dominátor je rodič ve stromu prohledávání do hloubky; rodičem je jen tehdy, když k vrcholu nevede žádná jiná cesta kolem něj.

## misconception.semi-is-idom

Semidominátor je bezprostřední dominátor; je jím jen tehdy, když nad něj žádná cesta cestou dolů nevystoupá, a ostatní poslední průchod opraví.

## misconception.unreached

Vrcholu, na který kořen nedosáhne, dominuje každý vrchol, nebo kořen; nemá vůbec žádný dominátor, protože k němu žádná cesta nevede.

## misconception.every-path

Dominance vyžaduje vyzkoušet každou cestu; rozhodne o ní odebrání jednoho vrcholu a jedno prohledávání, a Lengauer s Tarjanem nepotřebují ani to.
