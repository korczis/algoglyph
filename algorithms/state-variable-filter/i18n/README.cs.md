---
# Derived by `node scripts/i18n.mjs --write` from algorithms/state-variable-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/state-variable-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: state-variable-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Stavový filtr (SVF)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/state-variable-filter?file=algorithms%2Fstate-variable-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Hluboké, střední a vysoké tóny zvuku naráz, ze dvou integrátorů ve smyčce.

## Proč na tom záleží

Filtr, na který se nesahá, jde postavit mnoha způsoby. Ten, na který se hraje jako na nástroj, musí udržet
rovnováhu, i když se na něm mění všechno. Dva integrátory ve smyčce to dokážou.

## Jak to funguje

První integrátor pohání to, co ze vzorku zbude po odečtení `low` a `damping` krát `band`: ten zbytek je `high`. První integrátor dává `band` a pohání druhý, který dává `low`. Oba sčítají podle lichoběžníkového pravidla, půl kroku z minula a půl kroku teď, takže se smyčka pro `high` řeší jednou za vzorek. `pulls` říká, jak silně jsou integrátory poháněny: tangens pí krát žádaná frekvence děleno vzorkovací, 1 pro čtvrtinu vzorkovací. Jedna hodnota platí pro celý zvuk, nebo je pro každý vzorek jedna a filtr se pohybuje. `damping` je jedna lomeno rezonancí. `steps` drží tři výstupy, frekvenci jako díl vzorkovací a energii, kterou oba integrátory potom drží.

### Krok za krokem

1. Uber ze vzorku to, co už oba integrátory přinášejí; vyděl, a co zbude, je high.
2. Půl kroku prvního integrátoru s high dá band.
3. Půl kroku druhého integrátoru s band dá low.
4. Dej oběma integrátorům druhou polovinu kroku.

```math
h = \frac{x - (g + R)\,s_1 - s_2}{1 + g\,(g + R)}, \qquad b = s_1 + g\,h, \qquad l = s_2 + g\,b
```

High, h, je vzorek minus to, co přinášejí integrátory s₁ a s₂, děleno tím, co smyčka vrátí hned; g je
pull a R tlumení. Band, b, a low, l, jsou vždy integrátor a půl kroku.

```math
s_1 \leftarrow b + g\,h, \qquad s_2 \leftarrow l + g\,b
```

Druhá polovina kroku přivede každý integrátor na hodnotu pro další vzorek.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- pulls je jedno číslo od 0 do 1000 nebo jedno pro každý vzorek a damping je od 0 do 10.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `damping` | číslo | `0.5` | od 0, do 10 | jedna lomeno rezonancí, 0 až 10; 1,414 nemá vrchol, 0 zní navždy |
| `pulls` | seznam čísel | `[0.5]` | nejvýše 4096 položek | tan(pí · frekvence / vzorkovací), 0 až 1000: jedna hodnota, nebo jedna pro každý vzorek |
| `samples` | seznam čísel | `[4, 0, 0, 0, … 8 položek]` | nejvýše 4096 položek | zvuk, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (band, energy, high, low, n, share) |

## Složitost

**O(n) pro n vzorků, s pamětí na dvě čísla**

Šest součinů a jedno dělení na vzorek, a to za tři filtry naráz. Tangens je potřeba, jen když se frekvence
změní.

## Cíle učení

- Pojmenovat výstup každého integrátoru a to, co zbývá na třetí.
- Říct, co tlumení dělá na frekvenci filtru.
- Vysvětlit, proč se filtr smí pohnout v každém vzorku.

## Časté omyly

- Tři výstupy nedají zvuk prostým součtem; prostřední se počítá krát tlumení.
- Větší rezonance frekvenci neposune; zvedne vrchol, který tam stojí.
- Pull není frekvence; je to tangens jejího úhlu a u poloviny vzorkovací nemá mez.

## Cvičení

- **one-half-forgotten** · Ať první integrátor zapomene půl svého kroku, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Lichoběžníkové pravidlo je pryč a filtr je rozladěný.
- **check-lies** · Tvrď, že integrátory nic nedrží, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/state-variable-filter) a spusť požadavek
níže, lupnutí o síle 4 na čtvrtině vzorkovací. Všechny tři výstupy začínají na 1,3333, každý má třetinu
lupnutí. Nastav `damping` na 0: energie je po každém vzorku 32 a smyčka se nikdy neuklidní.

```json input
{"samples":[4,0,0,0],"pulls":[1],"damping":1}
```

## Co kontroluje nezávislé orákulum

- `three-parts-of-the-loop`: low, band a high jsou to, co dají dva lichoběžníkové součty ve smyčce, a díl vzorkovací je úhel daný hodnotou pulls
- `integrator-energy-accounted`: držená energie je energie obou integrátorů a při tichém vstupu neroste

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky a pro každý pull a damping, které nejsou pod nulou, že high, damping krát band a low dají dohromady vzorek, že tyto tři vztahy nemají jiné řešení, že smyčka dává v každém vzorku signálu právě tyto výstupy, že se energie obou integrátorů za vzorek změní o čtyřikrát pull krát to, co přinese vstup, bez toho, co vezme tlumení, že proto v tichu nikdy neroste, ať pull mezi vzorky skáče jakkoli, že se vstupem a damping nad nulou vzroste nejvýš o pull krát čtverec vzorku děleno damping a že každý referenční případ má uvedené výstupy. Nic nedokazuje, které frekvence projdou a jak silně, že pull je tangens frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Zavěste závaží na pružinu. Jeho poloha je low, rychlost band a síla, která zbývá, high. Ať třída řekne, co je
tlumení a co udělá tužší pružina.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se třemi výstupy a energií, a obrázek má pro každý
výstup pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"damping":0.5,"pulls":[0.5],"samples":[4,0,0,0,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.state-variable-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/state-variable-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/state-variable-filter?file=algorithms%2Fstate-variable-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"damping":0.5,"pulls":[0.5],"samples":[4,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.state-variable-filter -` |
| HTTP | `POST /capabilities/algoglyph.state-variable-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_state-variable-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:909911db1bbd5fb3ba24dbc9fbaad66c93fd289f05caea6d1f0331bc22db1046` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/state-variable-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5a3230514fc85f6b23548f6c6ebe4c9689dbb66006b5cffaa07bbc6392825e2d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
