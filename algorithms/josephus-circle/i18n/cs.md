---
schema: algoglyph.i18n/v1
id: josephus-circle
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:50b016e6c16bbe77"
  summary: "sha256:e934ca1e8fcade59"
  explanation: "sha256:6e43135c27f92c19"
  complexity: "sha256:cd2282cd8a0a587b"
  exercise.count-one-more: "sha256:14b4e90812c301e7"
  exercise.check-lies: "sha256:0c8e17d611daff19"
  precondition.circle-in-range: "sha256:c390a3c84c9dcb4d"
  property.josephus-survivor-by-recurrence: "sha256:65156d3d327ed8ab"
  property.josephus-order-replays: "sha256:bf8eacf2b3e1a5be"
  property.josephus-everyone-once: "sha256:8dbb819a0dc36121"
  property.josephus-work-counted: "sha256:8f454c91b60cea2e"
  formal.scope: "sha256:4b903be1c3c334a8"
  motivation: "sha256:2088a7f8636b235d"
  steps: "sha256:343793c47bcf78fb"
  complexity-interpretation: "sha256:a96f6b34e0e69654"
  experiment: "sha256:250cb256f35963ec"
  teaching: "sha256:2065ba21a114bd97"
  accessibility: "sha256:516efbe7b4aa4b67"
  objective.one-relink: "sha256:19afadbbc623b52a"
  objective.closed-form: "sha256:70339f762535d2b7"
  misconception.near-the-end: "sha256:c3d45079004150f3"
  misconception.whole-elimination: "sha256:4dcee1d667755949"
---

## title

Josephův problém

## summary

Lidé stojí v kruhu a každý M-tý odejde, dokud nezůstane jediný. Lidé jsou uzly kruhového spojového seznamu uloženého jako pole následníků: odpočítávání projde M − 1 odkazů a M-tý člověk odejde jediným přepojením toho, kdo stojí před ním.

## explanation

`order` vypisuje lidi v pořadí, v jakém odešli, a `survivor` je ten, kdo zůstal. `links` je cena vyřazování, celkem (N − 1)(M − 1) odkazů.

## complexity

(N − 1)(M − 1) kroků po odkazech a N − 1 odebrání

## exercise.count-one-more

Před každým odebráním projdi o jeden odkaz víc, takže odejde každý (M + 1)-tý člověk, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

Stejně chybné počítání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.circle-in-range

people a every jsou celá čísla od 1 do 200, tedy deklarované meze balíčku.

## property.josephus-survivor-by-recurrence

zůstane ten, koho určuje rekurence podle počtu lidí

## property.josephus-order-replays

lidé odcházejí v pořadí, které dává pole zkracované podle indexu

## property.josephus-everyone-once

každý je v pořadí právě jednou, nebo je tím, kdo zůstal

## property.josephus-work-counted

N − 1 odebrání a (N − 1)(M − 1) prošlých odkazů

## formal.scope

Lean dokazuje, že vyřazování na seznamu skončí, že pro každý kruh a každé M zůstane právě ten, koho určuje rekurence z kontroly, a uzavřený vzorec pro M = 2, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## motivation

Rozpočítávadlo se ptá, kdo zůstane, když každý M-tý odejde. Tentýž kruh stojí za cyklickým plánováním,
kde hotové úlohy odcházejí z prstence, a je první lekcí o kruhových spojových seznamech: odebrat
někoho znamená jedno přepojení, ostatní se nikam neposouvají. Ukazuje také, že otázka na dlouhý děj
může mít krátkou odpověď, protože rekurence najde posledního člověka, aniž by se hra hrála.

## steps

1. Spoj lidi do kruhu: každý ukazuje na dalšího a poslední na prvního.
2. Postav se těsně před člověka 1. Projdi M − 1 odkazů.
3. Další člověk odchází: toho, na kom stojíš, přepoj na člověka za ním.
4. Pokračuj z místa, kde stojíš, dokud poslední člověk neukazuje sám na sebe.

Každé kolo odebere jednoho člověka, takže cyklus skončí po N − 1 kolech.

## complexity-interpretation

Mez počítá prošlé odkazy: každé z N − 1 kol jich projde M − 1, ať čísla vyjdou jakkoli, takže nejlepší
a nejhorší případ jsou stejné. Zdvojnásobení kteréhokoli z obou čísel zdvojnásobí práci. Rekurence
v kontrole potřebuje jen N − 1 sčítání a zbytků, určí ale pouze toho, kdo zůstane, a o pořadí neříká nic.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/josephus-circle), zvol **Step** a spusť
referenční požadavek níže: první odejde člověk 5 a zůstane člověk 8. Pak nastav `every` na 2 a zkus
8, 9, 10 a 11 lidí: zůstane 1, 3, 5 a 7. Při 16 lidech je to znovu 1.

```json input
{"people":9,"every":5}
```

## teaching

Než ukážeš kód, zahrajte si to ve třídě a nech žáky zapsat, kdo zůstane pro M = 2 a 1 až 16 lidí:
řadu lichých čísel, která u každé mocniny dvou začíná znovu, mohou najít sami. První pokažené cvičení
projde o jeden odkaz víc, což je častý omyl, protože do počtu patří i ten, u koho odpočítávání končí.
Lean dokazuje rekurenci i vzorec pro M = 2 pro svůj vlastní model; samotný skript kontrolují testy
a orákulum.

## accessibility

Pořadí je ve výsledku seznam čísel, takže čtečka obrazovky může sledovat, kdo kdy odchází. Na obrázku
tětivy spojují každého odebraného s dalším a kroužek označuje toho, na kom odpočítávání stojí; barvy
jen opakují pořadí ze seznamu. Posuvník Step se ovládá šipkami.

## objective.one-relink

Odebírej každého M-tého člověka z kruhového spojového seznamu vždy jediným přepojením.

## objective.closed-form

Porovnej simulaci s uzavřeným vzorcem pro M = 2.

## misconception.near-the-end

Zůstane vždy někdo z konce kruhu; pro M = 2 a mocninu dvou je to první člověk.

## misconception.whole-elimination

K nalezení posledního člověka je nutné celé vyřazování; rekurence podle počtu lidí ho dá v N − 1 krocích.
