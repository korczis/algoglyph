---
schema: algoglyph.i18n/v1
id: insertion-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:d0eb8a7ed3146397"
  summary: "sha256:1deb775243190117"
  explanation: "sha256:92fe87ce4d4f47ec"
  complexity: "sha256:983bdb1cf2275ce9"
  exercise.count-the-sorted-case: "sha256:acba4bf88ed6ebde"
  exercise.lose-the-key: "sha256:cb52d6433ee0e125"
  exercise.equal-keys-pass: "sha256:ae3db08e5ea3caa0"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.shifts-equal-inversions: "sha256:8d89cd3be842d13f"
  property.comparisons-equal-inversions-plus-stops: "sha256:79894cce9914db39"
  property.writes-equal-shifts-plus-moved: "sha256:ea6af0d97db773a6"
  property.insertion-rows-consistent: "sha256:7be714bd7e604703"
  formal.scope: "sha256:7c86952f3c2c9cb7"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:7c6e44ff915d6dac"
  steps: "sha256:ae3dd672117038e6"
  complexity-interpretation: "sha256:485e8184cc5333fc"
  experiment: "sha256:96493ee4a9546f85"
  teaching: "sha256:a77e73751b784e48"
  accessibility: "sha256:f14e41f5f459926f"
  objective.count-best-and-worst: "sha256:79a522a427fccb02"
  objective.writes-are-inversions: "sha256:38762f61179f82c2"
  objective.nearly-sorted: "sha256:6298c2789bc47cff"
  misconception.always-quadratic: "sha256:d383dc8811e53c32"
---

## title

Řazení vkládáním

## summary

Seřadí seznam celočíselných klíčů tak, že bere jeden klíč po druhém a posouvá ho doleva do už seřazeného začátku: větší klíče se posunou o jedno místo doprava, aby mu udělaly místo, a klíč padne do vzniklé mezery.

## explanation

Každý řádek `steps` je jedno vložení: klíč, počet srovnání, které stálo, počet klíčů, které posunulo, a pozice, na kterou klíč dopadl. Posun je jeden zápis do pole a stejně tak dopad klíče, který se pohnul, takže `writes` je počet inverzí plus počet klíčů, které se pohnou, a počet srovnání leží mezi počtem inverzí a počtem inverzí plus n − 1. Už seřazený vstup stojí n − 1 srovnání a žádný zápis; obrácený vstup stojí n(n − 1)/2 srovnání. Stejné klíče se nikdy nepředbíhají: řazení je stabilní.

## complexity

asi n²/4 srovnání na náhodných klíčích, n na seřazených

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, posunů a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz dopad tak, aby se posunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.equal-keys-pass

Nech posun předbíhat stejné klíče tím, že se zastaví až u ostře menšího klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tentýž pokažený dopad, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.shifts-equal-inversions

počet posunů se rovná počtu inverzí vstupu, spočtených řazením slučováním

## property.comparisons-equal-inversions-plus-stops

počet srovnání se rovná počtu inverzí plus jednomu zastavení za každý klíč po prvním, který není menší než všechny klíče před ním

## property.writes-equal-shifts-plus-moved

počet zápisů do pole se rovná počtu inverzí plus počtu klíčů, před kterými stojí větší klíč

## property.insertion-rows-consistent

jeden typovaný řádek na každý klíč po prvním, v pořadí, každý přehraný proti vstupu, a součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model řazení vkládáním vrací vzestupnou permutaci vstupu se stejnou délkou a se stejným počtem výskytů každého klíče; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení vkládáním je způsob, jakým většina lidí řadí karty v ruce: vezmi další kartu a posouvej ji
doleva, dokud neleží za kartou, která není větší. V nejhorším případě je kvadratické, a přesto ho
rychlé algoritmy řazení používají na malá podpole, protože jeho práce sleduje nepořádek ve vstupu: na
vstupu, který je už téměř v pořadí, neudělá skoro nic. Je také stabilní, nepotřebuje druhé pole a
každou veličinu, kterou hlásí, lze předpovědět jen ze vstupu, a proto je to nejjasnější místo, kde se
naučit, co je inverze.

## steps

1. Ber první klíč jako seřazený začátek délky jedna.
2. Vezmi další klíč `key` na pozici `i` a porovnej ho s klíčem hned vlevo od něj.
3. Dokud je ten klíč větší než `key`, posuň ho o jedno místo doprava (jeden zápis do pole) a porovnej s dalším klíčem vlevo.
4. Zastav se u prvního klíče, který není větší, nebo na levém konci; vlož `key` do mezery (jeden další zápis, jen pokud se něco posunulo).
5. Opakuj pro každou pozici až po poslední; seřazený začátek pokaždé naroste o jeden klíč a zůstává seřazený.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Každý posun odstraní právě jednu inverzi, tedy dvojici klíčů ve
špatném pořadí, takže počet posunů se rovná počtu inverzí vstupu. Každý klíč po prvním navíc udělá
jedno srovnání, které jeho posun zastaví, ledaže je menší než všechny klíče před ním a dojede až na
levý konec. Už seřazený vstup tedy stojí n − 1 srovnání a žádný zápis, obrácený vstup n(n − 1)/2
srovnání a n(n − 1)/2 + n − 1 zápisů (32 640 a 32 895 na mezi 256 klíčů) a náhodný vstup asi n²/4
od každého.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/insertion-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, srovnání a posuny, které stálo, a pozici, na
kterou dopadl. Potom seznam nejdřív seřaď vzestupně a spusť znovu: každý řádek ukáže jedno srovnání a
žádný posun. Nakonec seznam obrať a ověř, že počet posunů je n(n − 1)/2.

```json input
{"keys":[5,2,9,1,5,6,3,8,7,4]}
```

## teaching

Nech žáky spočítat inverze krátkého seznamu ručně, než ho spustí, a pak porovnat svůj počet se
`shifts`. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat správně: když se stejné
klíče smějí předbíhat, seznam je stále seřazený, a přesto nezávislé orákulum odmítne počet posunů, a
tak se ztracená stabilita projeví i na obyčejných celých číslech. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu, ne že toto Rhai počítá
tento model; Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, jantarovou barvu nad klíči,
které se posunuly doprava, a zelenou značku na pozici, kam klíč dopadl. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici a počty srovnání a posunů slovy a
čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat
vložení po vložení. Posuvník Step se ovládá šipkami.

## objective.count-best-and-worst

Napočítej n − 1 srovnání a žádný zápis na Already sorted a n(n − 1)/2 srovnání na Reversed.

## objective.writes-are-inversions

Čti Array writes jako počet inverzí plus počet klíčů, které se pohnou: jeden posun na inverzi a jeden zápis, který posunutý klíč vloží na jeho místo.

## objective.nearly-sorted

Sleduj, jak Nearly sorted skončí téměř okamžitě, protože práce sleduje inverze.

## misconception.always-quadratic

Řazení vkládáním je kvadratické na každém vstupu; na téměř seřazeném vstupu je jeho práce blízká lineární.
