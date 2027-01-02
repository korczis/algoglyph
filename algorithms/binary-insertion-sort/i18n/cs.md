---
schema: algoglyph.i18n/v1
id: binary-insertion-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:4d57e8c93739cf38"
  summary: "sha256:50bec808d2142319"
  explanation: "sha256:f48550f88d35ac89"
  complexity: "sha256:4848f22684271fac"
  exercise.count-the-sorted-case: "sha256:acba4bf88ed6ebde"
  exercise.lose-the-key: "sha256:cb52d6433ee0e125"
  exercise.search-before-equal-keys: "sha256:2228cd34f535eea6"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.binary-insertion-keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.binary-insertion-shifts-equal-inversions: "sha256:8d89cd3be842d13f"
  property.binary-insertion-comparisons-are-probes: "sha256:edc304f8e64e82fe"
  property.binary-insertion-writes-equal-inversions-plus-moved: "sha256:f7c31debbb561656"
  property.binary-insertion-rows-consistent: "sha256:81df890d11a0c434"
  formal.scope: "sha256:e8c9be844400cc6d"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:c5e27d8504db8860"
  steps: "sha256:1b7f4c8967611faf"
  complexity-interpretation: "sha256:56d37672bc030ff0"
  experiment: "sha256:67a1b39e8ba37056"
  teaching: "sha256:1830996e30d590b2"
  accessibility: "sha256:4e9e76f06f1777ce"
  objective.fewer-comparisons: "sha256:42d9feaa82e5c1dd"
  objective.writes-unchanged: "sha256:f68083033e8ccb04"
  objective.reversed-full-search: "sha256:ba9b4ccbd78fd87a"
  misconception.n-log-n: "sha256:55b2f930b3f55e05"
---

## title

Binární řazení vkládáním

## summary

Seřadí seznam celočíselných klíčů vkládáním a místo každého klíče v seřazeném začátku najde binárním vyhledáváním: hledání skončí za posledním klíčem, který není větší, větší klíče se posunou o jedno místo doprava a klíč se vloží do mezery.

## explanation

Srovnání je jeden dotaz hledání, takže i-té vložení stojí ⌊lg i⌋ nebo ⌊lg i⌋ + 1 srovnání bez ohledu na pořadí klíčů. Přesuny jsou tytéž jako u přímého vkládání: posun je jeden zápis do pole a stejně tak vložení klíče, který se pohnul, takže `writes` je počet inverzí plus počet klíčů, které se pohnou. Stejné klíče se nikdy nepředběhnou: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, pozice, kterou jeho hledání našlo (za posledním klíčem, který není větší), dotazy tohoto hledání a klíče, které posunulo. Součty řádků jsou celkové počty.

## complexity

n lg n srovnání, n²/4 přesunů

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, posunů a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.search-before-equal-keys

Nech hledání skončit před stejnými klíči místo za nimi. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.binary-insertion-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.binary-insertion-shifts-equal-inversions

počet posunů se rovná počtu inverzí vstupu, spočtených řazením slučováním

## property.binary-insertion-comparisons-are-probes

počet srovnání je součet dotazů půlicího hledání přes i pozic, které končí na pořadí každého klíče, přes všechna vložení

## property.binary-insertion-writes-equal-inversions-plus-moved

zápisy do pole jsou inverze plus jedno vložení za každý klíč, před nímž stojí větší klíč

## property.binary-insertion-rows-consistent

jeden typovaný řádek na každý klíč kromě prvního, v pořadí, každý přehraný proti vstupu: klíč, jeho pozice podle pořadí, dotazy k ní a klíče, které přeskočil; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model binárního řazení vkládáním vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Binární řazení vkládáním se ptá, co řazení vkládáním získá rychlejším hledáním. Seřazený začátek
je uspořádaný, takže místo dalšího klíče lze najít binárním vyhledáváním místo lineární procházky,
a počet srovnání klesne z kvadratického zhruba na n lg n. Přesuny neklesnou vůbec: každý klíč větší
než nový se stále posune o jedno místo doprava. Je to nejprostší příklad algoritmu, jehož dvě ceny
odpovídají různým mírám, a toho, proč počítání „operací“ bez řečení, kterých, vede k omylu. Hodí se
tam, kde je srovnání drahé a přesun levný, třeba u klíčů porovnávaných přes dlouhý řetězec nebo
přes zpětné volání.

## steps

1. Považuj první klíč za seřazený začátek délky jedna.
2. Vezmi další klíč a prohledej seřazený začátek půlením: dotaz na prostřední klíč; je-li nový klíč menší, ponech levou polovinu, jinak pravou.
3. Hledání skončí na pozici za posledním klíčem, který není větší než nový klíč, takže stejné klíče zůstanou v pořadí vstupu.
4. Posuň každý klíč od této pozice do konce začátku o jedno místo doprava (každý jeden zápis) a vlož nový klíč do mezery (ještě jeden zápis, pokud se nepohnul, odpadá).
5. Opakuj, dokud začátek není celý seznam.

## complexity-interpretation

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

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/binary-insertion-sort), zvol **Krok**
a spusť referenční požadavek níže, pak čti každé vložení: klíč, pozici, kterou jeho hledání našlo,
dotazy a klíče, které posunulo. Potom seznam obrať a spusť znovu: dotazů přibude jen málo, zatímco
posuny vyskočí na n(n − 1)/2. Nakonec spusť `[2, 2, 1]` a sleduj, jak druhá dvojka dopadne za
první.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět posuny seznamu před spuštěním spočtením jeho inverzí a dotazy spočtením
půlení začátku; pak ať obojí porovnají s řazením vkládáním na stejném vstupu. Pokažená cvičení jsou
vybraná tak, aby výstup mohl stále vypadat správně: když hledání skončí před stejnými klíči místo
za nimi, seznam je stále seřazený, a přesto nezávislé orákulum odmítne počet posunů, protože se
stejné klíče teď zbytečně předbíhají. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní
seznamový model vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu
je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a
referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, který hledání prošlo,
jantarové pásmo nad klíči, které posunulo, a zelenou značku na pozici, kterou našlo. Nic není řečeno
jen barvou, protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici a počty dotazů a
posunů slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat vložení po vložení. Posuvník Krok se ovládá šipkami.

## objective.fewer-comparisons

Najdi každé místo vložení binárním vyhledáváním a sleduj, jak údaj Comparisons klesne hluboko pod hodnotu řazení vkládáním na stejném vstupu.

## objective.writes-unchanged

Sleduj, že Array writes zůstanou stejné jako u řazení vkládáním, tedy inverze plus klíče, které se pohnou, protože každý větší klíč se stále posune o jedno místo.

## objective.reversed-full-search

Napočítej Σ(⌊lg i⌋ + 1) srovnání na vstupu Reversed, kde každé binární hledání proběhne v plné délce.

## misconception.n-log-n

Binární vyhledávání udělá z řazení vkládáním n log n; ve skutečnosti ubere jen srovnání a zápisy zůstanou kvadratické.
