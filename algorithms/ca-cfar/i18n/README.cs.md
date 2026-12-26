---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ca-cfar (i18n/*.md, algorithm.rhai, contract.json), algorithms/ca-cfar/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ca-cfar
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Detekce CFAR s průměrem okolí

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ca-cfar?file=algorithms%2Fca-cfar%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde, co vyčnívá ze šumu neznámé a proměnlivé síly, s předem zvoleným podílem planých poplachů.

## Proč na tom záleží

Kdo číhá na signály, slyší většinou šum a nikdy neví předem, jak bude silný. Pevný práh potřebuje někoho, kdo
ho pořád nastavuje. Tenhle se nastaví sám, na každé frekvenci a v každé chvíli, podle toho, co je slyšet hned vedle.

## Jak to funguje

Každý výkon se porovná se svými sousedy. `guard` buněk po obou stranách se vynechá, protože cíl do nich přesahuje; `train` buněk za nimi se zprůměruje a dá šum toho místa. Průměr se vynásobí činitelem a je z něj práh. V šumu s exponenciálně rozděleným výkonem propustí činitel `m · (rate ^ (-1 / m) - 1)` pro `m` sousedů klidnou buňku s pravděpodobností `false_alarm`, ať je šum jakkoli silný. U kraje je sousedů méně a činitel se bere pro tolik, kolik jich je. `steps` drží pro každou buňku průměr `noise`, počet `cells` v něm, práh `threshold` a zda je buňka zásah (`hit`); `hits` zásahy vypisuje.

### Krok za krokem

1. U buňky vynech ochranné buňky po obou stranách.
2. Zprůměruj výkony sousedů za nimi.
3. Vynásob činitelem pro jejich počet a žádaný podíl planých poplachů.
4. Buňka je zásah, když je její výkon výš.

## Předpoklady

- powers je 2 až 4096 čísel od 0 do 1e12.
- guard je celé číslo od 0 do 64 a výkonů je aspoň 2 · guard + 2, train je celé číslo od 1 do 32.
- false_alarm je od 1e-9 do 0,5.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `false_alarm` | číslo | `0.05` | od 1e-9, do 0.5 | podíl klidných buněk, který smí projít, 1e-9 až 0,5 |
| `guard` | celé číslo | `1` | od 0, do 64 | vynechané buňky po každé straně, 0 až 64; výkonů musí být aspoň dvakrát tolik a dva navíc |
| `powers` | seznam čísel | `[1, 2, 1, 1, … 10 položek]` | nejvýše 4096 položek | výkon v každé buňce, 2 až 4096 hodnot od 0 do 1e12, ne v decibelech |
| `train` | celé číslo | `2` | od 1, do 32 | průměrované buňky po každé straně za ochranným pásmem, 1 až 32 |

## Výstup

| Pole | Typ |
|---|---|
| `hits` | seznam celých čísel |
| `steps` | seznam záznamů (cells, hit, n, noise, threshold) |

## Složitost

**O(n · t) pro n buněk s t sousedy po každé straně; O(n) s průběžnými součty**

Skript sčítá sousedy každé buňky znovu, což pokaždé stojí jejich počet, ale nenechá hromadit zaokrouhlení.
S průběžným součtem všech výkonů je každý průměr rozdíl a počet sousedů nestojí nic.

## Cíle učení

- Vysvětlit, proč je práh násobkem šumu, a ne pevnou úrovní.
- Říct, k čemu jsou ochranné buňky.
- Posoudit, jak počet sousedů vyměňuje klidný práh za ostrý zrak.

## Časté omyly

- Stálý podíl planých poplachů není nulový; je zvolený a zásahy ho dodrží.
- Podíl nalezených cílů stálý není; klesá s jejich silou.
- Víc sousedů nepomůže vždy; kde se šum mění, vypovídají o jiném místě.

## Cvičení

- **no-guard** · Nech sousedy začínat hned vedle buňky, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Okraj samotného cíle se teď počítá za šum.
- **check-lies** · Tvrď, že se nic nenašlo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/ca-cfar) a spusť požadavek níže. Pátá buňka
má 40 nad prahem 6,69 a je jediný zásah. Buňka s 3 vedle ní zásah není. Nastav `guard` na 0: cíl se pořád
najde, ale šum kolem jeho sousedů teď vychází na 11 a víc.

```json input
{"powers":[1,2,1,1,40,3,1,2,1,1],"guard":1,"train":2,"false_alarm":0.05}
```

## Co kontroluje nezávislé orákulum

- `threshold-from-the-neighbours`: každý práh je činitel pro žádaný podíl krát průměr buněk za ochranným pásmem
- `hits-above-the-threshold`: zásahy jsou právě buňky, jejichž výkon je nad prahem, popořadě

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že vynásobení všech výkonů jedním číslem vynásobí jím i každý práh, že pro kladné číslo jsou pak zásahy tytéž buňky, že práh buňky nezávisí na jejím vlastním výkonu a že každý referenční případ má činitele splňující zákon o podílu a uvedené prahy a zásahy. Nic nedokazuje samotný zákon o podílu, který je tvrzením o pravděpodobnosti šumu, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Dejte třídě vytištěnou řadu čísel s jedním velkým a dvě takové řady z míst s různým šumem. Ať najdou jednu
úroveň, která odhalí obě. Žádná není; pak se zeptejte, čím ji nahradit.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na buňku se šumem, počtem sousedů, prahem a tím, zda je to zásah,
takže nic nezávisí na barvě. Posuvník kroků prochází buňky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"false_alarm":0.05,"guard":1,"powers":[1,2,1,1,40,3,1,2,1,1],"train":2}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ca-cfar) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ca-cfar) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ca-cfar?file=algorithms%2Fca-cfar%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"false_alarm":0.05,"guard":1,"powers":[1,2,1,1,40,3,1,2,1,1],"train":2}' \| just capabilities invoke algoglyph.ca-cfar -` |
| HTTP | `POST /capabilities/algoglyph.ca-cfar/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ca-cfar` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:b70f9f2a47dd040e18c2fbabbd8665ad95449b3ead2ce456cd0681d75938c626` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ca-cfar/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:caf9a4aea68f3ae459b957dbd1dc051ef702dc0b8de94182b09b59a5e8a7d02c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
