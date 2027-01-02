---
# Derived by `node scripts/i18n.mjs --write` from algorithms/goertzel-algorithm (i18n/*.md, algorithm.rhai, contract.json), algorithms/goertzel-algorithm/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: goertzel-algorithm
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Goertzelův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm?file=algorithms%2Fgoertzel-algorithm%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Kolik jedné frekvence obsahuje blok vzorků, bez celé Fourierovy transformace: přes vzorky běží dvoučlenná rekurze a její poslední dvě hodnoty dají |X(ω)|².

## Proč na tom záleží

Telefonní ústředna naslouchá tónům klávesnice a rádio otevře umlčovač, když uslyší nízký tón
volajícího. Oba potřebují z každého bloku vzorků jediné číslo: kolik je v něm právě této frekvence.
Rychlá Fourierova transformace by odpověděla na stovky otázek, které nikdo nepoložil. Tato rekurze
odpoví na jednu, s pamětí na dvě čísla a jedním násobením na vzorek, takže běží i tam, kde na víc
není místo.

## Jak to funguje

Pro ω = 2π·`frequency`/`sample_rate` a c = 2·cos ω stojí každý vzorek jedno násobení: s[n] = x[n] + c·s[n−1] − s[n−2], z klidu. Po posledním je `power` = s₁² + s₂² − c·s₁·s₂, což je |Σ x[n]·e^(−jωn)|² přesně na této frekvenci, ať leží na binu transformace bloku, nebo mezi dvěma. `amplitude` = 2·√power/N je výška sinusovky na této frekvenci a `share` = 2·power/(N·Σx²) část energie bloku, kterou nese: 1 pro samotnou sinusovku přes celé periody. `steps` drží každé s[n]. Kosinus se počítá zde z řady po přesné redukci rozsahu, jen čtyřmi aritmetickými operacemi, takže každý stroj dostane stejné bity.

### Krok za krokem

1. Převeď dotazovanou frekvenci na radiány na vzorek a vezmi dvojnásobek kosinu, c.
2. Začni z klidu: `s₁ = s₂ = 0`.
3. Pro každý vzorek spočítej z posledních dvou hodnot další `s`, pak přesuň `s₁` do `s₂` a `s` do `s₁`.
4. Po posledním přečti z posledních dvou `power`, kvadrát velikosti transformace.
5. Přeškáluj: `amplitude` je výška tónu, `share` jeho část energie.

```math
\omega = \frac{2 \pi f}{f_s}, \qquad c = 2 \cos \omega, \qquad s_n = x_n + c\,s_{n-1} - s_{n-2}
```

Z hledané frekvence f je úhel ω na vzorek a c je dvojnásobek jeho kosinu. Každá nová hodnota rekurze je
vzorek plus c krát poslední hodnota minus ta před ní.

```math
\lvert X(\omega) \rvert^2 = s_1^2 + s_2^2 - c\,s_1 s_2
```

Kvadrát velikosti transformace na ω dají samy poslední dvě hodnoty: jejich druhé mocniny minus c krát
jejich součin.

```math
A = \frac{2 \sqrt{P}}{N}, \qquad S = \frac{2 P}{N \sum_n x_n^2}
```

S výkonem P a N vzorky je A výška tónu (`amplitude`) a S podíl energie bloku, který tón nese (`share`).

## Předpoklady

- samples je seznam 2 až 512 čísel v mezích ±1e6, deklarovaných mezích balíčku.
- sample_rate je číslo od 1 do 1e9 a frequency číslo od 1e-6 do méně než poloviny vzorkovací frekvence.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `frequency` | číslo | `1000` | od 0.000001, do 500000000 | dotazovaná frekvence v Hz, nad 0 a pod polovinou vzorkovací frekvence |
| `sample_rate` | číslo | `8000` | od 1, do 1000000000 | vzorků za sekundu |
| `samples` | seznam čísel | `[0, 7, 10, 7, … 16 položek]` | nejvýše 512 položek | blok, 2 až 512 hodnot v mezích ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `amplitude` | číslo |
| `coefficient` | číslo |
| `power` | číslo |
| `share` | číslo |
| `steps` | seznam záznamů (n, s, x) |

## Složitost

**O(N) pro jednu frekvenci, jedno násobení na vzorek**

Jedna frekvence stojí jedno násobení na vzorek a čtyři na konci a paměť s délkou bloku neroste.
Dotaz na K frekvencí stojí K-krát tolik, takže rychlá transformace vyhrává, jakmile K překročí malý
násobek logaritmu délky bloku. Ani délka bloku není zadarmo: určuje, jak blízko mohou dva tóny ležet,
aby se ještě daly rozlišit.

## Cíle učení

- Přečíst druhou mocninu velikosti transformace na jedné frekvenci z rekurze o dvou hodnotách.
- Předpovědět, co rekurze odpoví, když dotazovaná frekvence leží mimo tón, na binu i mezi dvěma.
- Rozhodnout podle počtu žádaných frekvencí, zda stojí méně rekurze, nebo rychlá transformace.

## Časté omyly

- Dotazovaná frekvence nemusí být binem bloku; rekurze odpoví na kteroukoli frekvenci pod polovinou vzorkovací.
- Hodnota, kterou rekurze nese, není okamžitý výkon; kolísá a roste s blokem a výkon dají až poslední dvě hodnoty dohromady.
- Delší blok neslyší jen lépe, slyší také úžeji; tón kousek vedle dotazované frekvence se v něm ztratí.

## Cvičení

- **forgotten-cross-term** · Vynech z výkonu součin posledních dvou hodnot, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Samotná rekurze je stále správně.
- **check-lies** · Stejný výkon bez součinu a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm) a spusť
požadavek níže: vzorky obsahují dvě periody tónu na osmině vzorkovací frekvence a `share` je blízko 1.
Změň `frequency` na 1500, o jeden bin dál, a podíl klesne na nic. Pak zkus 1250, mezi nimi, a přečti
odpověď, přestože tam žádný bin neleží.

```json input
{"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7],"sample_rate":8000,"frequency":1000}
```

## Co kontroluje nezávislé orákulum

- `power-is-the-transform`: power je |Σ x[n]·e^(−jωn)|², sečtené podle definice sinem a kosinem hostitele
- `coefficient-is-twice-the-cosine`: coefficient je 2·cos ω
- `readings-follow-from-power`: amplitude je 2·√power/N a share je 2·power/(N·Σx²), 0 pro prázdný blok
- `steps-are-the-recursion`: na každý vzorek připadá jeden krok, v pořadí, každé s[n] = x[n] + c·s[n−1] − s[n−2] z klidu, a poslední dva dají výkon

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad každým komutativním okruhem, že výkon přečtený z posledních dvou hodnot rekurze je transformace vzorků na této jedné frekvenci krát transformace na frekvenci opačné, což je pro reálné vzorky druhá mocnina její velikosti, pro každý seznam vzorků a bez ohledu na to, zda je frekvence binem; a že každý referenční případ má uvedený výkon. Nic nedokazuje, že dvojnásobek kosinu je součet obou otočení, což je známá analýza, nic o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Zeptej se studentů, co rekurze udělá s tónem na své vlastní frekvenci, než ji spustí: je to rezonátor
beze ztrát, takže roste s každou periodou. Rozbité cvičení vynechá součin posledních dvou hodnot;
rekurze zůstane nedotčená, a přesto odpověď nově závisí na tom, kde v periodě blok končí. Řekni
nahlas, co dokazuje soubor v Leanu: totožnost mezi posledními dvěma hodnotami a transformací, pro
každý seznam vzorků, v přesné aritmetice; o zaokrouhlování neříká nic.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se vzorkem a hodnotou rekurze, takže růst se
čte jako čísla, nejen jako čára. `power`, `amplitude` a `share` ve výsledku jsou jednotlivé hodnoty,
které čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"frequency":1000,"sample_rate":8000,"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.goertzel-algorithm) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/goertzel-algorithm) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm?file=algorithms%2Fgoertzel-algorithm%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"frequency":1000,"sample_rate":8000,"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7]}' \| just capabilities invoke algoglyph.goertzel-algorithm -` |
| HTTP | `POST /capabilities/algoglyph.goertzel-algorithm/invoke` (`just capabilities http`) |
| MCP | `algoglyph_goertzel-algorithm` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:a94f865414682592113b24db83b2852a41a5945779b3b9e853a1b7ae2112f75f` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/goertzel-algorithm/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:37f931ef9cfa2552126f783aa64869b89eb6256ca64fbf22f5999ef7de1809ee` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
