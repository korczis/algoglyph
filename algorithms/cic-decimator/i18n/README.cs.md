---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cic-decimator (i18n/*.md, algorithm.rhai, contract.json), algorithms/cic-decimator/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cic-decimator
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Decimační filtr CIC

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/cic-decimator?file=algorithms%2Fcic-decimator%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Vzorkovací frekvence snížená `down`-krát pouhým sčítáním: `stages` průběžných součtů, jedna ponechaná hodnota z každých `down` a `stages` rozdílů přes `delay` ponechaných hodnot.

## Proč na tom záleží

Softwarové rádio poslouchá pásmo široké dva miliony vzorků, aby slyšelo stanici, které stačí padesát
tisíc. Všechno ostatní musí pryč dřív, než se na ni složí, a filtr, který to udělá, běží na plné frekvenci.
Násobení je tam to, co si čip může dovolit nejméně. Tenhle filtr žádné nemá a nevadí mu ani to, že jeho
registry přetékají.

## Jak to funguje

Průběžný součet bez sebe sama před několika vzorky je součet vzorků mezi tím. Každý stupeň je tedy klouzavý součet `down`·`delay` vzorků a filtr je `stages` takových součtů za sebou; rozdíly se berou až po zahození hodnot, kde potřebují jen `delay` registrů. Průběžné součty rostou bez mezí a přetékají. Nevadí to: registry mají `bits` bitů a přetáčejí se, každé sčítání je správné až na násobek 2^`bits`, a kde se odpověď do registru vejde, je přesná. Odpověď je nejvýš `gain` = (`down`·`delay`)^`stages` krát největší vzorek a `needed` je počet bitů, které to zabere. `wraps` počítá sčítání, která přešla přes konec registru, a `fits` říká, jestli je `bits` aspoň `needed`. `steps` drží pro každý výstup poslední průběžný součet ve chvíli, kdy byl ponechán, a hodnotu; velikost vzorků dostaneš dělením hodnoty číslem `gain`.

### Krok za krokem

1. Přičti vzorek k prvnímu průběžnému součtu, ten k druhému a tak dál přes všechny stupně (`stages`).
2. Po každých `down` vzorcích si nech poslední průběžný součet; ostatní, které prošly, zapomeň.
3. Odečti od ponechané hodnoty tu, která byla ponechaná o `delay` dřív; udělej to jednou za každý stupeň.
4. Nech každý registr přetočit se na jeho konci; počítej to do `wraps`, ale neopravuj.
5. Vyděl číslem `gain`, pokud chceš velikost vzorků.

```math
s_n = s_{n-1} + x_n, \qquad y_m = c_m - c_{m-M}
```

Průběžný součet přičte každý vzorek k součtu před ním. Rozdíl odečte od ponechané hodnoty c tu, která
byla ponechaná o M míst dřív, kde M je `delay`.

## Předpoklady

- bits je celé číslo od 2 do 48 a samples drží 1 až 1024 celých čísel, která se vejdou do registru o tolika bitech.
- down je 1 až 64, stages 1 až 6 a delay 1 nebo 2, vše celá čísla, a (down·delay)^stages je nejvýš 2^40 a krát největší vzorek méně než 2^62.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `bits` | celé číslo | `6` | od 2, do 48 | bity každého registru včetně znaménka |
| `delay` | celé číslo | `1` | od 1, do 2 | přes kolik ponechaných hodnot sahá rozdíl, M |
| `down` | celé číslo | `4` | od 1, do 64 | kolik vzorků přijde do jednoho, R |
| `samples` | seznam celých čísel | `[1, 1, 1, 1, … 16 položek]` | nejvýše 1024 položek | signál, 1 až 1024 celých čísel, která se vejdou do registru |
| `stages` | celé číslo | `2` | od 1, do 6 | průběžné součty a stejně tolik rozdílů, N |

## Výstup

| Pole | Typ |
|---|---|
| `fits` | ano, nebo ne |
| `gain` | celé číslo |
| `needed` | celé číslo |
| `steps` | seznam záznamů (m, sum, value) |
| `wraps` | celé číslo |

## Složitost

**N sčítání na příchozí vzorek a dalších N na výstup, žádné násobení a N(1 + M) registrů, ať je decimace jakákoli**

Dvojnásobná decimace nestojí víc sčítání ani víc registrů, jen jeden bit navíc v každém za každý stupeň.
Platí se jinde: pásmo se ke krajům propadá a musí ho srovnat filtr s násobením, ten ale běží na nízké
frekvenci, kde je času dost.

## Cíle učení

- Vysvětlit, proč je průběžný součet bez své minulosti klouzavý součet a proč se rozdíl smí brát až po decimaci.
- Spočítat šířku registru z decimace, počtu stupňů a vzorků.
- Najít frekvence, které filtr odstraní úplně, a říct, proč jsou to ty správné.

## Časté omyly

- Průběžné součty přetékají pořád a není to závada; tou je jen odpověď, která se do registru nevejde.
- Filtr není v pásmu plochý; ke krajům klesá, s každým stupněm víc.
- Širší registr v rozdílech nepomůže tam, kde byly průběžné součty užší.

## Cvičení

- **difference-too-short** · Vezmi každý rozdíl od hodnoty samé, ne od té ponechané předtím: přečti řádek až potom, co do něj hodnota vešla. Se zpožděním jedna nevyjde vůbec nic; spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **check-lies** · Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/cic-decimator) a spusť požadavek níže,
konstantu jedna. Poslední hodnoty jsou 16, tedy `gain`, přestože průběžný součet (`sum`) šel cestou z 10 na
-28. Pak nastav `bits` na 5: `fits` se změní na false a stejná konstanta vyjde jako -16.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"down":4,"stages":2,"delay":1,"bits":6}
```

## Co kontroluje nezávislé orákulum

- `one-output-a-block`: na každý plný blok vzorků připadá jeden krok, v pořadí, a jeho čísla se vejdou do registru
- `values-are-the-weighted-sums`: každá hodnota je součet vzorků pod vahami filtru, přesně tam, kde je registr dost široký, a jinak až na násobek jeho velikosti
- `sums-are-the-samples-added-up`: každý ponechaný průběžný součet jsou dosavadní vzorky, každý započtený tolikrát, kolikrát ho stupně sečtou, až na násobek velikosti registru
- `gain-and-width`: gain je součet vah, needed nejmenší počet bitů, do kterých se vejde gain krát největší vzorek, a fits je porovnává
- `wraps-of-the-running-sums`: wraps jsou sčítání, jejichž přesný výsledek se nevejde do registru, jedno po druhém

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model v celých číslech, že průběžné součty, decimace a rozdíly dají stejné výstupy jako tolik klouzavých součtů ponechaných jednou z down, že registry, které se přetáčejí při každém sčítání, se od té odpovědi liší o násobek své velikosti, že odpověď je přesná tam, kde se gain krát největší vzorek vejde do registru, že konstanta vyjde gain-krát větší, jakmile se filtr naplní, a že každý referenční případ má hodnoty uvedené o klouzavých součtech. Nic nedokazuje, co filtr propustí nebo zadrží, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Použij hodiny: od deseti do dvou jsou čtyři hodiny, i když dvě je méně než deset. Registr jsou takové
hodiny a rozdíl z nich přečtený je správný, dokud je kratší než jedna otočka. Nech studenty najít šířku, při
které to selže, ručně. Řekni nahlas, že soubor v Leanu to dokazuje pro každý signál a každou velikost
registru, což by žádný počet spuštění nedokázal.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s průběžným součtem a hodnotou, takže součet, který
mění znaménko, zatímco hodnota stojí, se dá přečíst jako čísla. `gain`, `needed`, `fits` a `wraps` jsou
jednotlivé hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází výstupy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"bits":6,"delay":1,"down":4,"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"stages":2}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cic-decimator) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/cic-decimator) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/cic-decimator?file=algorithms%2Fcic-decimator%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"bits":6,"delay":1,"down":4,"samples":[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],"stages":2}' \| just capabilities invoke algoglyph.cic-decimator -` |
| HTTP | `POST /capabilities/algoglyph.cic-decimator/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cic-decimator` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:328093234e708849caa430bab1932edab9bf1b7e5b7813b571f8ffe7700cf300` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/cic-decimator/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:facee0d05a29da6c70ca8638cd63c16253f30904799767c66e475a5a3aed53dc` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
