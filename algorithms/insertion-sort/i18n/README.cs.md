---
# Derived by `node scripts/i18n.mjs --write` from algorithms/insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: insertion-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení vkládáním

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/insertion-sort?file=algorithms%2Finsertion-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tak, že bere jeden klíč po druhém a posouvá ho doleva do už seřazeného začátku: větší klíče se posunou o jedno místo doprava, aby mu udělaly místo, a klíč padne do vzniklé mezery.

## Proč na tom záleží

Řazení vkládáním je způsob, jakým většina lidí řadí karty v ruce: vezmi další kartu a posouvej ji
doleva, dokud neleží za kartou, která není větší. V nejhorším případě je kvadratické, a přesto ho
rychlé algoritmy řazení používají na malá podpole, protože jeho práce sleduje nepořádek ve vstupu: na
vstupu, který je už téměř v pořadí, neudělá skoro nic. Je také stabilní, nepotřebuje druhé pole a
každou veličinu, kterou hlásí, lze předpovědět jen ze vstupu, a proto je to nejjasnější místo, kde se
naučit, co je inverze.

## Jak to funguje

Každý řádek `steps` je jedno vložení: klíč, počet srovnání, které stálo, počet klíčů, které posunulo, a pozice, na kterou klíč dopadl. Posun je jeden zápis do pole a stejně tak dopad klíče, který se pohnul, takže `writes` je počet inverzí plus počet klíčů, které se pohnou, a počet srovnání leží mezi počtem inverzí a počtem inverzí plus n − 1. Už seřazený vstup stojí n − 1 srovnání a žádný zápis; obrácený vstup stojí n(n − 1)/2 srovnání. Stejné klíče se nikdy nepředbíhají: řazení je stabilní.

### Krok za krokem

1. Ber první klíč jako seřazený začátek délky jedna.
2. Vezmi další klíč `key` na pozici `i` a porovnej ho s klíčem hned vlevo od něj.
3. Dokud je ten klíč větší než `key`, posuň ho o jedno místo doprava (jeden zápis do pole) a porovnej s dalším klíčem vlevo.
4. Zastav se u prvního klíče, který není větší, nebo na levém konci; vlož `key` do mezery (jeden další zápis, jen pokud se něco posunulo).
5. Opakuj pro každou pozici až po poslední; seřazený začátek pokaždé naroste o jeden klíč a zůstává seřazený.

## Předpoklady

- keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[5, 2, 9, 1, … 10 položek]` | nejvýše 256 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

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

**asi n²/4 srovnání na náhodných klíčích, n na seřazených**

Mez počítá srovnání a zápisy do pole. Každý posun odstraní právě jednu inverzi, tedy dvojici klíčů ve
špatném pořadí, takže počet posunů se rovná počtu inverzí vstupu. Každý klíč po prvním navíc udělá
jedno srovnání, které jeho posun zastaví, ledaže je menší než všechny klíče před ním a dojede až na
levý konec. Už seřazený vstup tedy stojí n − 1 srovnání a žádný zápis, obrácený vstup n(n − 1)/2
srovnání a n(n − 1)/2 + n − 1 zápisů (32 640 a 32 895 na mezi 256 klíčů) a náhodný vstup asi n²/4
od každého.

## Cíle učení

- Napočítej n − 1 srovnání a žádný zápis na Already sorted a n(n − 1)/2 srovnání na Reversed.
- Čti Array writes jako počet inverzí plus počet klíčů, které se pohnou: jeden posun na inverzi a jeden zápis, který posunutý klíč vloží na jeho místo.
- Sleduj, jak Nearly sorted skončí téměř okamžitě, protože práce sleduje inverze.

## Časté omyly

- Řazení vkládáním je kvadratické na každém vstupu; na téměř seřazeném vstupu je jeho práce blízká lineární.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, posunů a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz dopad tak, aby se posunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **equal-keys-pass** · Nech posun předbíhat stejné klíče tím, že se zastaví až u ostře menšího klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tentýž pokažený dopad, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/insertion-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, srovnání a posuny, které stálo, a pozici, na
kterou dopadl. Potom seznam nejdřív seřaď vzestupně a spusť znovu: každý řádek ukáže jedno srovnání a
žádný posun. Nakonec seznam obrať a ověř, že počet posunů je n(n − 1)/2.

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `shifts-equal-inversions`: počet posunů se rovná počtu inverzí vstupu, spočtených řazením slučováním
- `comparisons-equal-inversions-plus-stops`: počet srovnání se rovná počtu inverzí plus jednomu zastavení za každý klíč po prvním, který není menší než všechny klíče před ním
- `writes-equal-shifts-plus-moved`: počet zápisů do pole se rovná počtu inverzí plus počtu klíčů, před kterými stojí větší klíč
- `insertion-rows-consistent`: jeden typovaný řádek na každý klíč po prvním, v pořadí, každý přehraný proti vstupu, a součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model řazení vkládáním vrací vzestupnou permutaci vstupu se stejnou délkou a se stejným počtem výskytů každého klíče; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## Poznámky pro výuku

Nech žáky spočítat inverze krátkého seznamu ručně, než ho spustí, a pak porovnat svůj počet se
`shifts`. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat správně: když se stejné
klíče smějí předbíhat, seznam je stále seřazený, a přesto nezávislé orákulum odmítne počet posunů, a
tak se ztracená stabilita projeví i na obyčejných celých číslech. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu, ne že toto Rhai počítá
tento model; Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, jantarovou barvu nad klíči,
které se posunuly doprava, a zelenou značku na pozici, kam klíč dopadl. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici a počty srovnání a posunů slovy a
čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat
vložení po vložení. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.insertion-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/insertion-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/insertion-sort?file=algorithms%2Finsertion-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[5,2,9,1,5,6,3,8,7,4]}' \| just capabilities invoke algoglyph.insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_insertion-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:34f735110ca149a5e93879df0f76fb50713c8f4035e75af0adff177378f32c20` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/insertion-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:7b875ff0c35d7339e386282921e6176aa62d247492ab943967ebf168d8476951` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
