---
schema: algoglyph.i18n/v1
id: goertzel-algorithm
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:f06d3176932289f9"
  summary: "sha256:17ac887b70f3cfb8"
  explanation: "sha256:0cf191d92ee52b89"
  complexity: "sha256:515296b04234540c"
  exercise.forgotten-cross-term: "sha256:6f5251b375b290dd"
  exercise.check-lies: "sha256:972a42296bf779da"
  precondition.block-of-samples: "sha256:218b12711fc4a0bd"
  precondition.frequency-below-nyquist: "sha256:d165326ed0308ba8"
  property.power-is-the-transform: "sha256:dd296e43cee9a9e2"
  property.coefficient-is-twice-the-cosine: "sha256:2cd0878cb33064e7"
  property.readings-follow-from-power: "sha256:88a635ca0034eca4"
  property.steps-are-the-recursion: "sha256:ada068668b9e41e5"
  formal.scope: "sha256:b5fae6b805928db0"
  param.frequency: "sha256:c05a7fbe533646de"
  param.sample_rate: "sha256:f96f4c9d0b0cd276"
  param.samples: "sha256:0d7650988889e2ba"
  motivation: "sha256:0645bde303cb7429"
  steps: "sha256:19bc30deaa30845c"
  complexity-interpretation: "sha256:be71b97e7a6090ba"
  experiment: "sha256:e65b2346bf58c418"
  teaching: "sha256:544d2520fa490a70"
  accessibility: "sha256:1a642435a44739da"
  objective.last-two-values: "sha256:18029edcee05ccef"
  objective.off-the-tone: "sha256:af03e64ee400407f"
  objective.one-or-many: "sha256:5c45f00c2fada694"
  misconception.must-be-a-bin: "sha256:213a33f40bb3a656"
  misconception.state-is-power: "sha256:1079c5083faae989"
  misconception.longer-is-better: "sha256:e59ef29dd4ec8c68"
---

## title

Goertzelův algoritmus

## summary

Kolik jedné frekvence obsahuje blok vzorků, bez celé Fourierovy transformace: přes vzorky běží dvoučlenná rekurze a její poslední dvě hodnoty dají |X(ω)|².

## explanation

Pro ω = 2π·`frequency`/`sample_rate` a c = 2·cos ω stojí každý vzorek jedno násobení: s[n] = x[n] + c·s[n−1] − s[n−2], z klidu. Po posledním je `power` = s₁² + s₂² − c·s₁·s₂, což je |Σ x[n]·e^(−jωn)|² přesně na této frekvenci, ať leží na binu transformace bloku, nebo mezi dvěma. `amplitude` = 2·√power/N je výška sinusovky na této frekvenci a `share` = 2·power/(N·Σx²) část energie bloku, kterou nese: 1 pro samotnou sinusovku přes celé periody. `steps` drží každé s[n]. Kosinus se počítá zde z řady po přesné redukci rozsahu, jen čtyřmi aritmetickými operacemi, takže každý stroj dostane stejné bity.

## complexity

O(N) pro jednu frekvenci, jedno násobení na vzorek

## exercise.forgotten-cross-term

Vynech z výkonu součin posledních dvou hodnot, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Samotná rekurze je stále správně.

## exercise.check-lies

Stejný výkon bez součinu a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.block-of-samples

samples je seznam 2 až 512 čísel v mezích ±1e6, deklarovaných mezích balíčku.

## precondition.frequency-below-nyquist

sample_rate je číslo od 1 do 1e9 a frequency číslo od 1e-6 do méně než poloviny vzorkovací frekvence.

## property.power-is-the-transform

power je |Σ x[n]·e^(−jωn)|², sečtené podle definice sinem a kosinem hostitele

## property.coefficient-is-twice-the-cosine

coefficient je 2·cos ω

## property.readings-follow-from-power

amplitude je 2·√power/N a share je 2·power/(N·Σx²), 0 pro prázdný blok

## property.steps-are-the-recursion

na každý vzorek připadá jeden krok, v pořadí, každé s[n] = x[n] + c·s[n−1] − s[n−2] z klidu, a poslední dva dají výkon

## formal.scope

Lean dokazuje pro vlastní model nad každým komutativním okruhem, že výkon přečtený z posledních dvou hodnot rekurze je transformace vzorků na této jedné frekvenci krát transformace na frekvenci opačné, což je pro reálné vzorky druhá mocnina její velikosti, pro každý seznam vzorků a bez ohledu na to, zda je frekvence binem; a že každý referenční případ má uvedený výkon. Nic nedokazuje, že dvojnásobek kosinu je součet obou otočení, což je známá analýza, nic o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

blok, 2 až 512 hodnot v mezích ±1e6

## param.sample_rate

vzorků za sekundu

## param.frequency

dotazovaná frekvence v Hz, nad 0 a pod polovinou vzorkovací frekvence

## motivation

Telefonní ústředna naslouchá tónům klávesnice a rádio otevře umlčovač, když uslyší nízký tón
volajícího. Oba potřebují z každého bloku vzorků jediné číslo: kolik je v něm právě této frekvence.
Rychlá Fourierova transformace by odpověděla na stovky otázek, které nikdo nepoložil. Tato rekurze
odpoví na jednu, s pamětí na dvě čísla a jedním násobením na vzorek, takže běží i tam, kde na víc
není místo.

## steps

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

## complexity-interpretation

Jedna frekvence stojí jedno násobení na vzorek a čtyři na konci a paměť s délkou bloku neroste.
Dotaz na K frekvencí stojí K-krát tolik, takže rychlá transformace vyhrává, jakmile K překročí malý
násobek logaritmu délky bloku. Ani délka bloku není zadarmo: určuje, jak blízko mohou dva tóny ležet,
aby se ještě daly rozlišit.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/goertzel-algorithm) a spusť
požadavek níže: vzorky obsahují dvě periody tónu na osmině vzorkovací frekvence a `share` je blízko 1.
Změň `frequency` na 1500, o jeden bin dál, a podíl klesne na nic. Pak zkus 1250, mezi nimi, a přečti
odpověď, přestože tam žádný bin neleží.

```json input
{"samples":[0,7,10,7,0,-7,-10,-7,0,7,10,7,0,-7,-10,-7],"sample_rate":8000,"frequency":1000}
```

## teaching

Zeptej se studentů, co rekurze udělá s tónem na své vlastní frekvenci, než ji spustí: je to rezonátor
beze ztrát, takže roste s každou periodou. Rozbité cvičení vynechá součin posledních dvou hodnot;
rekurze zůstane nedotčená, a přesto odpověď nově závisí na tom, kde v periodě blok končí. Řekni
nahlas, co dokazuje soubor v Leanu: totožnost mezi posledními dvěma hodnotami a transformací, pro
každý seznam vzorků, v přesné aritmetice; o zaokrouhlování neříká nic.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se vzorkem a hodnotou rekurze, takže růst se
čte jako čísla, nejen jako čára. `power`, `amplitude` a `share` ve výsledku jsou jednotlivé hodnoty,
které čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## objective.last-two-values

Přečíst druhou mocninu velikosti transformace na jedné frekvenci z rekurze o dvou hodnotách.

## objective.off-the-tone

Předpovědět, co rekurze odpoví, když dotazovaná frekvence leží mimo tón, na binu i mezi dvěma.

## objective.one-or-many

Rozhodnout podle počtu žádaných frekvencí, zda stojí méně rekurze, nebo rychlá transformace.

## misconception.must-be-a-bin

Dotazovaná frekvence nemusí být binem bloku; rekurze odpoví na kteroukoli frekvenci pod polovinou vzorkovací.

## misconception.state-is-power

Hodnota, kterou rekurze nese, není okamžitý výkon; kolísá a roste s blokem a výkon dají až poslední dvě hodnoty dohromady.

## misconception.longer-is-better

Delší blok neslyší jen lépe, slyší také úžeji; tón kousek vedle dotazované frekvence se v něm ztratí.
