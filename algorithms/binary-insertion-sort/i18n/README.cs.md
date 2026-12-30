---
# Derived by `node scripts/i18n.mjs --write` from algorithms/binary-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/binary-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: binary-insertion-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Binární řazení vkládáním

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort?file=algorithms%2Fbinary-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů vkládáním a místo každého klíče v seřazeném začátku najde binárním vyhledáváním: hledání skončí za posledním klíčem, který není větší, větší klíče se posunou o jedno místo doprava a klíč se vloží do mezery.

## Proč na tom záleží

Binární řazení vkládáním se ptá, co řazení vkládáním získá rychlejším hledáním. Seřazený začátek
je uspořádaný, takže místo dalšího klíče lze najít binárním vyhledáváním místo lineární procházky,
a počet srovnání klesne z kvadratického zhruba na n lg n. Přesuny neklesnou vůbec: každý klíč větší
než nový se stále posune o jedno místo doprava. Je to nejprostší příklad algoritmu, jehož dvě ceny
odpovídají různým mírám, a toho, proč počítání „operací“ bez řečení, kterých, vede k omylu. Hodí se
tam, kde je srovnání drahé a přesun levný, třeba u klíčů porovnávaných přes dlouhý řetězec nebo
přes zpětné volání.

## Jak to funguje

Srovnání je jeden dotaz hledání, takže i-té vložení stojí ⌊lg i⌋ nebo ⌊lg i⌋ + 1 srovnání bez ohledu na pořadí klíčů. Přesuny jsou tytéž jako u přímého vkládání: posun je jeden zápis do pole a stejně tak vložení klíče, který se pohnul, takže `writes` je počet inverzí plus počet klíčů, které se pohnou. Stejné klíče se nikdy nepředběhnou: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, pozice, kterou jeho hledání našlo (za posledním klíčem, který není větší), dotazy tohoto hledání a klíče, které posunulo. Součty řádků jsou celkové počty.

### Krok za krokem

1. Považuj první klíč za seřazený začátek délky jedna.
2. Vezmi další klíč a prohledej seřazený začátek půlením: dotaz na prostřední klíč; je-li nový klíč menší, ponech levou polovinu, jinak pravou.
3. Hledání skončí na pozici za posledním klíčem, který není větší než nový klíč, takže stejné klíče zůstanou v pořadí vstupu.
4. Posuň každý klíč od této pozice do konce začátku o jedno místo doprava (každý jeden zápis) a vlož nový klíč do mezery (ještě jeden zápis, pokud se nepohnul, odpadá).
5. Opakuj, dokud začátek není celý seznam.

## Předpoklady

- keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 256 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `n` | celé číslo |
| `shifts` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, key, shifts, slot, step) |
| `writes` | celé číslo |

## Složitost

**n lg n srovnání, n²/4 přesunů**

Mez počítá srovnání a zápisy do pole zvlášť. I-té vložení prohledává i klíčů, takže udělá ⌊lg i⌋
nebo ⌊lg i⌋ + 1 dotazů bez ohledu na pořadí klíčů: na 256 obrácených klíčích je to
Σ(⌊lg i⌋ + 1) = 1 793 srovnání, zatímco přímé řazení vkládáním jich udělá 32 640. Zápisy jsou tytéž
jako u přímého vkládání: jeden za každou inverzi a jedno vložení za každý klíč, před nímž stojí
větší klíč, tedy 32 895 na tomtéž obráceném vstupu a žádný na seřazeném. Řazení je proto O(n log n)
ve srovnáních a O(n²) v zápisech.

```math
C(n) = \sum_{i=1}^{n-1} \left( \lfloor \lg i \rfloor + 1 \right)
```

Na obrácených klíčích běží každé hledání celou svou délku a porovnání C se sčítají přes předpony o i
klíčích.

## Cíle učení

- Najdi každé místo vložení binárním vyhledáváním a sleduj, jak údaj Comparisons klesne hluboko pod hodnotu řazení vkládáním na stejném vstupu.
- Sleduj, že Array writes zůstanou stejné jako u řazení vkládáním, tedy inverze plus klíče, které se pohnou, protože každý větší klíč se stále posune o jedno místo.
- Napočítej Σ(⌊lg i⌋ + 1) srovnání na vstupu Reversed, kde každé binární hledání proběhne v plné délce.

## Časté omyly

- Binární vyhledávání udělá z řazení vkládáním n log n; ve skutečnosti ubere jen srovnání a zápisy zůstanou kvadratické.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, posunů a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **search-before-equal-keys** · Nech hledání skončit před stejnými klíči místo za nimi. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort), zvol **Step**
a spusť referenční požadavek níže, pak čti každé vložení: klíč, pozici, kterou jeho hledání našlo,
dotazy a klíče, které posunulo. Potom seznam obrať a spusť znovu: dotazů přibude jen málo, zatímco
posuny vyskočí na n(n − 1)/2. Nakonec spusť `[2, 2, 1]` a sleduj, jak druhá dvojka dopadne za
první.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `binary-insertion-shifts-equal-inversions`: počet posunů se rovná počtu inverzí vstupu, spočtených řazením slučováním
- `binary-insertion-comparisons-are-probes`: počet srovnání je součet dotazů půlicího hledání přes i pozic, které končí na pořadí každého klíče, přes všechna vložení
- `binary-insertion-writes-equal-inversions-plus-moved`: zápisy do pole jsou inverze plus jedno vložení za každý klíč, před nímž stojí větší klíč
- `binary-insertion-rows-consistent`: jeden typovaný řádek na každý klíč kromě prvního, v pořadí, každý přehraný proti vstupu: klíč, jeho pozice podle pořadí, dotazy k ní a klíče, které přeskočil; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model binárního řazení vkládáním vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## Poznámky pro výuku

Nech žáky předpovědět posuny seznamu před spuštěním spočtením jeho inverzí a dotazy spočtením
půlení začátku; pak ať obojí porovnají s řazením vkládáním na stejném vstupu. Pokažená cvičení jsou
vybraná tak, aby výstup mohl stále vypadat správně: když hledání skončí před stejnými klíči místo
za nimi, seznam je stále seřazený, a přesto nezávislé orákulum odmítne počet posunů, protože se
stejné klíče teď zbytečně předbíhají. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní
seznamový model vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu
je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a
referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, který hledání prošlo,
jantarové pásmo nad klíči, které posunulo, a zelenou značku na pozici, kterou našlo. Nic není řečeno
jen barvou, protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici a počty dotazů a
posunů slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat vložení po vložení. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-insertion-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/binary-insertion-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort?file=algorithms%2Fbinary-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.binary-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.binary-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_binary-insertion-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:7f75c0aba135e2b05a1577113621583bd32a2be252d0dd43f12eb460165511ad` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/binary-insertion-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4a20df394615b2d8f57587d142478136bba6d8d67f3318c1447bf2e4d5396708` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
