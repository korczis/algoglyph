---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dag-path-labels (i18n/*.md, algorithm.rhai, contract.json), algorithms/dag-path-labels/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dag-path-labels
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Cesty v DAG spočtené podle štítků, kterými projdou

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dag-path-labels?file=algorithms%2Fdag-path-labels%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Spočítá cesty ze zdroje do každého vrcholu orientovaného grafu, roztříděné podle toho, kterými štítky prošly. Každá hrana nese štítek: množinu až osmi příznaků zapsanou jako číslo od 0 do 255. Štítky cesty jsou sjednocením štítků jejích hran, takže pro každý vrchol je odpovědí krátký seznam dvojic [štítky, cesty]: kolik cest ze zdroje dorazí tak, že prošlo právě těmito příznaky. Otázka „prochází každá cesta do v příznakem 1?“ je pak otázkou, zda má každá položka seznamu u v nastavený bit 1.

## Proč na tom záleží

Kontrola plánu musí vědět, že každá cesta k účinku projde čekací lhůtou a kvorem a že žádná
neprojde výsledkem, který nikdo nemohl posoudit. Sestavovací systém se ptá, které jeho cesty k cíli
projdou nedůvěryhodným krokem; revize protokolu se ptá, kolik cest ke stavu vynechá ověření. Každá
z těch otázek se týká všech cest grafu a značek, kterými projdou. Procházet cesty jednu po druhé je
beznadějné, protože jejich počet roste exponenciálně; spočítat je podle štítků, vrchol po vrcholu,
zodpoví každou takovou otázku jedním krátkým seznamem na vrchol.

## Jak to funguje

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

### Krok za krokem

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

## Předpoklady

- vertices je celé číslo od 1 do 200, source je jeden z vrcholů a edges je seznam nejvýš 1000 trojic [from, to, label], oba konce v rozsahu 0 až vertices − 1 a štítek od 0 do 255; smyčky, opakované hrany, cykly a vrcholy, které zdroj nedosáhne, jsou dovoleny.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1,0], [1,2,0], [2,3,0], [2,4,1], … 12 položek]` | nejvýše 1000 položek | orientované hrany [from, to, label], štítek 0 až 255 |
| `source` | celé číslo | `0` | od 0, do 199 | vrchol, ze kterého začíná každá cesta |
| `vertices` | celé číslo | `9` | od 1, do 200 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `acyclic` | ano, nebo ne |
| `carried` | celé číslo |
| `cycle` | seznam celých čísel |
| `edges` | celé číslo |
| `edges_examined` | celé číslo |
| `events` | [undefined] |
| `order` | seznam celých čísel |
| `paths` | [array] |
| `reachable` | celé číslo |
| `saturated` | ano, nebo ne |
| `source` | celé číslo |
| `total` | seznam celých čísel |
| `vertices` | celé číslo |

## Složitost

**O(n + m · 2^b), b ≤ 8 bitů štítku**

Prohledávání projde každou hranou z dosaženého vrcholu jednou, takže `edges_examined` se rovná
počtu hran, jejichž začátek zdroj dosáhne. Každá z těchto hran pak přenese jednu položku na každé
sjednocení štítků přítomné v jejím počátku, což počítá `carried`: m, když jsou všechny štítky 0, a
nejvýš 256 · m s osmi příznaky. Tabulka počtů zabere 256 čísel na dosažený vrchol. Počet cest může
růst jako 2^n, ale práce ne: nikdy nezávisí na tom, kolik cest existuje.

## Cíle učení

- Říct, co jsou štítky cesty (sjednocení štítků jejích hran), a přečíst pro vrchol, kolik cest do něj dorazí s každým sjednocením.
- Přenést počty po každé hraně v topologickém pořadí a vysvětlit, proč se pak každá cesta započítá právě jednou.
- Rozhodnout otázku typu „prochází každá cesta do v štítkem 1?“ jen ze seznamu vrcholu v a pochopit, proč dosažitelný cyklus dělá počty nekonečnými.

## Časté omyly

- Vrchol lze zpracovat, jakmile do něj dorazí jedna hrana; musí počkat, až mu svůj počet přenese každá hrana, která do něj vede, což zaručí topologické pořadí.
- Štítky cesty jsou štítky její poslední hrany; jsou sjednocením přes všechny její hrany, takže jednou prošlý příznak zůstává.
- Dvě hrany se stejnými konci jsou jedna cesta; každá hrana je svou vlastní cestou a s různými štítky padnou do různých položek.
- Cyklus kdekoli znemožní počítání; znemožní ho jen cyklus, který zdroj dosáhne, a ten, který nedosáhne, nic nemění.

## Cvičení

- **last-label-only** · Spojujte štítky každé cesty tak, že vezmete jen štítek hrany místo sjednocení. Najděte vrchol referenčního grafu, jehož seznam se změní, a řekněte, která cesta zapomněla příznak.
- **in-listed-order** · Přenášejte počty v pořadí čísel vrcholů místo v topologickém pořadí. V tomto grafu se do vrcholu 2 dojde přes 3; najděte cesty, které se ztratí, protože 2 přenesl svůj počet dřív, než mu ho 3 poslal.
- **forget-the-cap** · Zvyšte strop na největší celé číslo, které Rhai udrží, takže se počty už nezastaví na 2^53 − 1. Spusťte případ saturating a přečtěte, co dostane čtenář v JavaScriptu pro poslední vrchol a proč to orákulum odmítne.
- **check-lies** · Znovu jen poslední štítek, s check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript odpověď stále odmítne.

## Experiment

1. Spusťte referenční graf a projděte stopu krok za krokem: nejdřív se zařadí vrcholy, pak každá hrana přenese seznam svého počátku.
2. Přečtěte seznam vrcholu 7. Které jeho cesty prošly příznakem 1 i 2 a kolik jich prošlo příznakem 4?
3. Odeberte hranu `[2, 8, 4]` a spusťte znovu: žádná cesta do 7 už neprojde příznakem 4. Rozhodněte jen ze seznamu, zda každá cesta do 7 prochází příznakem 1.
4. Spusťte případ `saturating`: do posledního vrcholu vede 2^56 cest a počet se zastaví na 2^53 − 1.
5. Spusťte rozbité varianty a přečtěte, které vlastnosti nezávislé orákulum u každé označí.

## Co kontroluje nezávislé orákulum

- `acyclic-by-peeling`: acyclic je true právě tehdy, když ze zdroje není dosažitelný žádný cyklus, což rozhodne odlupování dosažitelných vrcholů; nahlášený cyklus je složen z hran grafu a je dosažitelný
- `paths-by-pulling`: seznam každého vrcholu obsahuje pro každé sjednocení štítků počet cest ze zdroje s právě tímto sjednocením, jak ho dá přesný počet tažený zpětně (se stropem 2^53 − 1); prázdný tam, kam zdroj nedosáhne nebo kde je cyklus
- `totals-add-up`: total je počet všech cest ze zdroje do každého vrcholu bez ohledu na štítky, přesný a se stropem 2^53 − 1
- `saturated-when-exceeded`: saturated je true právě tehdy, když má některý vrchol víc než 2^53 − 1 cest s jedním sjednocením štítků
- `order-matches-documented`: order je opačné pořadí, v němž se dokončí prohledávání do hloubky ze zdroje, hrany každého vrcholu v pořadí vstupu; prázdné, když je dosažitelný cyklus
- `path-counts-recount`: vertices, edges, source, dosažené vrcholy, prozkoumané hrany a přenesené položky odpovídají nezávislému přepočtu
- `path-trace-replays`: události jsou běh krok za krokem: každý dosažený vrchol zařazený do pořadí, pak každá hrana ze zařazeného vrcholu, která přenese jeho seznam, v tomto pořadí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost Leanu: přeložené důkazy vlastností pro model grafu jako seznamu hran se štítky, opakované hrany zvlášť: štítky cesty jsou sjednocení štítků jejích hran, takže jednou prošlý příznak zůstává v každém jejím prodloužení; cesty každé délky jsou vyjmenovány explicitně a je dokázáno, že výčet obsahuje právě cesty ze zdroje; cesta kladné délky do v je cestou do počátku hrany vedoucí do v, prodlouženou o tuto hranu; a počet procházek délky k + 1 podle štítků se rovná součtu přes hrany do v z procházek délky k do jejich počátků, jejichž štítky spojené se štítkem hrany dají totéž sjednocení, což je krok, který balíček provede po každé hraně. Nedokázáno: že pořadí prohledávání do hloubky v balíčku je topologické, že na acyklickém grafu není žádná cesta tak dlouhá jako počet jeho vrcholů, ani nic o algorithm.rhai, orákulu v JavaScriptu nebo jádru v Rustu; Rhai je ověřováno shodou s orákulem, referenčními případy a rozbitými variantami.

## Poznámky pro výuku

Začněte malým grafem a tužkou: vypište každou cestu ze zdroje do vrcholu a zapište, kterými
příznaky prošla. Pak ukažte, že seznam ve vrcholu je přesně seznamy počátků jeho vstupních hran,
každý posunutý o štítek hrany: nic jiného tam dorazit nemůže, protože cesta do v končí hranou do v.
Proto záleží na pořadí; vrchol smí předat svůj seznam, až když mu ho doručila každá hrana, která do
něj vede, a topologické pořadí je právě pořadí, ve kterém to platí. Cyklus úvahu rozbije, protože
vrchol na něm by čekal sám na sebe, a vede do něj opravdu nekonečně mnoho cest.

## Přístupnost

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je zařazeno a kolik cest má
každý vrchol. Každý krok má popisek se zařazeným vrcholem nebo s hranou, která přenesla seznam, a
s počtem přenesených položek, takže čtečka obrazovky může běh sledovat krok za krokem. Posuvník
Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1,0],[1,2,0],[2,3,0],[2,4,1],[2,8,4],[3,8,0],[4,5,0],[4,6,0],[5,6,2],[6,7,0],[5,8,0],[8,7,0]],"source":0,"vertices":9}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-path-labels) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dag-path-labels) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dag-path-labels?file=algorithms%2Fdag-path-labels%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1,0],[1,2,0],[2,3,0],[2,4,1],[2,8,4],[3,8,0],[4,5,0],[4,6,0],[5,6,2],[6,7,0],[5,8,0],[8,7,0]],"source":0,"vertices":9}' \| just capabilities invoke algoglyph.dag-path-labels -` |
| HTTP | `POST /capabilities/algoglyph.dag-path-labels/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dag-path-labels` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:a1f1dced060eafc5209d1bf22fea25abaf91dcd8d204cd208d7a73846a6080fa` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dag-path-labels/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:bd5f8ef8deb33dd86c111ef2561f546650c0d91a902ec0cae239571dec0b04b0` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
