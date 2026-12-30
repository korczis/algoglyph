---
# Derived by `node scripts/i18n.mjs --write` from algorithms/metropolis-hastings (i18n/*.md, algorithm.rhai, contract.json), algorithms/metropolis-hastings/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: metropolis-hastings
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Metropolisův–Hastingsův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings?file=algorithms%2Fmetropolis-hastings%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Procházka, která se na každém kroku ptá, zda jít, nebo zůstat, a tak navštíví každé místo tolikrát, kolik váží.

## Proč na tom záleží

Fyzici chtěli průměr přes všechna rozložení částic v krabici. Je jich příliš mnoho na to, aby se prošla, a většina
skoro nenastává. Procházka, která dává přednost pravděpodobným právě o tolik, o kolik pravděpodobnější jsou, mění
průměr přes všechna v průměr podél cesty.

## Jak to funguje

Stavy stojí v kruhu, každý se svou vahou ve `weights`; součet vah nemusí být 1. Krok vezme dvě z `uniforms`. První navrhne souseda: pravého, je-li pod `right`, jinak levého. Pak procházka porovná dva toky: váhu zde krát šanci navrhnout tento krok a váhu tam krát šanci navrhnout cestu zpět. Je-li tok zpět větší, krok se udělá. Není-li, udělá se s podílem obou jako šancí `chance`, o čemž rozhodne druhé číslo. Neudělaný krok se počítá jako další návštěva zde. `steps` drží každý návrh s jeho šancí a s tím, zda se udělal, `visits`, kolikrát procházka po kroku stála na každém stavu, a `moves`, kolik kroků se udělalo.

### Krok za krokem

1. Prvním číslem navrhni souseda.
2. Spočítej tok tam, váhu zde krát šanci ho navrhnout, a tok zpět.
3. Je-li tok zpět aspoň tak velký, jdi. Jinak jdi, když je druhé číslo pod podílem obou.
4. Započítej stav, na kterém procházka je, ať se pohnula, nebo ne.

```math
\alpha = \min \left( 1, \frac{w_j q_{ji}}{w_i q_{ij}} \right)
```

Šance α přejít ze stavu i k sousedovi j je tok zpět lomeno tok tam, nejvýše však jedna. Tok je váha w
stavu krát šance q navrhnout z něj ten druhý.

## Předpoklady

- weights je 2 až 1024 čísel, každé 0 nebo od 1e-6 do 1e6, a start je stav s vahou nad 0.
- right je od 0,01 do 0,99.
- uniforms je sudý počet, nejvýš 8192 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `right` | číslo | `0.5` | od 0.01, do 0.99 | šance navrhnout pravého souseda, 0,01 až 0,99; jinak je to levý |
| `start` | celé číslo | `0` | od 0, do 1023 | stav, na kterém procházka začíná, počítáno od 0; jeho váha je nad 0 |
| `uniforms` | seznam čísel | `[0.25, 0.5, 0.25, 0.75, … 12 položek]` | nejvýše 8192 položek | dvě čísla od 0 těsně pod 1 na každý krok, sudý počet, nejvýš 8192 |
| `weights` | seznam čísel | `[1, 2, 4, 1]` | nejvýše 1024 položek | váha každého stavu po kruhu, 2 až 1024 čísel, každé 0 nebo od 1e-6 do 1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `moves` | celé číslo |
| `steps` | seznam záznamů (chance, from, taken, to) |
| `visits` | seznam celých čísel |

## Složitost

**O(1) na krok; kolik kroků stačí, záleží na vahách a předem se to neví**

Krok stojí dva pohledy na váhy, ať je stavů kolikkoli. Počet kroků je jiná věc: roste s dobou, za kterou
procházka přejde z jedné těžké oblasti do druhé, a ta může být velmi dlouhá.

## Cíle učení

- Spočítat šanci kroku ze dvou vah a dvou šancí návrhu.
- Vysvětlit, proč se i neudělaný krok počítá jako návštěva.
- Poznat z procházky, zda je nejdelší krok příliš krátký, nebo příliš dlouhý.

## Časté omyly

- Procházka nevyleze na vrchol, aby tam zůstala; dolů jde tak často, jak žádají váhy.
- Návštěvy nejsou nezávislé losy; sousední kroky se podobají, takže mnoho kroků vydá za málo losů.
- Vysoký podíl udělaných kroků sám dobrým znamením není; příliš krátké kroky se udělají skoro všechny a nikam nevedou.

## Cvičení

- **forget-the-way-back** · Vynech z porovnání cestu zpět a ber jen váhy. Spusť to s tlakem doprava a přečti, kterou vlastnost nezávislé orákulum jmenuje. Je to pravidlo z roku 1953, které platí, jen když jsou obě cesty stejně pravděpodobné.
- **check-lies** · Počítej jen udělané kroky a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings) a spusť požadavek níže,
kruh s vahami 1, 2, 4 a 1. První dva kroky jdou do kopce a udělají se. Třetí chce z váhy 4 dolů na 1, má šanci
0,25 a jeho číslo 0,5 ho odmítne. Po šesti krocích jsou návštěvy 0, 3, 3 a 0. Nastav `right` na 0,75 a sleduj, jak
se šance změní, ačkoli váhy ne.

```json input
{"weights":[1,2,4,1],"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125]}
```

## Co kontroluje nezávislé orákulum

- `proposals-to-a-neighbour`: každý krok vychází odtud, kde minulý skončil, a navrhuje souseda, kterého určí jeho první číslo
- `chance-from-the-weights`: krok má šanci, která ho vyrovná s cestou zpět, a rozhoduje jeho druhé číslo
- `visits-count-every-step`: visits počítá stav po každém kroku, udělaném i neudělaném, a moves udělané kroky

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, každý kruh, všechny váhy ne menší než 0 a každou šanci navrhnout pravého souseda, že ze dvou toků propuštěných šancí jde přesně tolik jedním směrem jako druhým, totiž menší z obou, že jeden krok samotné procházky, sečtený přes všechny dvojice rovnoměrně rozložených čísel mřížky, kterou každá šance dělí, nechá chodce rozestavené na kruhu podle vah, že takové mřížky má každý kruh, že procházka, která může navrhnout oba směry, nikdy nepřijde do stavu s vahou 0, a že každý referenční případ projde uvedenými stavy s uvedenými šancemi. Nic nedokazuje, že procházka z jednoho začátku k vahám dojde nebo jak dlouho jí to potrvá, že váhy zachovají čísla losovaná jinak, cokoli o počtech návštěv, o zaokrouhlování a o procházce na obrázku ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Postavte do kruhu židle a na každou jeden až šest bonbonů. Žák chodí podle mince a kostky: nahoru vždy, dolů jen
když to kostka dovolí. Ať třída zapisuje, kde po každém hodu stojí, a porovná to s bonbony.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na krok s tím, odkud, kam, s jakou šancí a zda se udělal, a `visits`
jako seznam čísel, takže nic nezávisí na barvě. Posuvník kroků prochází kroky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125],"weights":[1,2,4,1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.metropolis-hastings) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/metropolis-hastings) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings?file=algorithms%2Fmetropolis-hastings%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125],"weights":[1,2,4,1]}' \| just capabilities invoke algoglyph.metropolis-hastings -` |
| HTTP | `POST /capabilities/algoglyph.metropolis-hastings/invoke` (`just capabilities http`) |
| MCP | `algoglyph_metropolis-hastings` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:ec23e1f6260b05438a30f14eab825df8b091d63807722650290f8cf98a3d4e82` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/metropolis-hastings/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:56370a2f4cf8cf3e00d21e09301940772ea31eff6a5c1b7afdc883d2d510a8ed` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
