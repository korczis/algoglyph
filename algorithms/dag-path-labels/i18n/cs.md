---
schema: algoglyph.i18n/v1
id: dag-path-labels
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:231f611fc786f0bc"
  summary: "sha256:6f12a92600f5ad60"
  explanation: "sha256:69326c5319431d0f"
  complexity: "sha256:325826c4e7a5dff3"
  exercise.last-label-only: "sha256:c2c6a4a0ecbfcace"
  exercise.in-listed-order: "sha256:6cb24b2a26359b3c"
  exercise.forget-the-cap: "sha256:d4587e328194a7a2"
  exercise.check-lies: "sha256:5696e44c9ee90554"
  precondition.labelled-graph-in-range: "sha256:2b915620a30316a2"
  property.acyclic-by-peeling: "sha256:b923a7d98f6b9f44"
  property.paths-by-pulling: "sha256:edd50c532730ce04"
  property.totals-add-up: "sha256:aa5af5e33438f54f"
  property.saturated-when-exceeded: "sha256:362142e75cee13be"
  property.order-matches-documented: "sha256:182df1eb872e57f5"
  property.path-counts-recount: "sha256:44929b04fc6d0f48"
  property.path-trace-replays: "sha256:ed515a53ed093da2"
  formal.scope: "sha256:7ce71a8fd1fa214d"
  param.edges: "sha256:6105ded5f324039b"
  param.source: "sha256:a6202e1f00bc0f6e"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:cd49bb770f95fd8b"
  steps: "sha256:c0f0844c305ee9a3"
  complexity-interpretation: "sha256:6ba4c88f9d8c01d6"
  experiment: "sha256:de006e1c69695ab8"
  teaching: "sha256:0624faf06a1934ee"
  accessibility: "sha256:f5f3c2b9707fed7c"
  objective.labels-of-a-path: "sha256:59d8eb1d6cff9cf6"
  objective.carry-in-order: "sha256:039bd60c5291268e"
  objective.every-path-question: "sha256:b2b5d695209b5c29"
  misconception.too-early: "sha256:a8ab8f0b4c881e34"
  misconception.last-label: "sha256:7283ed1fd90599af"
  misconception.parallel-edges: "sha256:390a33032204888f"
  misconception.any-cycle: "sha256:8dfe90a7a4b905d7"
---

## title

Cesty v DAG spočtené podle štítků, kterými projdou

## summary

Spočítá cesty ze zdroje do každého vrcholu orientovaného grafu, roztříděné podle toho, kterými štítky prošly. Každá hrana nese štítek: množinu až osmi příznaků zapsanou jako číslo od 0 do 255. Štítky cesty jsou sjednocením štítků jejích hran, takže pro každý vrchol je odpovědí krátký seznam dvojic [štítky, cesty]: kolik cest ze zdroje dorazí tak, že prošlo právě těmito příznaky. Otázka „prochází každá cesta do v příznakem 1?“ je pak otázkou, zda má každá položka seznamu u v nastavený bit 1.

## explanation

Každá hrana nese štítek: množinu až osmi příznaků zapsanou jako číslo od 0 do 255. Štítky cesty
jsou sjednocení štítků jejích hran, takže pro každý vrchol je odpovědí krátký seznam [štítky,
cesty]: kolik cest ze zdroje do něj dorazí právě s těmito příznaky. Otázka „prochází každá cesta do
v příznakem 1?“ se pak ptá, zda každá položka seznamu vrcholu v má bit 1.

Prohledávání do hloubky ze zdroje, které sleduje hrany každého vrcholu v pořadí, v jakém jsou
uvedeny, dá vrcholy dosažitelné ze zdroje v topologickém pořadí (opačném k pořadí, v němž se
dokončí). Hrana zpět do vrcholu, který je ještě na cestě prohledávání, uzavírá cyklus: pak do
vrcholu vede nekonečně mnoho cest, nic se nepočítá a `cycle` vypíše vrcholy cyklu v pořadí hran.
Jinak každý vrchol v tomto pořadí přenese svůj seznam po každé hraně, která z něj vede: štítky
každé položky spojí se štítkem hrany a její počet přičte k položce se stejnými štítky na druhém
konci. Zdroj začíná jednou cestou, tou prázdnou, bez štítků. Počet se zastaví na 2^53 − 1,
největším celém čísle, které čtenář v JavaScriptu jistě udrží přesně, a `saturated` říká, že
některý skutečný počet je větší. Vrcholy, které zdroj nedosáhne, mají prázdný seznam. Každý řádek
`events` je jeden vrchol zařazený do pořadí nebo jedna hrana, která přenesla seznam.

## complexity

O(n + m · 2^b), b ≤ 8 bitů štítku

## exercise.last-label-only

Spojujte štítky každé cesty tak, že vezmete jen štítek hrany místo sjednocení. Najděte vrchol referenčního grafu, jehož seznam se změní, a řekněte, která cesta zapomněla příznak.

## exercise.in-listed-order

Přenášejte počty v pořadí čísel vrcholů místo v topologickém pořadí. V tomto grafu se do vrcholu 2 dojde přes 3; najděte cesty, které se ztratí, protože 2 přenesl svůj počet dřív, než mu ho 3 poslal.

## exercise.forget-the-cap

Zvyšte strop na největší celé číslo, které Rhai udrží, takže se počty už nezastaví na 2^53 − 1. Spusťte případ saturating a přečtěte, co dostane čtenář v JavaScriptu pro poslední vrchol a proč to orákulum odmítne.

## exercise.check-lies

Znovu jen poslední štítek, s check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript odpověď stále odmítne.

## precondition.labelled-graph-in-range

vertices je celé číslo od 1 do 200, source je jeden z vrcholů a edges je seznam nejvýš 1000 trojic [from, to, label], oba konce v rozsahu 0 až vertices − 1 a štítek od 0 do 255; smyčky, opakované hrany, cykly a vrcholy, které zdroj nedosáhne, jsou dovoleny.

## property.acyclic-by-peeling

acyclic je true právě tehdy, když ze zdroje není dosažitelný žádný cyklus, což rozhodne odlupování dosažitelných vrcholů; nahlášený cyklus je složen z hran grafu a je dosažitelný

## property.paths-by-pulling

seznam každého vrcholu obsahuje pro každé sjednocení štítků počet cest ze zdroje s právě tímto sjednocením, jak ho dá přesný počet tažený zpětně (se stropem 2^53 − 1); prázdný tam, kam zdroj nedosáhne nebo kde je cyklus

## property.totals-add-up

total je počet všech cest ze zdroje do každého vrcholu bez ohledu na štítky, přesný a se stropem 2^53 − 1

## property.saturated-when-exceeded

saturated je true právě tehdy, když má některý vrchol víc než 2^53 − 1 cest s jedním sjednocením štítků

## property.order-matches-documented

order je opačné pořadí, v němž se dokončí prohledávání do hloubky ze zdroje, hrany každého vrcholu v pořadí vstupu; prázdné, když je dosažitelný cyklus

## property.path-counts-recount

vertices, edges, source, dosažené vrcholy, prozkoumané hrany a přenesené položky odpovídají nezávislému přepočtu

## property.path-trace-replays

události jsou běh krok za krokem: každý dosažený vrchol zařazený do pořadí, pak každá hrana ze zařazeného vrcholu, která přenese jeho seznam, v tomto pořadí

## formal.scope

Zralost Leanu: přeložené důkazy vlastností pro model grafu jako seznamu hran se štítky, opakované hrany zvlášť: štítky cesty jsou sjednocení štítků jejích hran, takže jednou prošlý příznak zůstává v každém jejím prodloužení; cesty každé délky jsou vyjmenovány explicitně a je dokázáno, že výčet obsahuje právě cesty ze zdroje; cesta kladné délky do v je cestou do počátku hrany vedoucí do v, prodlouženou o tuto hranu; a počet procházek délky k + 1 podle štítků se rovná součtu přes hrany do v z procházek délky k do jejich počátků, jejichž štítky spojené se štítkem hrany dají totéž sjednocení, což je krok, který balíček provede po každé hraně. Nedokázáno: že pořadí prohledávání do hloubky v balíčku je topologické, že na acyklickém grafu není žádná cesta tak dlouhá jako počet jeho vrcholů, ani nic o algorithm.rhai, orákulu v JavaScriptu nebo jádru v Rustu; Rhai je ověřováno shodou s orákulem, referenčními případy a rozbitými variantami.

## param.edges

orientované hrany [from, to, label], štítek 0 až 255

## param.source

vrchol, ze kterého začíná každá cesta

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Kontrola plánu musí vědět, že každá cesta k účinku projde čekací lhůtou a kvorem a že žádná
neprojde výsledkem, který nikdo nemohl posoudit. Sestavovací systém se ptá, které jeho cesty k cíli
projdou nedůvěryhodným krokem; revize protokolu se ptá, kolik cest ke stavu vynechá ověření. Každá
z těch otázek se týká všech cest grafu a značek, kterými projdou. Procházet cesty jednu po druhé je
beznadějné, protože jejich počet roste exponenciálně; spočítat je podle štítků, vrchol po vrcholu,
zodpoví každou takovou otázku jedním krátkým seznamem na vrchol.

## steps

1. Prohledávejte do hloubky ze zdroje a sledujte hrany každého vrcholu v pořadí, v jakém jsou uvedeny. Hrana zpět do vrcholu, který je ještě na cestě prohledávání, uzavírá cyklus: pojmenujte ho a skončete, protože by následovalo nekonečně mnoho cest.
2. Vezměte vrcholy v opačném pořadí, než v jakém se dokončí: topologické pořadí všeho, co zdroj dosáhne.
3. Dejte zdroji jednu cestu, tu prázdnou, bez štítků.
4. V tomto pořadí přeneste seznam každého vrcholu po každé hraně, která z něj vede: štítky každé položky spojené se štítkem hrany, její počet přičtený k položce se stejnými štítky na druhém konci.
5. Zastavte počet na 2^53 − 1 a řekněte to, aby čtenář v JavaScriptu dostal každé číslo přesně.

Seznam vrcholu je hotový, když na něj přijde řada, protože každá hrana do něj začíná ve vrcholu zařazeném dřív.

```math
c_v[S \cup \{l\}] \leftarrow c_v[S \cup \{l\}] + c_u[S]
```

Přes hranu z u do v se štítkem l přejde počet c cest se štítky S do položky, ke které je l připojen.

## complexity-interpretation

Prohledávání projde každou hranou z dosaženého vrcholu jednou, takže `edges_examined` se rovná
počtu hran, jejichž začátek zdroj dosáhne. Každá z těchto hran pak přenese jednu položku na každé
sjednocení štítků přítomné v jejím počátku, což počítá `carried`: m, když jsou všechny štítky 0, a
nejvýš 256 · m s osmi příznaky. Tabulka počtů zabere 256 čísel na dosažený vrchol. Počet cest může
růst jako 2^n, ale práce ne: nikdy nezávisí na tom, kolik cest existuje.

## experiment

1. Spusťte referenční graf a projděte stopu krok za krokem: nejdřív se zařadí vrcholy, pak každá hrana přenese seznam svého počátku.
2. Přečtěte seznam vrcholu 7. Které jeho cesty prošly příznakem 1 i 2 a kolik jich prošlo příznakem 4?
3. Odeberte hranu `[2, 8, 4]` a spusťte znovu: žádná cesta do 7 už neprojde příznakem 4. Rozhodněte jen ze seznamu, zda každá cesta do 7 prochází příznakem 1.
4. Spusťte případ `saturating`: do posledního vrcholu vede 2^56 cest a počet se zastaví na 2^53 − 1.
5. Spusťte rozbité varianty a přečtěte, které vlastnosti nezávislé orákulum u každé označí.

## teaching

Začněte malým grafem a tužkou: vypište každou cestu ze zdroje do vrcholu a zapište, kterými
příznaky prošla. Pak ukažte, že seznam ve vrcholu je přesně seznamy počátků jeho vstupních hran,
každý posunutý o štítek hrany: nic jiného tam dorazit nemůže, protože cesta do v končí hranou do v.
Proto záleží na pořadí; vrchol smí předat svůj seznam, až když mu ho doručila každá hrana, která do
něj vede, a topologické pořadí je právě pořadí, ve kterém to platí. Cyklus úvahu rozbije, protože
vrchol na něm by čekal sám na sebe, a vede do něj opravdu nekonečně mnoho cest.

## accessibility

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je zařazeno a kolik cest má
každý vrchol. Každý krok má popisek se zařazeným vrcholem nebo s hranou, která přenesla seznam, a
s počtem přenesených položek, takže čtečka obrazovky může běh sledovat krok za krokem. Posuvník
Krok se ovládá šipkami.

## objective.labels-of-a-path

Říct, co jsou štítky cesty (sjednocení štítků jejích hran), a přečíst pro vrchol, kolik cest do něj dorazí s každým sjednocením.

## objective.carry-in-order

Přenést počty po každé hraně v topologickém pořadí a vysvětlit, proč se pak každá cesta započítá právě jednou.

## objective.every-path-question

Rozhodnout otázku typu „prochází každá cesta do v štítkem 1?“ jen ze seznamu vrcholu v a pochopit, proč dosažitelný cyklus dělá počty nekonečnými.

## misconception.too-early

Vrchol lze zpracovat, jakmile do něj dorazí jedna hrana; musí počkat, až mu svůj počet přenese každá hrana, která do něj vede, což zaručí topologické pořadí.

## misconception.last-label

Štítky cesty jsou štítky její poslední hrany; jsou sjednocením přes všechny její hrany, takže jednou prošlý příznak zůstává.

## misconception.parallel-edges

Dvě hrany se stejnými konci jsou jedna cesta; každá hrana je svou vlastní cestou a s různými štítky padnou do různých položek.

## misconception.any-cycle

Cyklus kdekoli znemožní počítání; znemožní ho jen cyklus, který zdroj dosáhne, a ten, který nedosáhne, nic nemění.
