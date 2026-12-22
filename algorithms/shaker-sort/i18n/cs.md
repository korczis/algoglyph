---
schema: algoglyph.i18n/v1
id: shaker-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:250907795e723277
  summary: sha256:92c9b4a1abb8bcae
  explanation: sha256:2042a6be7faf9640
  complexity: sha256:52b4cd9baaca4343
  exercise.predict-the-turtle: sha256:9364a982cc1855e7
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.shrink-by-one: sha256:e7668586cb20a692
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.shaker-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.shaker-exchanges-are-inversions: sha256:3c33f327f2425dc5
  property.shaker-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.shaker-comparisons-within-all-pairs: sha256:8f89442ef3f6955e
  property.shaker-passes-replay: sha256:f9a87bf745459585
  property.shaker-rows-consistent: sha256:2beb4ba27b9fc2fa
  formal.scope: sha256:8b2334aab74042fe
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:69b8299c8fc938db
  steps: sha256:c705401b88a291fa
  complexity-interpretation: sha256:f9145f17c675367a
  experiment: sha256:2881b9783a5166fd
  teaching: sha256:40a5582b62836d84
  accessibility: sha256:849db50ba5182fde
  objective.both-ends: sha256:66c66d37beb95654
  objective.writes-as-bubble: sha256:26704d978cdd1e5b
  objective.sorted-and-reversed: sha256:afc8fcb54c7f7c46
  misconception.saves-exchanges: sha256:42318e874051a320
---

## title

Koktejlové řazení

## summary

Seřadí seznam celočíselných klíčů bublinkovými průchody ve střídavých směrech: průchod dopředu přenese největší klíč okna na jeho pravý konec, průchod zpět nejmenší na levý konec a každý konec okna se posune k poslední výměně, kterou průchod udělal, za klíče, které už jsou v pořadí.

## explanation

Výměna je mezi sousedy, odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí a srovnání nikdy nepřekročí n(n − 1)/2. Malé klíče u konce („želvy“) urazí celou cestu jediným průchodem zpět. Posune se jen ostře menší pravý klíč: řazení je stabilní.

Každý řádek `steps` je jeden tah, dopředu nebo zpět: průchod, ke kterému patří, okno, které porovnal (`from` až `to`), jeho srovnání a výměny a kam posunul ten konec okna (`bound`). Součty řádků jsou celkové počty.

## complexity

n²/2 srovnání v nejhorším případě

## exercise.predict-the-turtle

Než to spustíš, předpověz, kolik tahů přenese jedničku ze vzdáleného konce dopředu a kolik by potřebovalo obyčejné bublinkové řazení. Pak to spusť a přečti ve stopě tah zpět.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.shrink-by-one

Nech tah dopředu zkrátit okno o jedno místo místo k jeho poslední výměně. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.shaker-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.shaker-exchanges-are-inversions

počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu

## property.shaker-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.shaker-comparisons-within-all-pairs

srovnání nikdy nepřekročí n(n - 1)/2 a rovnají se tomu, co porovnají přehrané tahy

## property.shaker-passes-replay

průchody jsou dvojice tahů dopředu a zpět, které přehrání udělá, než se okno uzavře

## property.shaker-rows-consistent

jeden typovaný řádek na tah, dopředu a zpět se střídají, každý přehraný na vstupu: jeho okno, jeho srovnání, jeho výměny a kam posunul ten konec okna; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model koktejlového řazení, průchody dopředu a zpět přes zmenšující se okno, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty tahů, srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Koktejlové řazení opravuje jedinou věc, která zpomaluje bublinkové řazení na téměř seřazeném vstupu: malý klíč u konce, želvu, kterou bublinkové řazení posune za průchod o jedno místo. Koktejlové řazení projde okno dopředu a pak zpět, takže želva dojde domů jediným tahem zpět, a každý konec okna skočí k poslední výměně svého tahu a přeskočí klíče, které už jsou v pořadí. Je to lekce o tom, co taková změna může a nemůže přinést: srovnání ubude, ale každá výměna stále odstraní právě jednu inverzi, takže zápisy jsou stejné jako u bublinkového řazení.

## steps

1. Okno je celý seznam.
2. Tah dopředu: porovnej sousedy okna zleva doprava a vyměň každou dvojici, jejíž pravý klíč je ostře menší (dva zápisy do pole); posuň pravý konec okna k poslední výměně.
3. Tah zpět: porovnej sousedy od nového pravého konce dolů k levému konci a vyměňuj stejně; posuň levý konec k poslední výměně.
4. Opakuj od kroku 2, dokud okno drží aspoň dva klíče.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Každá výměna je mezi sousedy a odstraní jednu inverzi, takže zápisů je dvojnásobek inverzí, ať tahy dělají cokoli: žádný na seřazeném vstupu, n(n − 1) na obráceném. Srovnání závisí na tom, jak daleko každý konec okna skočí: n − 1 na seřazeném vstupu, kde první tah nic nevymění a okno se uzavře, a nikdy víc než n(n − 1)/2, kterých dosáhne obrácený vstup. Referenční požadavek níže potřebuje 53 srovnání ve 4 průchodech, kde bublinkové řazení potřebuje 66 v 11.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shaker-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý tah: jeho směr, jeho okno, jeho srovnání a výměny a kam posunul ten konec okna. Potom spusť `[2, 3, 4, 5, 6, 7, 8, 1]` a sleduj, jak první tah zpět přenese jedničku domů šesti výměnami.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Pusť stejný vstup bublinkovým a koktejlovým řazením a polož oba údaje Array writes vedle sebe: jsou stejné, protože obě řazení odstraní jednu inverzi za výměnu; liší se jen srovnání. Pokažené cvičení, které zkracuje okno o jedno místo místo k poslední výměně, stále seřadí, a nezávislé orákulum odmítne jeho srovnání. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na tah: světle jantarové pásmo nad oknem, které tah porovnal, a značku tam, kam posunul ten konec okna, zelenou pro tah dopředu a modrou pro tah zpět. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo tahu, jeho průchod, směr, okno, srovnání, výměny a nový konec okna slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat tah po tahu. Posuvník Step se ovládá šipkami.

## objective.both-ends

Sleduj, jak se oba konce pásma posunou k poslední výměně svého průchodu, takže želva doputuje doleva jediným průchodem zpět.

## objective.writes-as-bubble

Čti Array writes jako dvojnásobek inverzí, přesně jako u bublinkového řazení; mění se jen srovnání.

## objective.sorted-and-reversed

Napočítej n − 1 srovnání na Already sorted a n(n − 1)/2 na Reversed.

## misconception.saves-exchanges

Řazení v obou směrech ušetří výměny; každá výměna stále odstraní jednu inverzi a ušetří se jen srovnání.
