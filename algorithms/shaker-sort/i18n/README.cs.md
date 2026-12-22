---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shaker-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/shaker-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shaker-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Koktejlové řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/shaker-sort?file=algorithms%2Fshaker-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů bublinkovými průchody ve střídavých směrech: průchod dopředu přenese největší klíč okna na jeho pravý konec, průchod zpět nejmenší na levý konec a každý konec okna se posune k poslední výměně, kterou průchod udělal, za klíče, které už jsou v pořadí.

## Proč na tom záleží

Koktejlové řazení opravuje jedinou věc, která zpomaluje bublinkové řazení na téměř seřazeném vstupu: malý klíč u konce, želvu, kterou bublinkové řazení posune za průchod o jedno místo. Koktejlové řazení projde okno dopředu a pak zpět, takže želva dojde domů jediným tahem zpět, a každý konec okna skočí k poslední výměně svého tahu a přeskočí klíče, které už jsou v pořadí. Je to lekce o tom, co taková změna může a nemůže přinést: srovnání ubude, ale každá výměna stále odstraní právě jednu inverzi, takže zápisy jsou stejné jako u bublinkového řazení.

## Jak to funguje

Výměna je mezi sousedy, odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí a srovnání nikdy nepřekročí n(n − 1)/2. Malé klíče u konce („želvy“) urazí celou cestu jediným průchodem zpět. Posune se jen ostře menší pravý klíč: řazení je stabilní.

Každý řádek `steps` je jeden tah, dopředu nebo zpět: průchod, ke kterému patří, okno, které porovnal (`from` až `to`), jeho srovnání a výměny a kam posunul ten konec okna (`bound`). Součty řádků jsou celkové počty.

### Krok za krokem

1. Okno je celý seznam.
2. Tah dopředu: porovnej sousedy okna zleva doprava a vyměň každou dvojici, jejíž pravý klíč je ostře menší (dva zápisy do pole); posuň pravý konec okna k poslední výměně.
3. Tah zpět: porovnej sousedy od nového pravého konce dolů k levému konci a vyměňuj stejně; posuň levý konec k poslední výměně.
4. Opakuj od kroku 2, dokud okno drží aspoň dva klíče.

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
| `exchanges` | celé číslo |
| `n` | celé číslo |
| `passes` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (bound, comparisons, direction, exchanges, from, pass, step, to) |
| `writes` | celé číslo |

## Složitost

**n²/2 srovnání v nejhorším případě**

Mez počítá srovnání a zápisy do pole. Každá výměna je mezi sousedy a odstraní jednu inverzi, takže zápisů je dvojnásobek inverzí, ať tahy dělají cokoli: žádný na seřazeném vstupu, n(n − 1) na obráceném. Srovnání závisí na tom, jak daleko každý konec okna skočí: n − 1 na seřazeném vstupu, kde první tah nic nevymění a okno se uzavře, a nikdy víc než n(n − 1)/2, kterých dosáhne obrácený vstup. Referenční požadavek níže potřebuje 53 srovnání ve 4 průchodech, kde bublinkové řazení potřebuje 66 v 11.

## Cíle učení

- Sleduj, jak se oba konce pásma posunou k poslední výměně svého průchodu, takže želva doputuje doleva jediným průchodem zpět.
- Čti Array writes jako dvojnásobek inverzí, přesně jako u bublinkového řazení; mění se jen srovnání.
- Napočítej n − 1 srovnání na Already sorted a n(n − 1)/2 na Reversed.

## Časté omyly

- Řazení v obou směrech ušetří výměny; každá výměna stále odstraní jednu inverzi a ušetří se jen srovnání.

## Cvičení

- **predict-the-turtle** · Než to spustíš, předpověz, kolik tahů přenese jedničku ze vzdáleného konce dopředu a kolik by potřebovalo obyčejné bublinkové řazení. Pak to spusť a přečti ve stopě tah zpět.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **shrink-by-one** · Nech tah dopředu zkrátit okno o jedno místo místo k jeho poslední výměně. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shaker-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý tah: jeho směr, jeho okno, jeho srovnání a výměny a kam posunul ten konec okna. Potom spusť `[2, 3, 4, 5, 6, 7, 8, 1]` a sleduj, jak první tah zpět přenese jedničku domů šesti výměnami.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `shaker-exchanges-are-inversions`: počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu
- `shaker-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `shaker-comparisons-within-all-pairs`: srovnání nikdy nepřekročí n(n - 1)/2 a rovnají se tomu, co porovnají přehrané tahy
- `shaker-passes-replay`: průchody jsou dvojice tahů dopředu a zpět, které přehrání udělá, než se okno uzavře
- `shaker-rows-consistent`: jeden typovaný řádek na tah, dopředu a zpět se střídají, každý přehraný na vstupu: jeho okno, jeho srovnání, jeho výměny a kam posunul ten konec okna; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model koktejlového řazení, průchody dopředu a zpět přes zmenšující se okno, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty tahů, srovnání, výměn a zápisů.

## Poznámky pro výuku

Pusť stejný vstup bublinkovým a koktejlovým řazením a polož oba údaje Array writes vedle sebe: jsou stejné, protože obě řazení odstraní jednu inverzi za výměnu; liší se jen srovnání. Pokažené cvičení, které zkracuje okno o jedno místo místo k poslední výměně, stále seřadí, a nezávislé orákulum odmítne jeho srovnání. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na tah: světle jantarové pásmo nad oknem, které tah porovnal, a značku tam, kam posunul ten konec okna, zelenou pro tah dopředu a modrou pro tah zpět. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo tahu, jeho průchod, směr, okno, srovnání, výměny a nový konec okna slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat tah po tahu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shaker-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/shaker-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/shaker-sort?file=algorithms%2Fshaker-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shaker-sort -` |
| HTTP | `POST /capabilities/algoglyph.shaker-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shaker-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:c7b33c772a46baa4c4701906398ed905538c3fcb4baf7be1dedef011ddcf88b7` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/shaker-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:198f91a84895a52a4635acff80243d23f2acef218b8585b5a8f4e29ed3c7b0dd` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
