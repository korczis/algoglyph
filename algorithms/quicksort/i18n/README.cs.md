---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quicksort (i18n/*.md, algorithm.rhai, contract.json), algorithms/quicksort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quicksort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Quicksort

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/quicksort?file=algorithms%2Fquicksort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů rozdělováním: jako pivot vezme klíč úplně vpravo v podpoli, zleva hledá klíč ne menší a zprava ne větší, vymění je, a když se prohledávání zkříží, vloží pivot mezi obě strany; pak stejně seřadí každou stranu.

## Proč na tom záleží

Řazení je nejběžnější věc, kterou se s daty dělá, než se hledají, slučují nebo zobrazují. Quicksort
řadí na místě, bez druhého pole, a na náhodném vstupu potřebuje asi 1,39 n lg n srovnání, proto je
výchozím řazením tolika knihoven. Je také nejjasnějším příkladem algoritmu, jehož průměrný a nejhorší
případ se liší: s pivotem vpravo stojí už seřazený vstup n²/2 srovnání.

## Jak to funguje

Každý řádek `steps` je jedno rozdělení: podpole `lo..hi`, jeho pivot, místo `at`, kde pivot skončil, a počet srovnání a výměn, které stálo (vložení pivota se počítá jako výměna). Čekající podpole jsou na zásobníku, menší strana jde první, takže `max_pending` zůstává kolem lg n. S pivotem vpravo je seřazený vstup nejhorší případ: každý pivot je největší klíč svého podpole a n klíčů stojí (n − 1)(n + 4)/2 srovnání, u 512 klíčů 131 838.

### Krok za krokem

1. Vezmi podpole `lo..hi`; má-li méně než dva klíče, je seřazené.
2. Jako pivot `v` vezmi klíč úplně vpravo.
3. Zleva hledej klíč ne menší než `v`, zprava klíč ne větší; vyměň je.
4. Když se prohledávání zkříží, vyměň pivot na místo, kde se potkala: vše vlevo není větší, vše vpravo není menší.
5. Obě strany seřaď stejně, nejdřív menší, aby zásobník čekajících podpolí zůstal hluboký kolem lg n.

## Předpoklady

- keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[44, 75, 23, 43, … 12 položek]` | nejvýše 512 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `max_pending` | celé číslo |
| `n` | celé číslo |
| `partitions` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (at, comparisons, exchanges, hi, lo, pivot) |

## Složitost

**1,39 n lg n srovnání v průměru, n²/2 v nejhorším případě**

Mez počítá srovnání klíčů. Vyvážený pivot problém zpolovinuje a dává v průměru asi 1,39 n lg n
srovnání; pivot, který je vždy největším klíčem, odloupne jeden klíč na rozdělení a dává
(n − 1)(n + 4)/2, tedy 131 838 u 512 seřazených klíčů. Vzetí menší strany první drží zásobník
čekajících podpolí kolem lg n, ať je vstup jakýkoli.

## Cíle učení

- Rozděl podpole kolem pivota a řekni, kam pivot dojde.
- Vysvětli, proč špatný pivot dělá počet srovnání kvadratický.

## Časté omyly

- Quicksort je vždy n log n; s tímto pravidlem pivota je seřazený vstup jeho nejhorším případem.
- Pivot skončí tam, kde začal; vyměňuje se na místo, které určuje jeho pořadí, mezi obě strany.
- Stejné klíče může výměna zahodit nebo zdvojit; multimnožina klíčů se nikdy nemění.

## Cvičení

- **lose-the-pivot** · Pokaz závěrečné umístění tak, aby se pivot zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **check-lies** · Totéž pokažené umístění, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/quicksort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé rozdělení: podpole, pivot a místo, kde skončil. Potom
seznam nejdřív seřaď vzestupně a porovnej počet srovnání s náhodným případem: objeví se nejhorší
případ. Nakonec přidej opakovaný klíč a ověř, že výstup stále obsahuje každý klíč tolikrát jako vstup.

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `agrees-with-counting-sort`: shoduje se s výsledkem balíčku counting-sort, volaného přes stejné běhové prostředí schopností (pokud to jeho rozsah klíčů 1024 dovolí)
- `partition-rows-consistent`: každý řádek je typované rozdělení, jehož pivot leží na svém místě, a součty řádků jsou celkové počty
- `comparisons-within-worst-case`: nejvýše (n - 1)(n + 4)/2 srovnání: nejhorší případ pivota vpravo

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model quicksortu vrací vzestupnou permutaci vstupu a že výstup, který kontrola ve skriptu přijme, se rovná výsledku modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn, kroků a zásobníku.

## Poznámky pro výuku

Nech žáky odhadnout, kde pivot skončí, před každým rozdělením, a zdůvodnit, proč je seřazený vstup
pro toto pravidlo pivota nejhorší. První pokažené cvičení zapíše pivot zpět změněný: výsledek může
stále vypadat seřazeně, ale nezávislé orákulum jmenuje ztracenou multimnožinu klíčů. Řekni nahlas, co
je dokázáno a co ne: Lean dokazuje svůj vlastní model quicksortu a to, že přijatý výstup je seřazený
vstup; samotný skript je ověřen shodou s referenčním řazením, počtem klíčů v multimnožině
a zdokumentovanou mezí nejhoršího případu, a to je slabší tvrzení než důkaz.

## Přístupnost

Obrázek kreslí jeden řádek na rozdělení: šedé pásmo nad podpolem a zelenou značku, kde pivot skončil.
Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí rozsah rozdělení, pivot, konečné místo
a počty srovnání a výměn slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může řazení sledovat rozdělení po rozdělení. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quicksort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/quicksort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/quicksort?file=algorithms%2Fquicksort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}' \| just capabilities invoke algoglyph.quicksort -` |
| HTTP | `POST /capabilities/algoglyph.quicksort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quicksort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:f37886d42993961aad4380cc655e2220cc9ed5897c2ed014a6394bb5fe653e15` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/quicksort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f19b4200e7a14479d74ea4282d916b3f724008ada0f004776bb356aea6bce9ad` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
