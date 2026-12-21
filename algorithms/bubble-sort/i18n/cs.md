---
schema: algoglyph.i18n/v1
id: bubble-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:2707f87bb0b27a0a
  summary: sha256:137960ab18dd98f1
  explanation: sha256:e57642345c816645
  complexity: sha256:52b4cd9baaca4343
  exercise.predict-the-passes: sha256:245802d214bf9878
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.exchange-equal-keys: sha256:ccef379febf55098
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.bubble-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.bubble-exchanges-are-inversions: sha256:3c33f327f2425dc5
  property.bubble-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.bubble-passes-from-inversion-table: sha256:c80a4391dc98b87f
  property.bubble-comparisons-shrink-per-pass: sha256:259c988218147189
  property.bubble-rows-consistent: sha256:e5f98c67fcf6e0ad
  formal.scope: sha256:7fed47772c334115
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:6ccbdda43994ea5c
  steps: sha256:c8f620f9bd64a0a2
  complexity-interpretation: sha256:60e055db9cb3c25c
  experiment: sha256:2744a20471e8f0c9
  teaching: sha256:ecaa6aaef3c07d83
  accessibility: sha256:53ce8f87d8922dba
  objective.sorted-one-pass: sha256:a9a0b1394496d3c3
  objective.writes-are-inversions: sha256:b471000528e9c148
  objective.turtle: sha256:8fd299d1d30681f1
  misconception.early-exit: sha256:975cc1c89cb530c3
---

## title

Bublinkové řazení

## summary

Seřadí seznam celočíselných klíčů průchody přes neseřazený začátek, ve kterých vymění každou sousední dvojici v nesprávném pořadí: každý průchod přenese největší klíč začátku na jeho konec, začátek se zkrátí o jedno místo a řazení skončí po průchodu bez výměny.

## explanation

Výměna jsou dva zápisy do pole a odstraní právě jednu inverzi, takže `writes` je dvojnásobek počtu inverzí bez ohledu na pořadí průchodů. Seřazený vstup potřebuje jeden průchod s n − 1 srovnáními; obrácený vstup n(n − 1)/2. Posune se jen ostře menší pravý klíč: řazení je stabilní.

Každý řádek `steps` je jeden průchod: poslední pozice, kam jeho okno sahá (`hi`), srovnání a výměny, které provedl, a klíč, který nechal na `hi`, což je konečný klíč té pozice. Součty řádků jsou celkové počty.

## complexity

n²/2 srovnání v nejhorším případě

## exercise.predict-the-passes

Než to spustíš, spočítej u každého klíče, kolik větších klíčů stojí před ním; předpověz počet průchodů jako největší z těchto čísel plus jedna a počet výměn jako jejich součet. Pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.exchange-equal-keys

Nech každý průchod vyměňovat i stejné sousedy. Výstup je stále seřazený; spusť to na klíčích s opakováním a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.bubble-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.bubble-exchanges-are-inversions

počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu

## property.bubble-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.bubble-passes-from-inversion-table

průchodů je o jeden víc než největší počet větších klíčů před některým klíčem, nejvýše n - 1

## property.bubble-comparisons-shrink-per-pass

srovnání je n - 1 + n - 2 + ... přes všechny průchody: každý průchod skončí o místo dřív

## property.bubble-rows-consistent

jeden typovaný řádek na průchod, v pořadí: konec jeho okna, jeho srovnání, výměny, které předpovídá tabulka inverzí, a konečný klíč, který nechá na konci okna; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model bublinkového řazení, průchody přenášející největší klíč na konec, dokud některý nic nevymění, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn, průchodů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Bublinkové řazení je řazení, které většina lidí potká jako první: projdi seznam, prohoď dva sousedy, kdykoli jsou v nesprávném pořadí, a procházej znovu, dokud se nic nepohne. Stojí za studium, protože jeho práci lze přesně přečíst ze vstupu. Každá výměna sousedů odstraní jednu inverzi, dvojici klíčů v nesprávném pořadí, takže zápisy určují data; a každý průchod posune každý klíč, před kterým ještě stojí větší klíč, právě o jedno místo doleva, takže počet průchodů určuje klíč, před kterým stojí nejvíc větších klíčů. Proto ho také zdrží malý klíč u konce, želva: cestuje o jedno místo za průchod.

## steps

1. Okno je celý seznam.
2. Projdi okno zleva a porovnej každou dvojici sousedů; vyměň je, když je pravý klíč ostře menší (dva zápisy do pole).
3. Průchod přenesl největší klíč okna na jeho konec, kde zůstane: zkrať okno o jedno místo.
4. Pokud průchod nic nevyměnil, každá dvojice sousedů je v pořadí: skonči.
5. Jinak opakuj od kroku 2, dokud okno drží aspoň dva klíče.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Průchod p porovná n − p dvojic, takže srovnání závisí jen na tom, kolik průchodů proběhne: n − 1 na seřazeném vstupu (jeden klidný průchod), n(n − 1)/2 na obráceném vstupu, 32 640 na mezi 256 klíčů. Výměn je přesně tolik, kolik má vstup inverzí, ať průchody jdou v jakémkoli pořadí, takže zápisů je dvojnásobek inverzí: žádný na seřazeném vstupu, n(n − 1) na obráceném. Průchodů je o jeden víc než největší počet větších klíčů, které stojí před jediným klíčem, nejvýše však n − 1: želva na vzdáleném konci osmi klíčů jich potřebuje sedm.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bubble-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý průchod: kde končí jeho okno, jeho srovnání a výměny a klíč, který usadí. Potom přesuň jedničku na konec jinak seřazeného seznamu, `[2, 3, 4, 5, 6, 7, 8, 1]`, a sleduj, jak každý průchod vymění právě jednou.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky napsat pod každý klíč, kolik větších klíčů stojí před ním, a z této řady čísel předpovědět průchody a výměny dřív, než cokoli spustí; stopa pak předpověď ověří řádek po řádku. Pokažené cvičení, které vyměňuje i stejné sousedy, seznam stále seřadí, a v tom je jeho smysl: nezávislé orákulum ho odmítne, protože výměny už se nerovnají inverzím a řazení přišlo o stabilitu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na průchod: světle jantarové pásmo nad oknem, které průchod prošel, zelenou značku na konci okna, kam průchod usadil svůj největší klíč, a šedé pásmo nad klíči, které už jsou usazené. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho okno, srovnání, výměny a usazený klíč slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se ovládá šipkami.

## objective.sorted-one-pass

Napočítej n − 1 srovnání a žádný zápis na Already sorted, kde první průchod nic nevymění a běh skončí.

## objective.writes-are-inversions

Čti Array writes jako dvojnásobek inverzí vstupu: každá výměna sousedů odstraní právě jednu.

## objective.turtle

Sleduj, jak se malý klíč u pravého konce, želva, posune za průchod jen o jedno místo.

## misconception.early-exit

Předčasný konec udělá z bublinkového řazení konkurenceschopný algoritmus; pomáhá jen na téměř seřazeném vstupu a jinde je řazení vkládáním rychlejší.
