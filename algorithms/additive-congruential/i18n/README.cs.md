---
# Derived by `node scripts/i18n.mjs --write` from algorithms/additive-congruential (i18n/*.md, algorithm.rhai, contract.json), algorithms/additive-congruential/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: additive-congruential
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Aditivní kongruenční generátor

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/additive-congruential?file=algorithms%2Fadditive-congruential%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zpožděný Fibonacciho generátor x_n = (x_{n−24} + x_{n−55}) mod 2^30 uložený v kruhové tabulce
posledních 55 slov: každé nové číslo je součtem slov o 24 a 55 míst zpět a zapíše se přes nejstarší
z nich.

## Proč na tom záleží

Násobení bývalo drahé, a tak se vyplatil generátor, který jen sčítá. Stačí si pamatovat posledních 55
čísel a dvě z nich sečíst: vznikne posloupnost s periodou daleko za hranicí jakéhokoli použití, a to
za jedno sčítání na číslo. Cenou je paměť na 55 slov a pravidla, která krátké testy neodhalí.

## Jak to funguje

Tabulka se ze semínka plní stejně jako na tabuli: 55 čísel z generátoru mulberry32, každé převedené
do rozsahu [0, 2^30), přičemž první slovo se upraví na liché, aby nejnižší bity nikdy nebyly všechny
nulové. Pro nejnižší bity platí b_n = b_{n−24} ⊕ b_{n−55}, tedy lineární posuvný registr se zpětnou
vazbou nad trojčlenem x^55 + x^24 + 1, protože na nejnižší bit součtu nemá žádný přenos vliv;
`bit_relation_held` počítá čísla, pro která vztah platí, a to jsou všechna. `chi_square` je Pearsonovo
χ² čísel převedených do [0, 1) v 16 stejných přihrádkách (15 stupňů volnosti) a `serial_correlation`
jejich korelace se sousedem, obojí ve dvojité přesnosti. `steps` ukazuje prvních 24 čísel se dvěma
slovy, jejichž jsou součtem, a uvádí, zda součet dosáhl 2^30.

### Krok za krokem

1. Naplňte tabulku 55 slovy odvozenými ze semínka a první upravte na liché.
2. K slovu na začátku, které je nejstarší, přičtěte slovo o 31 míst dál, které je staré 24 čísel.
3. Dosáhl-li součet 2^30, tuto hodnotu odečtěte; výsledek je další číslo.
4. Zapište ho přes nejstarší slovo a začátek posuňte o jedno místo, po 55 zpět na první.

Nic se nepřesouvá, pohybuje se jen začátek, takže tabulka vždy obsahuje posledních 55 čísel.

```math
x_n = (x_{n-24} + x_{n-55}) \bmod 2^{30}
```

Každé číslo je součet čísel o 24 a o 55 míst zpět, bez 2 na třicátou, pokud jí dosáhne.

## Předpoklady

- seed je celé číslo od 0 do 2^31 − 1 a count celé číslo od 2 do 65 536.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `count` | celé číslo | `4096` | od 2, do 65536 | kolik čísel se má vydat |
| `seed` | celé číslo | `4242` | od 0, do 2147483647 | semínko, ze kterého se naplní tabulka 55 slov |

## Výstup

| Pole | Typ |
|---|---|
| `bit_relation_held` | celé číslo |
| `chi_square` | číslo |
| `serial_correlation` | číslo |
| `steps` | seznam záznamů (back_24, back_55, outcome, value) |
| `table` | seznam celých čísel |
| `values` | seznam celých čísel |

## Složitost

**jedno sčítání na číslo, tabulka 55 slov**

Každé číslo stojí jedno sčítání, jeden zbytek a jeden zápis bez ohledu na to, co mu předcházelo.
Paměť má 55 slov a nikdy neroste. Pro 4 096 čísel je to tedy 4 096 takových kroků po 55 číslech malého
generátoru, který tabulku naplní.

## Cíle učení

- Najít každé číslo jako součet slov o 24 a 55 míst zpět a říct, kdy se odečítá 2^30.
- Vysvětlit, proč stačí kruhová tabulka 55 slov a proč se přepisuje právě to nejstarší.
- Říct, proč nejnižší bity tvoří vlastní posloupnost, do které žádný přenos nezasáhne.

## Časté omyly

- Semínko je první číslo; ve skutečnosti jen naplní tabulku a prvním číslem je součet dvou jejích slov.
- Čísla, která projdou testem χ² a korelace, jsou náhodná; další číslo ale plyne z posledních 55, takže se z nich nesmí odvozovat nic tajného.
- Všechny bity jsou stejně dobré; ten nejnižší se však řídí přesným pravidlem, které používá jen dva dřívější bity.

## Cvičení

- **wrong-lag** · Čtěte druhé slovo o 25 míst zpět místo 24, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Statistiky vypadají dál dobře.
- **even-first-word** · Ponechte první slovo tabulky tak, jak vyšlo, pro semínko, u kterého vyjde sudé. Které vlastnosti si jediného změněného bitu všimnou?
- **check-lies** · Znovu špatné zpoždění, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/additive-congruential?lang=cs) a
spusťte níže uvedený požadavek. V `steps` ručně sečtěte `back_55` a `back_24`: kde je výsledek
`wraps`, součet dosáhl 2^30 a tato hodnota se odečetla. Potom ověřte, že `bit_relation_held` je 64,
tedy jedna za každé číslo, a změňte semínko: počet zůstane stejný.

```json input
{"seed":7,"count":64}
```

## Co kontroluje nezávislé orákulum

- `table-from-the-seed`: tabulka obsahuje 55 slov odvozených ze semínka a první je liché
- `numbers-are-lagged-sums`: každé číslo je součet slov o 24 a 55 míst zpět modulo 2^30
- `lowest-bit-relation-counted`: nejnižší bit se u každého čísla řídí dvěma zpožděnými bity a započtena jsou všechna čísla
- `lagged-statistics`: χ² i korelace se sousedem odpovídají vydaným číslům podle přesných součtů
- `lagged-trace-replays`: první řádky ukazují obě slova každého součtu a to, zda dosáhl 2^30

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro vlastní posloupnost dokazuje, že každé číslo je menší než 2^30, že nejnižší bit je výlučným
součtem obou zpožděných bitů a že kruhová tabulka tuto posloupnost počítá, a uvádí každý referenční
případ i s plněním tabulky; statistiky ve větách Leanu nejsou a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## Poznámky pro výuku

Začněte na tabuli s pěti slovy a dvěma zpožděními a nechte studenty přepisovat nejstarší slovo. První
rozbité cvičení čte o jedno místo vedle: χ² i korelace vypadají dál dobře, takže chybu prozradí jen
rekurence a nejnižší bit. V tom je poučení: statistický test může generátor odmítnout, ale nemůže ho
potvrdit.

## Přístupnost

Stopa je tabulka s jedním řádkem pro každé číslo: obě slova, výsledek slovem `fits` (vejde se) nebo
`wraps` (přeteče) a samotné číslo. Nic se nesděluje jen barvou. Tabule obě použitá slova označí
obrysem a χ², korelaci i počet splněných bitových vztahů uvádí textem. Jezdcem kroků lze pohybovat
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"count":4096,"seed":4242}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.additive-congruential) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/additive-congruential) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/additive-congruential?file=algorithms%2Fadditive-congruential%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"count":4096,"seed":4242}' \| just capabilities invoke algoglyph.additive-congruential -` |
| HTTP | `POST /capabilities/algoglyph.additive-congruential/invoke` (`just capabilities http`) |
| MCP | `algoglyph_additive-congruential` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:27c04d2626441ce84e4a247218bfe54a716d60e6ceaf587327cb146e4456b98d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/additive-congruential/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:7f32e73563c3e4a9293f8eb5ba294870d9ae02b7dfd2dfc006838173fe0be258` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
