---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rejection-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/rejection-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rejection-sampling
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Zamítací metoda

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/rejection-sampling?file=algorithms%2Frejection-sampling%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Šipky házené rovnoměrně do obdélníku, z nichž zůstanou jen ty pod křivkou: jejich místa křivku kopírují.

## Proč na tom záleží

Křivku lze často spočítat v kterémkoli místě a víc se o ní neví: žádná inverze, ani její plocha. Kdo z ní
přesto chce losovat přesně, hází rovnoměrné body do obdélníku kolem ní a nechá si ty správné.

## Jak to funguje

Křivka vede po rovných úsecích přes `heights`, stejně daleko od sebe od `low` do `high`, a obdélník nad ní je vysoký `bound`. Každý pokus vezme dvě z `uniforms`. První dá místo `x`, druhé výšku `y` v obdélníku. Je-li `y` pod křivkou v tom místě, místo je vylosované, jinak se pokus zahodí. Vysoké části křivky si nechají mnoho pokusů a nízké málo, přesně v žádaném poměru. Plocha pod křivkou nemusí být 1. `steps` drží každý pokus s výškou křivky v něm, `drawn` ponechaná místa a `chance` díl obdélníku pod křivkou, což je šance pokusu, že zůstane.

### Krok za krokem

1. Dej kolem křivky obdélník, vysoký jako její nejvyšší bod nebo vyšší.
2. Vezmi jedno číslo pro místo a jedno pro výšku v obdélníku.
3. Je-li výška pod křivkou v tom místě, místo je vylosované.
4. Není-li, pokus zahoď a vezmi dvě nová čísla.

## Předpoklady

- heights je 2 až 1024 čísel od 0 do 1e6, ne všechna 0 a žádné nad bound, které je nejvýš 1e7.
- low je pod high aspoň o 0,001 a obě jsou v rozsahu ±1e6.
- uniforms je sudý počet, nejvýš 8192 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `bound` | číslo | `2` |  | výška obdélníku, ne menší než kterákoli z výšek, nejvýš 1e7 |
| `heights` | seznam čísel | `[0, 2, 1]` | nejvýše 1024 položek | výšky křivky, stejně daleko od sebe od low do high, 2 až 1024 čísel od 0 do 1e6, ne všechna 0 |
| `high` | číslo | `4` |  | kde končí, nad low a v rozsahu ±1e6 |
| `low` | číslo | `0` |  | kde křivka začíná, v rozsahu ±1e6 |
| `uniforms` | seznam čísel | `[0.25, 0.25, 0.125, 0.75, … 10 položek]` | nejvýše 8192 položek | dvě čísla od 0 těsně pod 1 na každý pokus, sudý počet, nejvýš 8192 |

## Výstup

| Pole | Typ |
|---|---|
| `chance` | číslo |
| `drawn` | seznam čísel |
| `steps` | seznam záznamů (kept, top, x, y) |

## Složitost

**O(1) na pokus a v průměru tolik pokusů na hodnotu, kolikrát je plocha obdélníku větší než plocha pod křivkou**

Pokus stojí dvě čísla a jeden pohled na křivku. Kolik pokusů hodnota potřebuje, je věc náhody; v průměru
tolik, kolikrát je plocha obdélníku větší než plocha pod křivkou.

## Cíle učení

- Vysvětlit, proč ponechaná místa kopírují křivku.
- Ze dvou ploch odvodit, kolik pokusů hodnota stojí.
- Říct, co se stane, když křivka obdélník přeroste.

## Časté omyly

- Zahozené pokusy nejsou chyba, která kazí výsledek; ponechané hodnoty jsou losované přesně podle křivky.
- Plocha pod křivkou nemusí být 1; počítá se jen její tvar.
- Vyšší obdélník není bezpečnější, jakmile křivku kryje; jen stojí víc pokusů.

## Cvičení

- **keep-everything** · Nech si každý pokus, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Hodnoty jsou pak stejně rovnoměrné jako čísla.
- **check-lies** · Losuj místo každého pokusu, ať zůstal, nebo ne, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/rejection-sampling) a spusť požadavek
níže, křivku, která vystoupá na 2 a klesne na 1, v obdélníku vysokém 2. Z pěti pokusů jsou první, třetí a
čtvrtý pod křivkou a vylosují 1, 2 a 3. Křivka vyplní 0,625 obdélníku. Nastav `bound` na 4 a zůstane jen
první.

```json input
{"heights":[0,2,1],"bound":2,"low":0,"high":4,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

## Co kontroluje nezávislé orákulum

- `tries-spread-over-the-box`: každý pokus leží v obdélníku tam, kam ho dají jeho dvě čísla
- `kept-only-under-the-curve`: pokus zůstane, když leží pod křivkou, a jen tehdy
- `drawn-are-the-kept`: vylosované hodnoty jsou místa ponechaných pokusů, popořadě
- `chance-is-the-area`: chance je díl obdélníku, který leží pod křivkou

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro obdélník rozřezaný na sloupce stejně pravděpodobných buněk, že z každého sloupce zůstane přesně tolik buněk, jak vysoká tam křivka je, pokud ji obdélník kryje, že přes všechny sloupce jich zůstane tolik, kolik jich leží pod křivkou, že kde křivka obdélník přerůstá, zůstane jich méně, než žádá, a pro křivky z rovných úseků nad zlomky, že každý referenční případ ponechá uvedené pokusy a má uvedené hodnoty. Nic nedokazuje krok od buněk ke spojité křivce, cokoli o zdroji čísel a o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakreslete na čtverečkovaný papír kopec, dvěma kostkami losujte čtverečky a nechte si hody pod kopcem.
Ponechané spočítejte po sloupcích vedle kopce. Pak ať třída z ponechaného dílu odhadne plochu kopce.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na pokus s místem, výškou, výškou křivky a tím, zda zůstal, a
obrázek odlišuje ponechané od zahozených plnou a prázdnou značkou, takže nic nezávisí na barvě. Posuvník kroků
prochází pokusy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"bound":2,"heights":[0,2,1],"high":4,"low":0,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rejection-sampling) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/rejection-sampling) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/rejection-sampling?file=algorithms%2Frejection-sampling%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"bound":2,"heights":[0,2,1],"high":4,"low":0,"uniforms":[0.25,0.25,0.125,0.75,0.5,0.875,0.75,0.5,0.875,0.875]}' \| just capabilities invoke algoglyph.rejection-sampling -` |
| HTTP | `POST /capabilities/algoglyph.rejection-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rejection-sampling` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:4c22e4f5248d4f106b0baf63d23ed360f9a87b3d45a9e9cbfc8b9a49f71a4c3b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/rejection-sampling/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:fce0452d1ff15469c8cb4cebe8826d3772df9e459867a9867c6b0229fc1023fc` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
