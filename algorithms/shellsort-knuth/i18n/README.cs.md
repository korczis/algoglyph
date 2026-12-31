---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shellsort-knuth (i18n/*.md, algorithm.rhai, contract.json), algorithms/shellsort-knuth/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shellsort-knuth
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Shellovo řazení, přírůstky 3h + 1

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth?file=algorithms%2Fshellsort-knuth%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů řazeními vkládáním přes klíče vzdálené h, pro klesající přírůstky 1, 4, 13, 40, 121, … (h = 3h + 1, Knuthova posloupnost) menší než n: každý průchod uspořádá klíče vzdálené h a poslední, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## Proč na tom záleží

Řazení vkládáním je pomalé na seznamu, který má daleko k seřazení, protože každý klíč se posouvá
o jedno místo. Shellovo řazení, které Donald Shell publikoval v roce 1959, nechá klíče nejdřív
cestovat daleko: řadí vkládáním klíče vzdálené h pro klesající posloupnost přírůstků, takže když
přírůstek klesne na 1, poslední průchod (obyčejné řazení vkládáním) najde skoro každý klíč blízko
jeho místa. Metoda má pár řádků, řadí na místě a nepotřebuje rekurzi, a proto se dodnes objevuje
ve vestavěném kódu a ve standardních knihovnách malých systémů. Její cena závisí na přírůstcích;
Knuthovy 1, 4, 13, 40, 121, …, každý trojnásobek předchozího plus jedna, se snadno tvoří a mají
dokázaný nejhorší případ O(n^(3/2)) srovnání.

## Jak to funguje

`gaps` vypisuje přírůstky v pořadí, v jakém se použijí. Srovnání je jeden klíč proti klíči o h míst dříve; posun i vložení jsou po jednom zápisu do pole. Seřazený vstup nezapíše nic a udělá n − h srovnání na každý přírůstek h. Posloupnost dává v nejhorším případě O(n^(3/2)) srovnání. Dlouhé přesuny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod pro jeden přírůstek h menší než n: přírůstek, srovnání jeho h-řazení, klíče, které posunul o h míst, a jeho zápisy do pole (posuny a vložení). Součty řádků jsou celkové počty.

### Krok za krokem

1. Vytvoř přírůstky h = 1, 4, 13, 40, … menší než n a použij je od největšího.
2. Pro jeden přírůstek h projdi klíče od pozice h do konce; každý klíč vyjmi.
3. Porovnej ho s klíčem o h míst dříve; dokud je ten větší, posuň ho o h míst doprava (jeden zápis) a vrať se o h míst zpět.
4. Vlož klíč do mezery, u které se zastavil (ještě jeden zápis, pokud se nepohnul, odpadá): klíče vzdálené h jsou teď seřazené, řetězec po řetězci.
5. Opakuj s dalším menším přírůstkem; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## Předpoklady

- keys je seznam nejvýše 1024 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 1024 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `gaps` | seznam celých čísel |
| `n` | celé číslo |
| `shifts` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, gap, shifts, step, writes) |
| `writes` | celé číslo |

## Složitost

**O(n^(3/2)) v nejhorším případě pro tuto posloupnost**

Mez počítá srovnání a zápisy do pole. Na seřazeném vstupu každý průchod porovná každý klíč jednou
s klíčem o h míst dříve a nic nepřesune, takže cena je Σ (n − h) srovnání přes přírůstky menší než
n: 461 na 128 klíčích. Na obráceném vstupu odvedou většinu práce velké přírůstky: na 512 klíčích
udělá řazení 4 098 srovnání a 3 106 zápisů, zatímco přímé řazení vkládáním posouvá 130 816krát.
V rámci průchodu jsou posuny inverze každého h-řetězce; průchod nemůže zničit uspořádání, které
vytvořil dřívější, větší průchod, a proto se průchody sčítají na tak málo. Mez O(n^(3/2)) je
nejhorší případ; důkaz průměrného případu této posloupnosti není znám.

```math
C(n) = \sum_{h < n} (n - h)
```

Na seřazených klíčích se porovnání C sčítají jako n minus h přes všechny přírůstky h.

## Cíle učení

- Sleduj, jak každé h-řazení přesouvá klíče o h míst najednou, takže závěrečnému 1-řazení zbývá málo práce.
- Napočítej Σ(n − h) srovnání přes přírůstky h < n a žádný zápis na vstupu Already sorted.
- Změř v laboratoři růst počitadel, poctivou zkoušku posloupnosti přírůstků.

## Časté omyly

- Průměrný případ posloupnosti 3h + 1 je dokázaný; ve skutečnosti dokázaný není, dokázaný je jen nejhorší případ.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni přírůstky, počet srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý průchod stopy.
- **lose-the-key** · Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **doubling-increments** · Tvoř přírůstky podle h = 2h + 1 místo h = 3h + 1. Výstup je stále seřazený, protože poslední průchod je úplné řazení vkládáním; spusť to a přečti, které vlastnosti nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth), zvol **Krok** a
spusť referenční požadavek níže, pak čti každý průchod: jeho přírůstek, srovnání, klíče posunuté
o h míst a zápisy. Potom obrať seznam 14 klíčů a spusť znovu: do posloupnosti přibude přírůstek
13 a jeho jediné srovnání přenese největší klíč přes celý seznam najednou. Nakonec seznam nejdřív
seřaď a ověř, že každý průchod udělá n − h srovnání.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `shellsort-knuth-gaps-are-sequence`: přírůstky jsou Knuthovy (3^k − 1)/2 menší než n, od největšího, a končí jedničkou
- `shellsort-knuth-shifts-equal-chain-inversions`: posuny jsou inverze každého h-řetězce, průchod po průchodu, přičemž každý řetězec se poté seřadí
- `shellsort-knuth-comparisons-predicted`: srovnání jsou v každém h-řetězci jeho inverze plus jedno zastavení za každý klíč, který není menší než všechny klíče před ním
- `shellsort-knuth-writes-are-shifts-plus-moved`: zápisy do pole jsou posuny plus jedno vložení za každý klíč, před nímž v jeho řetězci stojí větší klíč
- `shellsort-knuth-rows-consistent`: jeden typovaný řádek na každý přírůstek menší než n, v pořadí, každý přehraný proti předpovězenému průchodu: jeho přírůstek, srovnání, posuny a zápisy; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model Shellova řazení s Knuthovými přírůstky 3h + 1 vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho přírůstky a počty srovnání, posunů a zápisů.

## Poznámky pro výuku

Nech žáky rozdělit seznam ručně na jeho h-řetězce pro h = 4 a každý řetězec seřadit; pak ať
spustí průchod a porovnají. Nezávislé orákulum předpovídá každý průchod přesně takto, řetězec po
řetězci, z inverzí každého řetězce, bez spuštění h-řazení. Pokažená cvičení jsou vybraná tak, aby
výstup mohl stále vypadat správně: přírůstky tvořené podle h = 2h + 1 stále seřadí, protože
poslední průchod je úplné řazení vkládáním, a přesto orákulum odmítne přírůstky i každý řádek
průchodu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací
vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný seznam;
ne že toto Rhai počítá tento model, ani jeho počty.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: přírůstek zapsaný jako h = …, šedý pruh pro srovnání jeho
h-řazení a tenčí jantarový pruh pro klíče, které posunul, oba v měřítku nejpracovitějšího
průchodu. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo průchodu, jeho
přírůstek a počty srovnání, posunů a zápisů slovy a čísly. `steps` ve výsledku drží tytéž řádky
jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Krok se
ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-knuth) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/shellsort-knuth) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth?file=algorithms%2Fshellsort-knuth%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-knuth -` |
| HTTP | `POST /capabilities/algoglyph.shellsort-knuth/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shellsort-knuth` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:665d24b6a69ae490014b5167fe909d393a7ef7e265434b02277b01460914015f` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/shellsort-knuth/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:41193edd50346753e447c21ff52cc1b1e347e4d2fb96942843e8c6a0d0c0ea35` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
