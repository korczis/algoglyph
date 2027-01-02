---
# Derived by `node scripts/i18n.mjs --write` from algorithms/zero-phase-filtfilt (i18n/*.md, algorithm.rhai, contract.json), algorithms/zero-phase-filtfilt/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: zero-phase-filtfilt
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Filtrace tam a zpět s nulovou fází

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt?file=algorithms%2Fzero-phase-filtfilt%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nahrávka filtrovaná jednou od začátku a jednou od konce, takže se v ní nic neopozdí.

## Proč na tom záleží

Kdy srdce udeřilo, kdy se začala třást zem? Filtr křivku vyčistí a posune. Pusť ho po nahrávce zpátky a posun je
pryč.

## Jak to funguje

Každý filtr, který běží v čase, zpožďuje to, co propustí, některé výšky víc než jiné. Nahrávku lze filtrovat dvakrát: druhý průchod bere výsledek prvního od posledního vzorku k prvnímu a zpozdí ho o stejně na druhou stranu. Zbude jen síla, umocněná na druhou. Filtr je řada `sections` po pěti číslech, b0, b1, b2, a1 a a2: y = b0 x + b1 x' + b2 x'' - a1 y' - a2 y''. Cesta zpět jde každou sekcí obráceně: co se sčítalo, to se rozděluje, a co se rozdělovalo, to se sčítá. Nahrávka nezačíná z ticha. S `settled` se první hodnota odečte a vrátí se to, co filtr udělá z konstanty té velikosti: jako by tu první hodnota byla odjakživa. Totéž se udělá s poslední hodnotou před cestou zpět. `steps` drží oba průchody, `energy` je energie prvního.

### Krok za krokem

1. Od každého vzorku odečti první hodnotu.
2. Pošli vzorky všemi sekcemi od prvního k poslednímu.
3. Vrať první hodnotu krát zesílení celé řady.
4. Udělej totéž od posledního vzorku k prvnímu, s poslední hodnotou výsledku a s každou sekcí obrácenou.

```math
y_n = b_0 x_n + b_1 x_{n-1} + b_2 x_{n-2} - a_1 y_{n-1} - a_2 y_{n-2}
```

Jedna sekce dá poslední tři vstupy a poslední dva výstupy, každý krát jedno z jejích pěti čísel.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6 a settled je true nebo false.
- sections je 1 až 8 řádků po pěti číslech v rozsahu ±1000, a2 je v rozsahu ±0,99999 a velikost a1 je aspoň o 0,00001 menší než 1 + a2.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `samples` | seznam čísel | `[0, 0, 0, 8, … 7 položek]` | nejvýše 4096 položek | nahrávka, 1 až 4096 hodnot v rozsahu ±1e6 |
| `sections` | [array] | `[[0.5, 0, 0, -0.5, 0]]` | nejvýše 8 položek | 1 až 8 sekcí po pěti číslech, b0, b1, b2, a1, a2; každá se musí ustálit |
| `settled` | ano, nebo ne | `true` |  | zda se první a poslední hodnota berou, jako by tu byly odjakživa |

## Výstup

| Pole | Typ |
|---|---|
| `energy` | číslo |
| `steps` | seznam záznamů (forward, n, value) |

## Složitost

**O(n · s) pro n vzorků a s sekcí**

Dvakrát tolik práce jako jedna filtrace a místo pro celou nahrávku. Na tom, jak dlouhé zpoždění se ruší,
nezáleží.

## Cíle učení

- Vysvětlit, jak druhý průchod od konce ruší zpoždění prvního.
- Říct, co dva průchody udělají se silou tónu na hraně.
- Říct, proč konce nahrávky potřebují vlastní začátek.

## Časté omyly

- Dva průchody nenechají sílu takovou, jakou ji má jeden; umocní ji na druhou, takže hrana leží níž.
- Živě to nejde, protože druhý průchod začíná posledním vzorkem.
- Žádné zpoždění neznamená žádnou stopu před událostí; hrana se rozmaže na obě strany.

## Cvičení

- **both-from-the-start** · Ať i druhý průchod běží od začátku, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zpoždění je teď dvojnásobné, ne zrušené.
- **check-lies** · Tvrď, že první průchod neměl žádnou energii, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt) a spusť požadavek níže,
jedno lupnutí o síle 8 uprostřed. První průchod nechá za lupnutím 4, 2, 1 a půl a před ním nic. Po obou je něco na
obou stranách. Nastav `settled` na false a porovnej poslední vzorky.

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

## Co kontroluje nezávislé orákulum

- `same-pass-from-both-ends`: forward je obyčejný filtr přes vzorky a value tentýž filtr přes forward od jeho konce
- `first-pass-energy`: energy je energie prvního průchodu a z ticha je to to, co mají vzorky společného s hodnotami

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, každý signál a každou řadu sekcí, že z ticha dává každá sekce rekurzi, podle které je známa, že z ticha je cesta zpět celou řadou totéž co cesta tam signálem čteným od konce, že jeden signál má s druhým filtrovaným tam a zpět společného tolik co druhý s prvním, že signál má se svou filtrovanou podobou společné to, co má první průchod energie, nikdy pod nulou, že odečíst hodnotu a vrátit její díl podle zesílení je totéž jako sekce, z nichž každá drží svou první hodnotu odjakživa, že s tímto začátkem vyjde konstanta v každém vzorku jako ona sama krát čtverec zesílení a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že událost zůstane na svém místě nebo si nechá znaménko, které frekvence projdou a jak silně, že se sekce ustálí, že jsou správně konce nahrávky, která není konstantní, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakresli na proužek papíru lupnutí a rozmaž ho prstem doprava. Proužek otoč a rozmaž ho doprava znovu. Skvrna je
teď širší a její střed je tam, kde bylo lupnutí.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou po jednom průchodu a po obou, takže nic nezávisí
na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.zero-phase-filtfilt) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/zero-phase-filtfilt) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt?file=algorithms%2Fzero-phase-filtfilt%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}' \| just capabilities invoke algoglyph.zero-phase-filtfilt -` |
| HTTP | `POST /capabilities/algoglyph.zero-phase-filtfilt/invoke` (`just capabilities http`) |
| MCP | `algoglyph_zero-phase-filtfilt` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:74386471b1fee1c5745438ddc74ec0e183ae0fec6efb8dfebc97d0c708bd32f4` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/zero-phase-filtfilt/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4f3ffc7da410f66e30b6e61e51cdd3b43dbe506eb5237a51bb5cdca7bfdb1ec4` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
