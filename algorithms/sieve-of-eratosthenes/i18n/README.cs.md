---
# Derived by `node scripts/i18n.mjs --write` from algorithms/sieve-of-eratosthenes (i18n/*.md, algorithm.rhai, contract.json), algorithms/sieve-of-eratosthenes/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: sieve-of-eratosthenes
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Eratosthenovo síto

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes?file=algorithms%2Fsieve-of-eratosthenes%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Každé prvočíslo do n: procházej čísla od 2 a u každého, které ještě není škrtnuté, škrtni jeho násobky od jeho druhé mocniny výš. Co zůstane stát, je prvočíslo.

## Proč na tom záleží

Eratosthenovo síto najde každé prvočíslo do n, aniž by jedinkrát dělilo: jen prochází násobky a
škrtá je. Je přes dva tisíce let staré a pořád je to způsob, jak vypsat prvočísla v rozsahu, a je to
první místo, kde se žák setká s algoritmem, jehož cena, asi n·ln ln n škrtnutí, roste jen o málo
rychleji než jeho vstup. Ukazuje také, kam práce jde: složené číslo s několika malými prvočinitelí se
škrtne jednou za každého z nich, a právě tuto opakovanou práci se později naučilo obcházet lineární
síto.

## Jak to funguje

`crossings` počítá každé škrtnutí, včetně čísla škrtnutého znovu druhým prvočíslem; roste jako n·ln ln n. `pi` je funkce počtu prvočísel, π(x) pro každé x od 0 do n.

### Krok za krokem

1. Napiš čísla od 2 do n; žádné ještě není škrtnuté.
2. Vezmi nejmenší číslo p, které není škrtnuté a je větší než poslední vzaté prvočíslo: je to prvočíslo.
3. Škrtni násobky p od p² výš, p² + p, p² + 2p a tak dál až do n; menší násobky mají menšího prvočinitele a už jsou škrtnuté.
4. Opakuj, dokud p² ≤ n; jakmile p² přeroste n, žádné zbylé číslo nemá činitele, který by ještě nebyl použit.
5. Každé číslo od 2 do n, které stále stojí, je prvočíslo; počítej je průběžně a dostaneš π(x) pro každé x.

## Předpoklady

- n je celé číslo od 2 do 200000, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `n` | celé číslo | `100` | od 2, do 200000 |  |

## Výstup

| Pole | Typ |
|---|---|
| `by_prime` | seznam záznamů (crossed, prime) |
| `count` | celé číslo |
| `crossings` | celé číslo |
| `pi` | seznam celých čísel |
| `primes` | seznam celých čísel |

## Složitost

**Θ(N log log N) škrtnutí**

Mez počítá škrtnutí. Prvočíslo p škrtá své násobky od p² do n, je jich ⌊n/p⌋ − p + 1, takže celkový
počet je součet ⌊n/p⌋ − p + 1 přes prvočísla p do √n: 232 pro n = 200 a 806 pro n = 600, víc než 153
a 490 složených čísel, protože složené číslo se škrtne jednou za každého prvočinitele, jehož druhé
mocniny dosáhne. Součet 1/p přes prvočísla roste jako ln ln n, a z toho plyne Θ(n log log n) škrtnutí,
téměř lineárně pro každé n, které počítač dokáže uložit.

```math
C(n) = \sum_{p \le \sqrt{n}} \left( \left\lfloor \frac{n}{p} \right\rfloor - p + 1 \right)
```

Škrtnutí C se sčítají přes prvočísla p do odmocniny z n, každé se svými násobky od svého čtverce do n.

## Cíle učení

- Přečti Primes found a Crossings pro N = 200: 46 prvočísel a 232 škrtnutí, víc než 153 složených čísel, protože složené číslo se škrtne jednou za každého prvočinitele, jehož druhé mocniny dosáhne.
- Vysvětli, proč každé prvočíslo p začíná škrtat od p² a proč může síto skončit, jakmile p² přeroste N.
- Spočítej škrtnutí jednoho prvočísla jako ⌊N/p⌋ − p + 1 a sečti je přes prvočísla do √N.

## Časté omyly

- Síto škrtne každé složené číslo právě jednou; složené číslo s několika malými prvočiniteli se škrtne jednou za každého z nich, a to je opakovaná práce, které se lineární síto vyhne.

## Cvičení

- **count-the-crossings** · Než to spustíš, vypiš prvočísla do √100 a spočítej násobky, které každé z nich škrtne od své druhé mocniny do 100; pak to spusť a porovnej každý řádek škrtání se svými počty.
- **start-at-twice-p** · Začni škrtat násobky každého prvočísla od 2p místo od p². Prvočísla se nezmění; spusť to, přečti, které počty nezávislé orákulum odmítne, a proč by si toho kontrola samotných prvočísel nevšimla.
- **stop-before-n** · Zastav škrtání každého prvočísla o krok dřív, než dojde k samotnému n. Spusť to pro n = 100 a přečti, které číslo přežije jako falešné prvočíslo.
- **count-one-as-prime** · Nech průběžný počet prvočísel započítat i 1. Seznam prvočísel je správný; spusť to a přečti, kterou tabulku orákulum odmítne.
- **check-lies** · Začni síto až od 3, takže 2 nic neškrtne, a přepiš check() tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes), zvol **Step**
a spusť referenční požadavek níže, pak čti každý řádek škrtání: prvočíslo a kolik jeho násobků
škrtlo od své druhé mocniny výš. Sečti řádky a porovnej součet se `crossings` a pak se 74 složenými
čísly od 4 do 100. Nakonec nastav n na čtverec, třeba 121, a sleduj, jak se objeví řádek čísla 11.

```json input
{"n":100}
```

## Co kontroluje nezávislé orákulum

- `sieve-primes-by-trial-division`: prvočísla jsou přesně ta čísla od 2 do n, která zkusmé dělení shledá prvočísly, ve vzestupném pořadí
- `sieve-count-is-pi`: počet je π(n), počet prvočísel do n podle zkusmého dělení
- `sieve-pi-table`: tabulka drží π(x) pro každé x od 0 do n, průběžný počet prvočísel podle zkusmého dělení
- `sieve-crossings-closed-form`: počet škrtnutí je Σ (⌊n/p⌋ − p + 1) přes prvočísla p s p² ≤ n: každé prvočíslo škrtá své násobky od p² výš
- `sieve-crossing-rows`: jeden typovaný řádek na každé prvočíslo p s p² ≤ n, ve vzestupném pořadí, škrtající ⌊n/p⌋ − p + 1 násobků, a řádky dávají v součtu celkový počet škrtnutí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model síta, který bere první zbylé číslo jako prvočíslo a vyškrtá jeho násobky, vypíše přesně prvočísla do n podle zkusmého dělení, v ostře vzestupném pořadí, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho škrtání od p², jejich počet či tabulku pi.

## Poznámky pro výuku

Nech žáky ručně spočítat ⌊n/p⌋ − p + 1 pro každé prvočíslo do √n, než síto spustí, a pak čísla
sečíst a porovnat součet s `crossings`. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále
vypadat správně: když každé prvočíslo začne škrtat od 2p místo od p², vypíšou se tatáž prvočísla,
takže kontrola samotných prvočísel by prošla, kdežto vlastní check balíčku i nezávislé orákulum
odmítnou počet škrtnutí. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model síta vypíše přesně
prvočísla do n podle zkusmého dělení, ne že toto Rhai počítá tento model, ani nic o jeho škrtání; Rhai
je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden pruh na každé prvočíslo, jehož druhá mocnina je nejvýše n, dlouhý jako počet
násobků, které škrtlo, vůči nejdelšímu pruhu, který patří dvojce. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí prvočíslo, jeho pořadí mezi škrtajícími prvočísly, počet škrtnutých
násobků a druhou mocninu, od které začalo, slovy a čísly. `by_prime` ve výsledku drží tytéž řádky jako
data, takže čtečka obrazovky může síto sledovat prvočíslo po prvočísle. Posuvník Step se ovládá
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"n":100}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sieve-of-eratosthenes) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/sieve-of-eratosthenes) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes?file=algorithms%2Fsieve-of-eratosthenes%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"n":100}' \| just capabilities invoke algoglyph.sieve-of-eratosthenes -` |
| HTTP | `POST /capabilities/algoglyph.sieve-of-eratosthenes/invoke` (`just capabilities http`) |
| MCP | `algoglyph_sieve-of-eratosthenes` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:b3c39edf4a6896efe7e4f0005d14712c254d9c8ef4795519f30a3eacce81463d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/sieve-of-eratosthenes/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:27d26d4dcf1bd94e3cabe334b0d88e92244d7af0e0072332f7e5480d3f062125` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
