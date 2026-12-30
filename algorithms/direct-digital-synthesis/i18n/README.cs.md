---
# Derived by `node scripts/i18n.mjs --write` from algorithms/direct-digital-synthesis (i18n/*.md, algorithm.rhai, contract.json), algorithms/direct-digital-synthesis/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: direct-digital-synthesis
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Přímá digitální syntéza

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis?file=algorithms%2Fdirect-digital-synthesis%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Laditelná sinusovka jen z celých čísel: registr fáze roste při každém vzorku o stejné slovo a jednou za cyklus přeteče a jeho horní bity vyhledají sinus v tabulce.

## Proč na tom záleží

Chceš-li přesunout rádiový kanál do středu pásma, potřebuješ sinus přesně správné frekvence, celé
hodiny a bez ujíždění, a musíš ji umět změnit hned, když posluchač otočí knoflíkem. Analogový
oscilátor nezvládá dobře ani jedno. Registr celých čísel zvládá obojí: frekvence je číslo přičítané
při každém vzorku, takže je přesná, na každém stroji stejná a nové číslo platí od dalšího vzorku bez
skoku ve vlně.

## Jak to funguje

Registr má `accumulator_bits` bitů, takže `frequency` vlny je `tuning_word`·`sample_rate`/2^`accumulator_bits` a o jedničku větší slovo ji posune o `resolution`. Horních `table_bits` bitů je adresa do tabulky; zbytek se uřízne a právě to klade vedle vlny falešné tóny. Tabulka drží sinus zaokrouhlený na celá čísla o `output_bits` bitech. Registr je zpět na začátku po `period` vzorcích a nikdy neujíždí, protože se v něm nic nezaokrouhluje. `steps` drží fázi, adresu a hodnotu každého vzorku. Sinus se počítá zde z řady po přesné redukci rozsahu, jen čtyřmi aritmetickými operacemi, takže každý stroj dostane stejnou tabulku.

### Krok za krokem

1. Dej registru `accumulator_bits` bitů, takže jeho rozsah je `2^accumulator_bits`, jeden celý cyklus.
2. Přečti `frequency` ze slova: jakou část rozsahu slovo přidá, takovou část vzorkovací frekvence dá.
3. Při každém vzorku vezmi horních `table_bits` bitů fáze jako adresu a přečti tam sinus.
4. Přičti k fázi `tuning_word` a přenos zahoď.
5. Registr je zpět na začátku po `period` vzorcích, což je rozsah dělený mocninami dvou, které s ním slovo sdílí.

```math
f = \frac{M f_s}{2^a}, \qquad \varphi_{n+1} = (\varphi_n + M) \bmod 2^a
```

Frekvence f je slovo M krát vzorkovací frekvence, děleno rozsahem registru o a bitech. S každým vzorkem
fáze φ vzroste o M a na konci rozsahu přeteče.

```math
P = \frac{2^a}{\gcd(2^a, M)}
```

Registr se opakuje po P vzorcích: je to jeho rozsah dělený největším dělitelem, který má společný se
slovem.

## Předpoklady

- accumulator_bits je celé číslo od 2 do 32, table_bits od 1 do 12 a nejvýše accumulator_bits a output_bits od 2 do 16.
- tuning_word je celé číslo od 1 do méně než poloviny rozsahu registru, samples od 1 do 512 a sample_rate číslo od 1 do 1e9.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `accumulator_bits` | celé číslo | `16` | od 2, do 32 | šířka registru fáze |
| `output_bits` | celé číslo | `8` | od 2, do 16 | šířka položky tabulky včetně znaménka |
| `sample_rate` | číslo | `48000` | od 1, do 1000000000 | vzorků za sekundu |
| `samples` | celé číslo | `32` | od 1, do 512 | kolik vzorků vytvořit |
| `table_bits` | celé číslo | `6` | od 1, do 12 | kolik horních bitů registru adresuje tabulku sinů, nejvýše všechny |
| `tuning_word` | celé číslo | `3000` | od 1, do 2147483647 | o kolik registr roste při každém vzorku, pod polovinou jeho rozsahu |

## Výstup

| Pole | Typ |
|---|---|
| `frequency` | číslo |
| `period` | celé číslo |
| `resolution` | číslo |
| `steps` | seznam záznamů (address, n, phase, value) |

## Složitost

**O(1) na vzorek, jedno sčítání a jedno čtení z tabulky, a tabulka o 2^P položkách pro P adresních bitů**

Vzorek stojí jedno sčítání a jedno čtení bez ohledu na frekvenci, takže syntezátor běží plnou
rychlostí rádia. Paměť se s každým adresním bitem zdvojnásobí, zatímco nejsilnější falešný tón klesne
o šest decibelů; proto skutečné návrhy ukládají čtvrtinu sinu a zbytek zrcadlí. Rozšíření registru
nestojí skoro nic a s každým bitem půlí krok frekvence.

## Cíle učení

- Přečíst frekvenci z ladicího slova a nejjemnější krok ze šířky registru.
- Vysvětlit, proč vlna nikdy neujíždí, i když je její frekvence zlomkem vzorkovací frekvence.
- Dát do souvislosti adresní bity tabulky s nejsilnějším falešným tónem, šest decibelů na bit.

## Časté omyly

- Větší tabulka neladí jemněji; krok určuje šířka registru a tabulka jen čistotu.
- Uříznutí bitů fáze nepřidá rovnoměrný šum; chyba se opakuje, takže se soustředí do několika falešných tónů.
- Perioda registru není periodou vlny; vlna může procházet nulou kdekoli mezi dvěma vzorky a přesně se zopakuje až mnohem později.

## Cvičení

- **rounded-phase** · Nech registr držet jen to, co tabulka dokáže adresovat, jako by dolní bity nestálo za to ukládat, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Vlna stále vypadá jako sinus; její frekvence je špatně.
- **check-lies** · Stejně zkrácený registr a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis) a spusť
požadavek níže. Čti `phase` a `address` vedle sebe: fáze roste pokaždé o 3000, adresa o dvě nebo tři.
Pak nastav `tuning_word` na 3072, jehož dolních deset bitů je nulových, a uvidíš, že adresa roste při
každém vzorku přesně o 3.

```json input
{"accumulator_bits":16,"table_bits":6,"output_bits":8,"tuning_word":3000,"sample_rate":48000,"samples":32}
```

## Co kontroluje nezávislé orákulum

- `phases-are-multiples-of-the-word`: na každý vzorek připadá jeden krok, v pořadí, a fáze vzorku n je n krát ladicí slovo, modulo rozsah registru
- `addresses-are-the-top-bits`: každá adresa je horních table_bits bitů své fáze
- `values-are-the-rounded-sine`: každá hodnota je sinus hostitele na dané adrese, zaokrouhlený na celý krok výstupu
- `register-period-is-the-first-return`: perioda je rozsah dělený svým největším společným dělitelem se slovem, první vzorek, při kterém se registr vrátí na začátek
- `frequency-follows-from-the-word`: rozlišení je vzorkovací frekvence dělená rozsahem a frekvence je slovo krát toto rozlišení

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad přirozenými čísly, že po libovolném počtu vzorků drží registr tento počet krát ladicí slovo modulo svůj rozsah, že je zpět na začátku po daném počtu vzorků právě tehdy, když ho uvedená perioda dělí, že fáze, kterou zastupuje adresa tabulky, je za fází registru o méně než jeden krok tabulky, a že každý referenční případ má uvedenou periodu a poslední fázi. Nic nedokazuje cokoli o tabulce sinů, jejím zaokrouhlení nebo spektru ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Zeptej se studentů, jak může registr, který drží jen celá čísla, vytvořit frekvenci, která nedělí
vzorkovací: vlna se v každém cyklu vzorkuje na jiném místě a registr si pamatuje kde. Rozbité cvičení
zahodí bity, které tabulka nepoužije, což vypadá neškodně, protože se nikdy nedostanou na výstup;
frekvence se hned pokazí, protože právě z těchto bitů vznikají další cykly. Řekni nahlas, že soubor
v Leanu dokazuje přesnost registru a jeho periodu, ne čistotu sinusovky.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s fází, adresou a hodnotou, takže stoupání i
přetečení se čtou jako čísla. `frequency`, `resolution` a `period` jsou jednotlivé hodnoty, které
čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"accumulator_bits":16,"output_bits":8,"sample_rate":48000,"samples":32,"table_bits":6,"tuning_word":3000}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.direct-digital-synthesis) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/direct-digital-synthesis) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis?file=algorithms%2Fdirect-digital-synthesis%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"accumulator_bits":16,"output_bits":8,"sample_rate":48000,"samples":32,"table_bits":6,"tuning_word":3000}' \| just capabilities invoke algoglyph.direct-digital-synthesis -` |
| HTTP | `POST /capabilities/algoglyph.direct-digital-synthesis/invoke` (`just capabilities http`) |
| MCP | `algoglyph_direct-digital-synthesis` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:961b0846c953790cffb6b76187333c1b649170cccadfc7efb7b756929dfd2ceb` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/direct-digital-synthesis/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:b07f8e1b8ce416403784d34b608a3d015c94acc5ce6b606c8febd0b7fbe66202` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
