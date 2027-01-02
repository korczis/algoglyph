---
# Derived by `node scripts/i18n.mjs --write` from algorithms/importance-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/importance-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: importance-sampling
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Vzorkování podle důležitosti

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/importance-sampling?file=algorithms%2Fimportance-sampling%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Průměr přes jedno rozdělení, získaný losováním z jiného a vážením toho, co přijde.

## Proč na tom záleží

Vzácné chyby rádiového spoje, světlo, které v tmavé místnosti trefí malé okno, ztráty špatného roku: na čem
záleží, to se skoro nestává. Počítač to může nechat stávat často, když si zapíše, o kolik.

## Jak to funguje

Každá položka má hodnotu, váhu v rozdělení, na které se ptáme, `target`, a váhu v tom, ze kterého se losuje, `proposal`. Každé číslo z `uniforms` vylosuje položku podle proposal. Počítá se šancí v target dělenou šancí v proposal: co se losuje příliš často, platí méně, co příliš zřídka, platí více. Průměr z váhy krát hodnoty je `estimate`. `normalised` dělí součtem vah místo jejich počtem, což funguje, i když se součet target nezná. `effective` říká, za kolik losování o stejné váze tato stojí, a `error` je směrodatná chyba odhadu. `steps` drží pro každé losování položku, její hodnotu a váhu a dosavadní odhad.

### Krok za krokem

1. Zvol proposal, který umí dát vše co target a často dává to, na čem záleží.
2. Vylosuj podle něj položku.
3. Zvaž ji: její šance v target dělená její šancí v proposal.
4. Zprůměruj váhu krát hodnotu přes všechna losování.
5. Než výsledku uvěříš, podívej se na efektivní počet losování.

```math
w(x) = \frac{p(x)}{q(x)}, \qquad \hat{\mu} = \frac{1}{n} \sum_{k=1}^{n} w(x_k)\,f(x_k)
```

Váha w položky je její šance p v target lomeno její šance q v proposal. Odhad je průměr váhy krát
hodnoty f přes n losování.

## Předpoklady

- values je 1 až 1024 čísel v rozsahu ±1e6; target a proposal stejný počet od 0 do 1e9, ne všechna 0, a proposal je nad 0 všude, kde target.
- uniforms je 1 až 4096 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `proposal` | seznam čísel | `[1, 1, 1, 1]` | nejvýše 1024 položek | její váha v rozdělení, ze kterého se losuje; nad 0 všude, kde target |
| `target` | seznam čísel | `[50, 30, 18, 2]` | nejvýše 1024 položek | váha každé položky v rozdělení, na které se ptáme, 0 až 1e9, ne všechny 0; součet nemusí být 1 |
| `uniforms` | seznam čísel | `[0.1, 0.4, 0.6, 0.8, … 8 položek]` | nejvýše 4096 položek | jedno číslo od 0 těsně pod 1 pro každé losování, 1 až 4096 |
| `values` | seznam čísel | `[0, 0, 0, 1]` | nejvýše 1024 položek | hodnota každé položky, 1 až 1024 čísel v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `effective` | číslo |
| `error` | číslo |
| `estimate` | číslo |
| `normalised` | číslo |
| `steps` | seznam záznamů (entry, estimate, value, weight) |

## Složitost

**O(n · m) pro n losování z m položek chůzí po součtech; s tabulkou O(n + m)**

Losování stojí tolik co losování z proposal a jedno dělení navíc. Zisk je v počtu: při šanci tři ku sto
tisícům stojí jedno dobře umístěné losování asi za sedm tisíc prostých.

## Cíle učení

- Vysvětlit, proč je váha šance, na kterou se ptáme, dělená šancí, se kterou se losuje.
- Zvolit pro vzácný jev rozdělení, ze kterého losovat.
- Přečíst efektivní počet losování a říct, kdy varuje.

## Časté omyly

- Losování ze špatného rozdělení odpověď nevychýlí; váhy to přesně vrátí.
- Nejlepší rozdělení k losování není to, na které se ptáme.
- Malá směrodatná chyba není důkaz; když těžká losování ještě nepřišla, chyba o nich neví.

## Cvičení

- **weight-upside-down** · Obrať poměr ve váze, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Co se losuje příliš často, pak platí ještě víc.
- **check-lies** · Počítej v efektivním počtu každé losování za celé a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/importance-sampling) a spusť požadavek
níže. Poslední položka má 2 šance ze 100, ale všechny se losují stejně. V osmi losováních přijde dvakrát,
pokaždé s vahou 0,08, a odhad je 0,02: přesně jen šťastnou náhodou, protože každá položka přišla dvakrát.
Těch osm losování stojí za 5,36 losování o stejné váze.

```json input
{"values":[0,0,0,1],"target":[50,30,18,2],"proposal":[1,1,1,1],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3]}
```

## Co kontroluje nezávislé orákulum

- `drawn-by-the-proposal`: každé číslo vylosuje položku, na jejímž dílu úsečky leží
- `weighed-by-the-ratio`: každé losování má hodnotu své položky a počítá se její šancí v target dělenou šancí v proposal
- `figures-of-the-draws`: odhad po celou dobu i na konci, normalizovaný odhad, efektivní počet a chyba jsou ty, které losování dají

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, který dojde k položce, sečte losování a skončí u výsledných čísel stejně jako skript, a pro každý vstup, který skript přijme: že číslo od 0 do 1 vede k položce právě na jednom úseku, který je tak dlouhý, jakou má položka šanci v proposal; že výsledná čísla patří takto vybraným položkám a efektivní počet losování je nejvýš jejich počet; že při jakémkoli počtu nezávislých losování s těmito šancemi je odhad v průměru průměrem hodnoty přes target, ať je proposal jakýkoli, a jeho čtvercová chyba je v průměru chybou jednoho losování dělenou jejich počtem; že kde každé losování přidá totéž číslo, je to správná odpověď, a že proposal, který to dokáže, existuje právě tehdy, když jsou hodnoty, které target může dát, všechny nulové, všechny kladné, nebo všechny záporné; a že každý referenční případ má uvedené položky a čísla. Nic nedokazuje, že jsou zadaná čísla rovnoměrná a nezávislá, že se normalizovaný odhad blíží k pravdě, že je směrodatná chyba v průměru správná, cokoli o průběžných odhadech a o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Zjišťujte podíl leváků ve škole tak, že se zeptáte jen v kroužku, kde jich je plno. Ať žáci přijdou na to, co
o kroužku musí vědět, aby odpověď napravili, a proti čemu žádná náprava nepomůže: skupina, která v kroužku
není vůbec.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na losování s položkou, její hodnotou, vahou a dosavadním
odhadem, takže nic nezávisí na barvě. Posuvník kroků prochází losování šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"proposal":[1,1,1,1],"target":[50,30,18,2],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3],"values":[0,0,0,1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.importance-sampling) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/importance-sampling) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/importance-sampling?file=algorithms%2Fimportance-sampling%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"proposal":[1,1,1,1],"target":[50,30,18,2],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3],"values":[0,0,0,1]}' \| just capabilities invoke algoglyph.importance-sampling -` |
| HTTP | `POST /capabilities/algoglyph.importance-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_importance-sampling` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:88050df934b8136d3b5c66ceadc5df55472ba495cd849ea6cffeebc6a7ce1da3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/importance-sampling/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:8a585338aa94d1f8244174621258b954de869564ec7ff2ee3eb830dcb89e1e60` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
