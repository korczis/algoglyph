---
schema: algoglyph.i18n/v1
id: pair-insertion-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:22e470d902c7ea23"
  summary: "sha256:5024073616599df9"
  explanation: "sha256:39d2816c57d193d0"
  complexity: "sha256:49f918c0946a6265"
  exercise.count-the-sorted-case: "sha256:a6cc364a7b5d6d72"
  exercise.lose-the-key: "sha256:e191325295439fa8"
  exercise.larger-key-passes-equal-keys: "sha256:e59c9f3a961b5116"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.pair-insertion-keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.pair-insertion-pairs-are-half: "sha256:22cb8bcd65dd5a46"
  property.pair-insertion-comparisons-predicted: "sha256:ae69d228fd043f93"
  property.pair-insertion-writes-predicted: "sha256:27c22b5c2949c798"
  property.pair-insertion-rows-consistent: "sha256:643feb17c8668f2f"
  formal.scope: "sha256:5d664ab03117ccb7"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:7aa36abb26e53147"
  steps: "sha256:5a7e0102b44033ee"
  complexity-interpretation: "sha256:0a3c1b62f9715e95"
  experiment: "sha256:28fb6007c4409986"
  teaching: "sha256:600741fddcc98aaa"
  accessibility: "sha256:1c2e63b3d87edf92"
  objective.two-places-at-once: "sha256:586f595c61ddd578"
  objective.sorted-closed-form: "sha256:5e758dffe0bd0d79"
  objective.compare-with-insertion: "sha256:cc876aabb95d3a1e"
  misconception.stable-like-insertion: "sha256:4df376431fb160a1"
---

## title

Řazení vkládáním po dvojicích

## summary

Seřadí seznam celočíselných klíčů tak, že je vkládá po dvou, jak to dělá dual-pivot quicksort v Javě na malých úsecích: dvojici uspořádá, větší klíč přesune na místo a seřazené klíče přitom posouvá o dvě pozice doprava, pak od toho místa pokračuje menším klíčem a posouvá o jednu, takže klíče, které přeskočí oba, se pohnou jen jednou. Lichý poslední klíč se vloží sám.

## explanation

Srovnání je dvojice sama se sebou nebo klíč proti seřazenému klíči; posun i vložení jsou každý jeden zápis do pole. Na seřazeném vstupu stojí každá dvojice tři srovnání a dva zápisy. Dvojice stejných klíčů se vloží v obráceném pořadí: řazení je nestabilní.

Každý řádek `steps` je jedno vložení: dvojice, na indexu jejího prvního klíče, s větším a menším klíčem, nebo lichého posledního klíče samotného (`single`, oba klíče stejné); se srovnáními a zápisy, které udělalo. Součty řádků jsou celkové počty.

## complexity

n v nejlepším případě, n² v průměrném i nejhorším; pomocná paměť 1

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet dvojic, srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz vložení menšího klíče tak, aby se zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.larger-key-passes-equal-keys

Nech větší klíč každé dvojice přeskakovat i stejné klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.pair-insertion-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.pair-insertion-pairs-are-half

dvojic je ⌊(n − 1)/2⌋: každý klíč po prvním se vkládá se svým sousedem, až na lichý poslední

## property.pair-insertion-comparisons-predicted

počet srovnání je jedno na dvojici, plus přeskoky každého klíče přes větší klíče začátku, plus jedno zastavení za každé procházení, kterému klíče nedošly

## property.pair-insertion-writes-predicted

zápisy do pole jsou posuny (klíče začátku, které každý klíč přeskočí) plus dvě vložení na dvojici a jedno za lichý poslední klíč, pokud se pohnul

## property.pair-insertion-rows-consistent

jeden typovaný řádek na dvojici a jeden za lichý poslední klíč, v pořadí, každý přehraný proti vstupu: kde začíná, jeho větší a menší klíč, jeho srovnání a zápisy; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model řazení vkládáním po dvojicích vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty dvojic, srovnání a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení vkládáním po dvojicích je to řazení vkládáním, které dual-pivot quicksort v Javě spouští na
svých malých úsecích. Bere neseřazené klíče po dvou: jakmile je dvojice uspořádaná, větší klíč
projde seřazený začátek jako první a každý klíč, který přeskočí, se posune rovnou o dvě místa, čímž
udělá místo oběma; menší klíč pak pokračuje od místa, kde se větší zastavil, a posouvá klíče o jedno
místo. Klíč, který dvojice přeskočí společně, se pohne jednou místo dvakrát, takže zápisů ubude,
zatímco srovnání zůstanou jako u přímého vkládání plus jedno na dvojici. Je to malé, skutečné
inženýrské vylepšení a jasný příklad toho, jak se ze stabilního algoritmu stane nestabilní: dvojice
stejných klíčů vyjde v obráceném pořadí.

## steps

1. Považuj první klíč za seřazený začátek délky jedna.
2. Vezmi další dva klíče a porovnej je jednou, aby jeden byl větší a druhý menší.
3. Procházej začátek od pravého konce větším klíčem a každý větší klíč posuň o dvě místa doprava, dokud ho nezastaví klíč, který není větší, nebo začátek nedojde; tam větší klíč vlož.
4. Pokračuj od tohoto místa doleva menším klíčem, každý větší klíč posuň o jedno místo doprava a menší klíč vlož do mezery.
5. Opakuj s další dvojicí; zbude-li na konci jeden klíč, vlož ho sám jako u přímého vkládání.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Každá dvojice stojí jedno srovnání svých dvou klíčů, pak se
větší klíč porovná s každým klíčem začátku, který přeskočí, a s tím, který ho zastaví, a menší klíč
totéž nad klíči, které zbývají. Na už seřazeném vstupu se nic nepřeskakuje: tři srovnání a dva zápisy
na dvojici, tedy 382 srovnání a 254 zápisů na mezi 256 klíčů. Každý posun přenese klíč přes větší
klíč, který ve vstupu stál před ním, takže zápisy jsou inverze plus vložení: na 256 obrácených
klíčích 16 511 srovnání a 16 639 zápisů, stále kvadraticky, jako u každého řazení vkládáním.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort), zvol **Step** a
spusť referenční požadavek níže, pak čti každé vložení: kde dvojice začala, její větší a menší klíč,
její srovnání a zápisy. Potom seznam nejdřív seřaď a spusť znovu: každá dvojice stojí tři srovnání a
dva zápisy a poslední klíč jedno srovnání. Nakonec spusť `[1, 2, 2]` a sleduj, jak dvojice stejných
klíčů vejde jako jedno vložení.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky před krokem na dvojici předpovědět její srovnání a zápisy tak, že spočtou klíče začátku
větší než větší klíč a ty, které leží mezi oběma klíči; pak ať řádek zkontrolují. Pokažená cvičení
jsou vybraná tak, aby výstup mohl stále vypadat správně: když větší klíč přeskakuje i stejné klíče,
seznam je stále seřazený, a přesto nezávislé orákulum odmítne počty srovnání a zápisů, protože se
klíče teď hýbou zbytečně. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model
vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný
seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a referenčními
případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, do kterého klíče vešly,
zelenou značku nad jednou nebo dvěma pozicemi převzatými ze vstupu a tenké jantarové pásmo, jehož
délka odpovídá zápisům vložení. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, dvojici nebo samotný klíč, kde začalo, a počty srovnání a zápisů slovy a čísly. `steps` ve
výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat vložení po vložení.
Posuvník Step se ovládá šipkami.

## objective.two-places-at-once

Sleduj, jak větší klíč každé dvojice posouvá úsek rovnou o dvě místa a menší pak pokračuje po jednom místě.

## objective.sorted-closed-form

Napočítej 3⌊(n − 1)/2⌋ srovnání, o jedno víc pro sudé n, a 2⌊(n − 1)/2⌋ zápisů do pole na vstupu Already sorted: každá dvojice se uspořádá a oba klíče se zapíšou zpět.

## objective.compare-with-insertion

Porovnej v laboratoři zápisy s řazením vkládáním na stejných klíčích.

## misconception.stable-like-insertion

Řazení vkládáním po dvojicích je stabilní jako přímé vkládání; ve skutečnosti dvojice stejných klíčů vyjde obráceně.
