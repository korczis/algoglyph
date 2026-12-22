---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bubble-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/bubble-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bubble-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Bublinkové řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bubble-sort?file=algorithms%2Fbubble-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů průchody přes neseřazený začátek, ve kterých vymění každou sousední dvojici v nesprávném pořadí: každý průchod přenese největší klíč začátku na jeho konec, začátek se zkrátí o jedno místo a řazení skončí po průchodu bez výměny.

## Proč na tom záleží

Bublinkové řazení je řazení, které většina lidí potká jako první: projdi seznam, prohoď dva sousedy, kdykoli jsou v nesprávném pořadí, a procházej znovu, dokud se nic nepohne. Stojí za studium, protože jeho práci lze přesně přečíst ze vstupu. Každá výměna sousedů odstraní jednu inverzi, dvojici klíčů v nesprávném pořadí, takže zápisy určují data; a každý průchod posune každý klíč, před kterým ještě stojí větší klíč, právě o jedno místo doleva, takže počet průchodů určuje klíč, před kterým stojí nejvíc větších klíčů. Proto ho také zdrží malý klíč u konce, želva: cestuje o jedno místo za průchod.

## Jak to funguje

Výměna jsou dva zápisy do pole a odstraní právě jednu inverzi, takže `writes` je dvojnásobek počtu inverzí bez ohledu na pořadí průchodů. Seřazený vstup potřebuje jeden průchod s n − 1 srovnáními; obrácený vstup n(n − 1)/2. Posune se jen ostře menší pravý klíč: řazení je stabilní.

Každý řádek `steps` je jeden průchod: poslední pozice, kam jeho okno sahá (`hi`), srovnání a výměny, které provedl, a klíč, který nechal na `hi`, což je konečný klíč té pozice. Součty řádků jsou celkové počty.

### Krok za krokem

1. Okno je celý seznam.
2. Projdi okno zleva a porovnej každou dvojici sousedů; vyměň je, když je pravý klíč ostře menší (dva zápisy do pole).
3. Průchod přenesl největší klíč okna na jeho konec, kde zůstane: zkrať okno o jedno místo.
4. Pokud průchod nic nevyměnil, každá dvojice sousedů je v pořadí: skonči.
5. Jinak opakuj od kroku 2, dokud okno drží aspoň dva klíče.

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
| `steps` | seznam záznamů (comparisons, exchanges, hi, settled, step) |
| `writes` | celé číslo |

## Složitost

**n²/2 srovnání v nejhorším případě**

Mez počítá srovnání a zápisy do pole. Průchod p porovná n − p dvojic, takže srovnání závisí jen na tom, kolik průchodů proběhne: n − 1 na seřazeném vstupu (jeden klidný průchod), n(n − 1)/2 na obráceném vstupu, 32 640 na mezi 256 klíčů. Výměn je přesně tolik, kolik má vstup inverzí, ať průchody jdou v jakémkoli pořadí, takže zápisů je dvojnásobek inverzí: žádný na seřazeném vstupu, n(n − 1) na obráceném. Průchodů je o jeden víc než největší počet větších klíčů, které stojí před jediným klíčem, nejvýše však n − 1: želva na vzdáleném konci osmi klíčů jich potřebuje sedm.

## Cíle učení

- Napočítej n − 1 srovnání a žádný zápis na Already sorted, kde první průchod nic nevymění a běh skončí.
- Čti Array writes jako dvojnásobek inverzí vstupu: každá výměna sousedů odstraní právě jednu.
- Sleduj, jak se malý klíč u pravého konce, želva, posune za průchod jen o jedno místo.

## Časté omyly

- Předčasný konec udělá z bublinkového řazení konkurenceschopný algoritmus; pomáhá jen na téměř seřazeném vstupu a jinde je řazení vkládáním rychlejší.

## Cvičení

- **predict-the-passes** · Než to spustíš, spočítej u každého klíče, kolik větších klíčů stojí před ním; předpověz počet průchodů jako největší z těchto čísel plus jedna a počet výměn jako jejich součet. Pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **exchange-equal-keys** · Nech každý průchod vyměňovat i stejné sousedy. Výstup je stále seřazený; spusť to na klíčích s opakováním a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bubble-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý průchod: kde končí jeho okno, jeho srovnání a výměny a klíč, který usadí. Potom přesuň jedničku na konec jinak seřazeného seznamu, `[2, 3, 4, 5, 6, 7, 8, 1]`, a sleduj, jak každý průchod vymění právě jednou.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `bubble-exchanges-are-inversions`: počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu
- `bubble-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `bubble-passes-from-inversion-table`: průchodů je o jeden víc než největší počet větších klíčů před některým klíčem, nejvýše n - 1
- `bubble-comparisons-shrink-per-pass`: srovnání je n - 1 + n - 2 + ... přes všechny průchody: každý průchod skončí o místo dřív
- `bubble-rows-consistent`: jeden typovaný řádek na průchod, v pořadí: konec jeho okna, jeho srovnání, výměny, které předpovídá tabulka inverzí, a konečný klíč, který nechá na konci okna; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model bublinkového řazení, průchody přenášející největší klíč na konec, dokud některý nic nevymění, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn, průchodů a zápisů.

## Poznámky pro výuku

Nech žáky napsat pod každý klíč, kolik větších klíčů stojí před ním, a z této řady čísel předpovědět průchody a výměny dřív, než cokoli spustí; stopa pak předpověď ověří řádek po řádku. Pokažené cvičení, které vyměňuje i stejné sousedy, seznam stále seřadí, a v tom je jeho smysl: nezávislé orákulum ho odmítne, protože výměny už se nerovnají inverzím a řazení přišlo o stabilitu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: světle jantarové pásmo nad oknem, které průchod prošel, zelenou značku na konci okna, kam průchod usadil svůj největší klíč, a šedé pásmo nad klíči, které už jsou usazené. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho okno, srovnání, výměny a usazený klíč slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bubble-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bubble-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bubble-sort?file=algorithms%2Fbubble-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.bubble-sort -` |
| HTTP | `POST /capabilities/algoglyph.bubble-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bubble-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:4b0ca005de84fc2f6a0968fdc35874ad4220609467a0a59254ab969d27ce9d11` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bubble-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5adb16141ea441e2fd42e0c3304a8cf3cf19823520be592cd074cc3fb0a13406` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
