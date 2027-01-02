---
# Derived by `node scripts/i18n.mjs --write` from algorithms/digital-pll (i18n/*.md, algorithm.rhai, contract.json), algorithms/digital-pll/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: digital-pll
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Digitální fázový závěs

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/digital-pll?file=algorithms%2Fdigital-pll%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Oscilátor, který se sám zamkne na tón: porovná svou fázi s fází každého vzorku, o část rozdílu se pootočí a o menší část změní svou frekvenci.

## Proč na tom záleží

Stereofonní stanice ukrývá mezi vším, co vysílá, tichý tón na 19 kHz. Přijímač musí v každém okamžiku
znát jeho fázi, protože rozdíl levého a pravého kanálu jede na dvojnásobku jeho frekvence a přečíst ho
lze jen nosnou, která jde s ním v kroku. Tón jen odfiltrovat nestačí: třásl by jím šum. Smyčka, která
drží v kroku vlastní oscilátor, šum zprůměruje a krátkou mezeru překlene.

## Jak to funguje

Vzorek (`i`, `q`) se otočí zpět o fázi oscilátoru a úhel, který zbude, je chyba v otáčkách od −1/2 do 1/2. Oscilátor se pak posune o svou frekvenci a o `kp` krát chybu a sama frekvence vzroste o `ki` krát chybu. První oprava odstraní chybu fáze, druhá chybu frekvence: tón stálé frekvence skončí bez jakékoli chyby. Smyčka je stabilní pro `ki` nad 0, `kp` pod 2 a 2·`kp` + `ki` pod 4; `damping` = `kp`/(2·√`ki`) říká, jestli se cestou rozkývá: stane se to pod 1 − √`ki`/2. `frequency` je, co našla, v Hz, a `settled`, kolik posledních vzorků mělo chybu do setiny otáčky. `steps` drží fázi, chybu a frekvenci při každém vzorku před jeho opravou. Vzorek nulové délky nemá úhel a nic neopravuje.

### Krok za krokem

1. Otoč vzorek zpět o fázi oscilátoru; úhel, který zbude, je `error` v otáčkách.
2. Nech frekvenci vzít jeho díl `ki`.
3. Posuň fázi o frekvenci a pootoč ji o díl `kp` té chyby.
4. Drž fázi do půl otáčky od nuly.
5. Po posledním vzorku přečti nalezenou `frequency` a kolik vzorků už je smyčka ustálená (`settled`).

```math
f_n = f_{n-1} + k_i e_n, \qquad \varphi_{n+1} = \varphi_n + f_n + k_p e_n
```

Frekvence f vezme z chyby e díl `ki`. Fáze φ se pak posune o novou frekvenci a o díl `kp` téže chyby.

## Předpoklady

- i a q jsou stejně dlouhé a drží 1 až 512 čísel v mezích ±1e6.
- kp je nad 0 a pod 2, ki nad 0 a 2·kp + ki pod 4.
- sample_rate je číslo od 1 do 1e9 a start leží na obě strany nejvýše v jeho polovině.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `i` | seznam čísel | `[0, -0.8, -0.96, -0.352, … 10 položek]` | nejvýše 512 položek | soufázová složka každého vzorku, 1 až 512 hodnot v mezích ±1e6 |
| `ki` | číslo | `0.25` | od 0.000001, do 3.999 | kolik z chyby vezme frekvence |
| `kp` | číslo | `0.7` | od 0.001, do 1.999 | kolik z chyby vezme najednou fáze |
| `q` | seznam čísel | `[1, 0.6, -0.28, -0.936, … 10 položek]` | nejvýše 512 položek | kvadraturní složka, jedna hodnota ke každé soufázové |
| `sample_rate` | číslo | `8000` | od 1, do 1000000000 | vzorků za sekundu |
| `start` | číslo | `0` | od -500000000, do 500000000 | frekvence oscilátoru na začátku, v Hz, nejvýše polovina vzorkovací frekvence na obě strany |

## Výstup

| Pole | Typ |
|---|---|
| `damping` | číslo |
| `frequency` | číslo |
| `settled` | celé číslo |
| `steps` | seznam záznamů (error, frequency, n, phase) |

## Složitost

**O(1) na vzorek, jeden sinus a kosinus, jeden arkus tangens a několik násobení, a dvě čísla uchovaná mezi vzorky**

Vzorek stojí sinus, kosinus a arkus tangens, které přijímač bere z tabulky nebo krátké řady, a drží se
dvě čísla. Drahá není aritmetika, ale pořadí: smyčku nejde rozdělit na bloky běžící vedle sebe, protože
každý vzorek se otáčí o to, co našel předchozí.

## Cíle učení

- Vysvětlit, proč smyčka s jednou opravou za tónem jiné frekvence zůstává pozadu a se dvěma ne.
- Zvolit vlastní frekvenci smyčky mezi rychlým chycením a klidnou fází.
- Poznat z tlumení, jestli smyčka přestřelí.

## Časté omyly

- Stálý rozdíl frekvence v této smyčce nenechá žádnou chybu fáze; druhý zisk chybu sčítá, dokud nějaká zbývá.
- Větší zisk není lepší smyčka; chytí rychleji a pustí do fáze víc šumu.
- Chyba se zdaleka prostě nezmenšuje; přetéká kolem kruhu a smyčka nejdřív proklouzne o celé otáčky.

## Cvičení

- **one-gain-only** · Vyndej opravu frekvence, jako by stačilo otáčet fázi za tónem, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Chyba se ustálí na konstantě a nuly nikdy nedosáhne.
- **check-lies** · Stejná smyčka s jedním ziskem a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/digital-pll) a spusť požadavek níže,
čtvrt otáčky na vzorek a oba zisky rovné 1. První `error` je čtvrt otáčky, poslední jsou nulové. Pak
nastav `ki` na 0.1 a sleduj, o kolik déle chyba mizí.

```json input
{"i":[1,0,-1,0,1,0,-1,0],"q":[0,1,0,-1,0,1,0,-1],"sample_rate":8000,"kp":1,"ki":1,"start":0}
```

## Co kontroluje nezávislé orákulum

- `errors-are-the-angle-left`: na každý vzorek připadá jeden krok, v pořadí, a jeho chyba je úhel vzorku bez fáze oscilátoru, kratší cestou kolem
- `phases-follow-the-gains`: fáze i frekvence při každém vzorku jsou ty, které má smyčka běžící jen na úhlech od hostitele
- `frequency-is-the-sum-of-errors`: nalezená frekvence je start a k němu ki krát součet všech chyb
- `damping-and-settling`: tlumení je kp děleno dvojnásobkem odmocniny z ki a settled počítá poslední vzorky, jejichž chyba je do setiny otáčky

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model v přesných zlomcích, kde vzorek zastupuje úhel, pod kterým stojí: že ať přijdou jakékoli vzorky, fáze zůstane v mezích půl otáčky, každá chyba také, a frekvence je počáteční frekvence plus druhý zisk krát součet chyb; že vzorky nulové délky nechají frekvenci být; že počet ustálených vzorků je délka poslední řady chyb do setiny otáčky; že s každou dvojicí zisků, kterou skript přijme, dovede rekurze bez přetékání chybu ustáleného tónu k nule a frekvenci k frekvenci tónu z jakéhokoli začátku, přičemž druhá mocnina chyby klesá s každým vzorkem aspoň o pevný podíl; že smyčka s přetékáním dělá totéž z každého začátku, jehož první dvě chyby jsou dost malé, a mez je uvedena; že jediný stav v klidu je nulová chyba při frekvenci tónu; že oba zisky rovné 1 odstraní každou chybu za dva vzorky; a že každý referenční případ má přesně uvedenou poslední chybu a frekvenci, kterou smyčka v tom vzorku drží před opravou. Nic nedokazuje, že smyčka chytí tón z větší dálky, že sinus, kosinus a arkus tangens skriptu dají ten úhel, cokoli o šumu nebo zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Přirovnej smyčku k chůzi vedle kamaráda: srovnat místo je první oprava, srovnat krok druhá. Zeptej se, co
se stane s někým, kdo srovnává jen místo; rozbité cvičení je právě ten chodec, pořád stejně pozadu. Pak
nech studenty hledat nejvzdálenější tón, který smyčka ještě chytí. Řekni nahlas, že soubor v Leanu
dokazuje, jak se smyčka chová blízko zamčení, ne že se tam dostane.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s fází, chybou a frekvencí, takže přiblížení se čte
jako zmenšující se čísla. `frequency`, `damping` a `settled` jsou jednotlivé hodnoty, které čtečka
obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"i":[0,-0.8,-0.96,-0.352,0.5376,0.99712,0.658944,-0.2063872,-0.90660864,-0.881543168],"ki":0.25,"kp":0.7,"q":[1,0.6,-0.28,-0.936,-0.8432,-0.07584,0.752192,0.9784704,0.42197248,-0.472103424],"sample_rate":8000,"start":0}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.digital-pll) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/digital-pll) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/digital-pll?file=algorithms%2Fdigital-pll%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"i":[0,-0.8,-0.96,-0.352,0.5376,0.99712,0.658944,-0.2063872,-0.90660864,-0.881543168],"ki":0.25,"kp":0.7,"q":[1,0.6,-0.28,-0.936,-0.8432,-0.07584,0.752192,0.9784704,0.42197248,-0.472103424],"sample_rate":8000,"start":0}' \| just capabilities invoke algoglyph.digital-pll -` |
| HTTP | `POST /capabilities/algoglyph.digital-pll/invoke` (`just capabilities http`) |
| MCP | `algoglyph_digital-pll` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:92da86aa45b5fc47ee52daa50b743e15f5e2d7b9ec495ba374bddcdbad80e623` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/digital-pll/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:20a0a04fd971ba72c1e33065d5a802d589bdb87cfcd6a32f186abb2466954899` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
