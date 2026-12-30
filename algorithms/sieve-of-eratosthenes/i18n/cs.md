---
schema: algoglyph.i18n/v1
id: sieve-of-eratosthenes
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:e49e90af51c418b1"
  summary: "sha256:9ef194ab65160fc3"
  explanation: "sha256:9371bd72943e40af"
  complexity: "sha256:1639b36d3d1ee16c"
  exercise.count-the-crossings: "sha256:c2d807ad3a4c70e0"
  exercise.start-at-twice-p: "sha256:ff52aea82fe13842"
  exercise.stop-before-n: "sha256:431b2cfe9c87322b"
  exercise.count-one-as-prime: "sha256:70739b506e6b9b54"
  exercise.check-lies: "sha256:4dc2f37349bd2107"
  precondition.sieve-n-in-range: "sha256:d6257c37148c5cbe"
  property.sieve-primes-by-trial-division: "sha256:ad42abaadcfc090d"
  property.sieve-count-is-pi: "sha256:2d71325bc655fa91"
  property.sieve-pi-table: "sha256:c656e67cde5b741e"
  property.sieve-crossings-closed-form: "sha256:6f7d42df66716771"
  property.sieve-crossing-rows: "sha256:a3106880143fbe89"
  formal.scope: "sha256:7e93c82e374af232"
  motivation: "sha256:b77302d043418e52"
  steps: "sha256:23c78cd1d973549e"
  complexity-interpretation: "sha256:7f26b0760419e509"
  experiment: "sha256:ce462dc5547f2f86"
  teaching: "sha256:a4e4ec15849fda26"
  accessibility: "sha256:0e9a41d5d37ce6e2"
  objective.read-the-readouts: "sha256:18c1510119338cee"
  objective.start-at-the-square: "sha256:2bd95b2335fc2511"
  objective.count-one-prime: "sha256:50cde4f98fda0e8f"
  misconception.crossed-once: "sha256:f48db23e62d91cac"
---

## title

Eratosthenovo síto

## summary

Každé prvočíslo do n: procházej čísla od 2 a u každého, které ještě není škrtnuté, škrtni jeho násobky od jeho druhé mocniny výš. Co zůstane stát, je prvočíslo.

## explanation

`crossings` počítá každé škrtnutí, včetně čísla škrtnutého znovu druhým prvočíslem; roste jako n·ln ln n. `pi` je funkce počtu prvočísel, π(x) pro každé x od 0 do n.

## complexity

Θ(N log log N) škrtnutí

## exercise.count-the-crossings

Než to spustíš, vypiš prvočísla do √100 a spočítej násobky, které každé z nich škrtne od své druhé mocniny do 100; pak to spusť a porovnej každý řádek škrtání se svými počty.

## exercise.start-at-twice-p

Začni škrtat násobky každého prvočísla od 2p místo od p². Prvočísla se nezmění; spusť to, přečti, které počty nezávislé orákulum odmítne, a proč by si toho kontrola samotných prvočísel nevšimla.

## exercise.stop-before-n

Zastav škrtání každého prvočísla o krok dřív, než dojde k samotnému n. Spusť to pro n = 100 a přečti, které číslo přežije jako falešné prvočíslo.

## exercise.count-one-as-prime

Nech průběžný počet prvočísel započítat i 1. Seznam prvočísel je správný; spusť to a přečti, kterou tabulku orákulum odmítne.

## exercise.check-lies

Začni síto až od 3, takže 2 nic neškrtne, a přepiš check() tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.sieve-n-in-range

n je celé číslo od 2 do 200000, tedy deklarované meze balíčku.

## property.sieve-primes-by-trial-division

prvočísla jsou přesně ta čísla od 2 do n, která zkusmé dělení shledá prvočísly, ve vzestupném pořadí

## property.sieve-count-is-pi

počet je π(n), počet prvočísel do n podle zkusmého dělení

## property.sieve-pi-table

tabulka drží π(x) pro každé x od 0 do n, průběžný počet prvočísel podle zkusmého dělení

## property.sieve-crossings-closed-form

počet škrtnutí je Σ (⌊n/p⌋ − p + 1) přes prvočísla p s p² ≤ n: každé prvočíslo škrtá své násobky od p² výš

## property.sieve-crossing-rows

jeden typovaný řádek na každé prvočíslo p s p² ≤ n, ve vzestupném pořadí, škrtající ⌊n/p⌋ − p + 1 násobků, a řádky dávají v součtu celkový počet škrtnutí

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model síta, který bere první zbylé číslo jako prvočíslo a vyškrtá jeho násobky, vypíše přesně prvočísla do n podle zkusmého dělení, v ostře vzestupném pořadí, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho škrtání od p², jejich počet či tabulku pi.

## motivation

Eratosthenovo síto najde každé prvočíslo do n, aniž by jedinkrát dělilo: jen prochází násobky a
škrtá je. Je přes dva tisíce let staré a pořád je to způsob, jak vypsat prvočísla v rozsahu, a je to
první místo, kde se žák setká s algoritmem, jehož cena, asi n·ln ln n škrtnutí, roste jen o málo
rychleji než jeho vstup. Ukazuje také, kam práce jde: složené číslo s několika malými prvočinitelí se
škrtne jednou za každého z nich, a právě tuto opakovanou práci se později naučilo obcházet lineární
síto.

## steps

1. Napiš čísla od 2 do n; žádné ještě není škrtnuté.
2. Vezmi nejmenší číslo p, které není škrtnuté a je větší než poslední vzaté prvočíslo: je to prvočíslo.
3. Škrtni násobky p od p² výš, p² + p, p² + 2p a tak dál až do n; menší násobky mají menšího prvočinitele a už jsou škrtnuté.
4. Opakuj, dokud p² ≤ n; jakmile p² přeroste n, žádné zbylé číslo nemá činitele, který by ještě nebyl použit.
5. Každé číslo od 2 do n, které stále stojí, je prvočíslo; počítej je průběžně a dostaneš π(x) pro každé x.

## complexity-interpretation

Mez počítá škrtnutí. Prvočíslo p škrtá své násobky od p² do n, je jich ⌊n/p⌋ − p + 1, takže celkový
počet je součet ⌊n/p⌋ − p + 1 přes prvočísla p do √n: 232 pro n = 200 a 806 pro n = 600, víc než 153
a 490 složených čísel, protože složené číslo se škrtne jednou za každého prvočinitele, jehož druhé
mocniny dosáhne. Součet 1/p přes prvočísla roste jako ln ln n, a z toho plyne Θ(n log log n) škrtnutí,
téměř lineárně pro každé n, které počítač dokáže uložit.

```math
C(n) = \sum_{p \le \sqrt{n}} \left( \left\lfloor \frac{n}{p} \right\rfloor - p + 1 \right)
```

Škrtnutí C se sčítají přes prvočísla p do odmocniny z n, každé se svými násobky od svého čtverce do n.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/sieve-of-eratosthenes), zvol **Step**
a spusť referenční požadavek níže, pak čti každý řádek škrtání: prvočíslo a kolik jeho násobků
škrtlo od své druhé mocniny výš. Sečti řádky a porovnej součet se `crossings` a pak se 74 složenými
čísly od 4 do 100. Nakonec nastav n na čtverec, třeba 121, a sleduj, jak se objeví řádek čísla 11.

```json input
{"n":100}
```

## teaching

Nech žáky ručně spočítat ⌊n/p⌋ − p + 1 pro každé prvočíslo do √n, než síto spustí, a pak čísla
sečíst a porovnat součet s `crossings`. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále
vypadat správně: když každé prvočíslo začne škrtat od 2p místo od p², vypíšou se tatáž prvočísla,
takže kontrola samotných prvočísel by prošla, kdežto vlastní check balíčku i nezávislé orákulum
odmítnou počet škrtnutí. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model síta vypíše přesně
prvočísla do n podle zkusmého dělení, ne že toto Rhai počítá tento model, ani nic o jeho škrtání; Rhai
je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden pruh na každé prvočíslo, jehož druhá mocnina je nejvýše n, dlouhý jako počet
násobků, které škrtlo, vůči nejdelšímu pruhu, který patří dvojce. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí prvočíslo, jeho pořadí mezi škrtajícími prvočísly, počet škrtnutých
násobků a druhou mocninu, od které začalo, slovy a čísly. `by_prime` ve výsledku drží tytéž řádky jako
data, takže čtečka obrazovky může síto sledovat prvočíslo po prvočísle. Posuvník Step se ovládá
šipkami.

## objective.read-the-readouts

Přečti Primes found a Crossings pro N = 200: 46 prvočísel a 232 škrtnutí, víc než 153 složených čísel, protože složené číslo se škrtne jednou za každého prvočinitele, jehož druhé mocniny dosáhne.

## objective.start-at-the-square

Vysvětli, proč každé prvočíslo p začíná škrtat od p² a proč může síto skončit, jakmile p² přeroste N.

## objective.count-one-prime

Spočítej škrtnutí jednoho prvočísla jako ⌊N/p⌋ − p + 1 a sečti je přes prvočísla do √N.

## misconception.crossed-once

Síto škrtne každé složené číslo právě jednou; složené číslo s několika malými prvočiniteli se škrtne jednou za každého z nich, a to je opakovaná práce, které se lineární síto vyhne.
