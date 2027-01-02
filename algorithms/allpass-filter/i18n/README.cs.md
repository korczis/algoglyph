---
# Derived by `node scripts/i18n.mjs --write` from algorithms/allpass-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/allpass-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: allpass-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Fázovací filtr (all-pass)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/allpass-filter?file=algorithms%2Fallpass-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Každá frekvence projde tak hlasitá, jak přišla, ale ne ve stejnou chvíli.

## Proč na tom záleží

Většina filtrů se posuzuje podle toho, co uberou. Tenhle neubere nic. Hodí se tam, kde záleží na tom, kdy co
dorazí: zahustit ozvěnu, srovnat dva reproduktory, napravit rozmazání v kabelu.

## Jak to funguje

Linka o `delay` vzorcích drží, co se do ní vložilo. U každého vzorku se vezme její konec; dopředu se vloží vzorek a `gain` krát ten konec a ven jde konec minus `gain` krát to, co se právě vložilo. Obě použití `gain` se v síle každé frekvence navzájem zruší a zbude jen posun v čase, který na frekvenci závisí. Z jednoho lupnutí je řada lupnutí, která slábnou a mají dohromady jeho energii. `steps` drží pro každý vzorek konec linky, vložené a hodnotu, která jde ven; `held` je energie, která je ještě v lince na cestě, část, která přišla a zatím neodešla.

### Krok za krokem

1. Vezmi, co stojí na konci linky.
2. Vlož vzorek a gain krát ten konec.
3. Vydej konec minus gain krát to, co se právě vložilo.

```math
u_n = x_n + g\,u_{n-D}, \qquad y_n = u_{n-D} - g\,u_n
```

Vkládá se u, tedy vzorek plus gain krát konec linky, který se vložil před D vzorky. Ven jde y, tedy ten
konec minus gain krát u.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- gain je od -0,999 do 0,999 a delay celé číslo od 1 do 1024.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `delay` | celé číslo | `2` | od 1, do 1024 | délka linky ve vzorcích, 1 až 1024 |
| `gain` | číslo | `0.5` | od -0.999, do 0.999 | kolik z konce linky se vrací, -0,999 až 0,999; 0 je prosté zpoždění |
| `samples` | seznam čísel | `[16, 0, 0, 0, … 8 položek]` | nejvýše 4096 položek | signál, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `held` | číslo |
| `steps` | seznam záznamů (end, fed, n, value) |

## Složitost

**O(n) pro n vzorků, v paměti na jednu zpožďovací linku**

Dva součiny a dva součty na vzorek, ať je linka jakkoli dlouhá. Se zpožděním roste jen paměť.

## Cíle učení

- Vysvětlit, jak může filtr změnit zvuk a nezměnit sílu žádné frekvence.
- Zapsat, co se stane z jednoho lupnutí.
- Přečíst z gain a zpoždění, které frekvence dorazí nejpozději.

## Časté omyly

- Není to filtr, který nic nedělá; lupnutí rozmaže a ucho to slyší.
- Zpoždění linky není zpoždění zvuku; na některých frekvencích je několikrát delší, na jiných kratší.
- Smíchaný se zvukem, ze kterého vznikl, síly mění; z toho součtu jsou zářezy phaseru.

## Cvičení

- **one-gain-only** · Vynech druhé použití gain, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zbude hřebenový filtr a ten energii vyrábí.
- **check-lies** · Tvrď, že v lince nic není, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/allpass-filter) a spusť požadavek níže,
jedno lupnutí o síle 16 linkou dvou vzorků s gain jedna polovina. Hodnoty jsou -8, 0, 12, 0, 6, 0, 3, 0. Jejich
čtverce dají 253 z 256, které přišly, a `held` říká, kde jsou zbylé 3.

```json input
{"samples":[16,0,0,0,0,0,0,0],"gain":0.5,"delay":2}
```

## Co kontroluje nezávislé orákulum

- `sum-of-the-clicks`: každá hodnota je součet známých odpovědí na vzorky před ní
- `no-energy-lost`: energie, která přišla, je energie, která odešla, a energie držená

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že pro každý signál, gain a délku linky je energie, která přišla, a energie linky na začátku totéž co energie, která odešla, a energie linky na konci, přičemž energie linky se počítá krát jedna minus čtverec gain, že sama smyčka od prázdné linky splňuje v každém vzorku rekurenci mezi vstupem a výstupem, že cvaknutí vyjde hned a pak jednou za každou délku linky v uvedené velikosti, že ticho zeslabí linku za každou její délku o gain a že každý referenční případ má uvedené hodnoty. Nic nedokazuje sílu ani zpoždění jedné frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Ať třída hodnoty lupnutí ručně umocní a sečte. Součet se blíží k 256 a nikdy ho nepřekročí. Pak se zeptejte,
co po každém kroku chybí, a porovnejte to s obsahem linky.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co opouští linku, co se vkládá a co jde ven,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"delay":2,"gain":0.5,"samples":[16,0,0,0,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/allpass-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/allpass-filter?file=algorithms%2Fallpass-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"delay":2,"gain":0.5,"samples":[16,0,0,0,0,0,0,0]}' \| just capabilities invoke algoglyph.allpass-filter -` |
| HTTP | `POST /capabilities/algoglyph.allpass-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_allpass-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:7115b18ac5d8fa7e10d2e5ee105716eb2cdb08524836a1d461199dbe5f962f57` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/allpass-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c382e64eb30a79590c5b6e3a5c36dc4722f2cf1c55dcec99697df24a3aa6e621` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
