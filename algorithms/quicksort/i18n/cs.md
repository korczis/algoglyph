---
schema: algoglyph.i18n/v1
id: quicksort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
identical:
  - title
translates:
  title: "sha256:1e3fe609666f593d"
  summary: "sha256:a08346a53e5a9a28"
  explanation: "sha256:bd07da3017878d5c"
  complexity: "sha256:10fd959392bf38ca"
  exercise.lose-the-pivot: "sha256:e303c1ae9f069742"
  exercise.check-lies: "sha256:69c215eb5cc4639d"
  precondition.keys-are-integers-512: "sha256:d24ccf477ce23a37"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.agrees-with-counting-sort: "sha256:a60ba1cd2a3fea27"
  property.partition-rows-consistent: "sha256:bec56102d7bf6510"
  property.comparisons-within-worst-case: "sha256:b6e3fe05f88e2627"
  formal.scope: "sha256:7f49eb7550a9e890"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:639303aa9569b4de"
  steps: "sha256:191ad024965a5ba7"
  complexity-interpretation: "sha256:2371382b0293a832"
  experiment: "sha256:1f16b9a7798800b6"
  teaching: "sha256:abce71e14d42b0d8"
  accessibility: "sha256:9954d7fab936b505"
  objective.partition: "sha256:5c0cf18004ddd7c8"
  objective.bad-pivot: "sha256:42af5c0203ed575d"
  misconception.always-nlogn: "sha256:e7ad993f81cccd45"
  misconception.pivot-stays: "sha256:f7fb10a1348b8fe8"
  misconception.equal-keys: "sha256:aae5395d94e1cbeb"
---

## title

Quicksort

## summary

Seřadí seznam celočíselných klíčů rozdělováním: jako pivot vezme klíč úplně vpravo v podpoli, zleva hledá klíč ne menší a zprava ne větší, vymění je, a když se prohledávání zkříží, vloží pivot mezi obě strany; pak stejně seřadí každou stranu.

## explanation

Každý řádek `steps` je jedno rozdělení: podpole `lo..hi`, jeho pivot, místo `at`, kde pivot skončil, a počet srovnání a výměn, které stálo (vložení pivota se počítá jako výměna). Čekající podpole jsou na zásobníku, menší strana jde první, takže `max_pending` zůstává kolem lg n. S pivotem vpravo je seřazený vstup nejhorší případ: každý pivot je největší klíč svého podpole a n klíčů stojí (n − 1)(n + 4)/2 srovnání, u 512 klíčů 131 838.

## complexity

1,39 n lg n srovnání v průměru, n²/2 v nejhorším případě

## exercise.lose-the-pivot

Pokaz závěrečné umístění tak, aby se pivot zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.check-lies

Totéž pokažené umístění, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.keys-are-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.agrees-with-counting-sort

shoduje se s výsledkem balíčku counting-sort, volaného přes stejné běhové prostředí schopností (pokud to jeho rozsah klíčů 1024 dovolí)

## property.partition-rows-consistent

každý řádek je typované rozdělení, jehož pivot leží na svém místě, a součty řádků jsou celkové počty

## property.comparisons-within-worst-case

nejvýše (n - 1)(n + 4)/2 srovnání: nejhorší případ pivota vpravo

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model quicksortu vrací vzestupnou permutaci vstupu a že výstup, který kontrola ve skriptu přijme, se rovná výsledku modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn, kroků a zásobníku.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení je nejběžnější věc, kterou se s daty dělá, než se hledají, slučují nebo zobrazují. Quicksort
řadí na místě, bez druhého pole, a na náhodném vstupu potřebuje asi 1,39 n lg n srovnání, proto je
výchozím řazením tolika knihoven. Je také nejjasnějším příkladem algoritmu, jehož průměrný a nejhorší
případ se liší: s pivotem vpravo stojí už seřazený vstup n²/2 srovnání.

## steps

1. Vezmi podpole `lo..hi`; má-li méně než dva klíče, je seřazené.
2. Jako pivot `v` vezmi klíč úplně vpravo.
3. Zleva hledej klíč ne menší než `v`, zprava klíč ne větší; vyměň je.
4. Když se prohledávání zkříží, vyměň pivot na místo, kde se potkala: vše vlevo není větší, vše vpravo není menší.
5. Obě strany seřaď stejně, nejdřív menší, aby zásobník čekajících podpolí zůstal hluboký kolem lg n.

## complexity-interpretation

Mez počítá srovnání klíčů. Vyvážený pivot problém zpolovinuje a dává v průměru asi 1,39 n lg n
srovnání; pivot, který je vždy největším klíčem, odloupne jeden klíč na rozdělení a dává
(n − 1)(n + 4)/2, tedy 131 838 u 512 seřazených klíčů. Vzetí menší strany první drží zásobník
čekajících podpolí kolem lg n, ať je vstup jakýkoli.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/quicksort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé rozdělení: podpole, pivot a místo, kde skončil. Potom
seznam nejdřív seřaď vzestupně a porovnej počet srovnání s náhodným případem: objeví se nejhorší
případ. Nakonec přidej opakovaný klíč a ověř, že výstup stále obsahuje každý klíč tolikrát jako vstup.

```json input
{"keys":[44,75,23,43,55,12,64,77,33,18,61,50]}
```

## teaching

Nech žáky odhadnout, kde pivot skončí, před každým rozdělením, a zdůvodnit, proč je seřazený vstup
pro toto pravidlo pivota nejhorší. První pokažené cvičení zapíše pivot zpět změněný: výsledek může
stále vypadat seřazeně, ale nezávislé orákulum jmenuje ztracenou multimnožinu klíčů. Řekni nahlas, co
je dokázáno a co ne: Lean dokazuje svůj vlastní model quicksortu a to, že přijatý výstup je seřazený
vstup; samotný skript je ověřen shodou s referenčním řazením, počtem klíčů v multimnožině
a zdokumentovanou mezí nejhoršího případu, a to je slabší tvrzení než důkaz.

## accessibility

Obrázek kreslí jeden řádek na rozdělení: šedé pásmo nad podpolem a zelenou značku, kde pivot skončil.
Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí rozsah rozdělení, pivot, konečné místo
a počty srovnání a výměn slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může řazení sledovat rozdělení po rozdělení. Posuvník Step se ovládá šipkami.

## objective.partition

Rozděl podpole kolem pivota a řekni, kam pivot dojde.

## objective.bad-pivot

Vysvětli, proč špatný pivot dělá počet srovnání kvadratický.

## misconception.always-nlogn

Quicksort je vždy n log n; s tímto pravidlem pivota je seřazený vstup jeho nejhorším případem.

## misconception.pivot-stays

Pivot skončí tam, kde začal; vyměňuje se na místo, které určuje jeho pořadí, mezi obě strany.

## misconception.equal-keys

Stejné klíče může výměna zahodit nebo zdvojit; multimnožina klíčů se nikdy nemění.
