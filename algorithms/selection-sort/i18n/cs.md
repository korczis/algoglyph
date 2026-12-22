---
schema: algoglyph.i18n/v1
id: selection-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:2d46f68164b24c01"
  summary: "sha256:9a6720cdb7505786"
  explanation: "sha256:3fa74ac2d84a9e2d"
  complexity: "sha256:4cd37a3cfc415235"
  exercise.count-the-sorted-case: "sha256:e123a9c05cb80593"
  exercise.lose-the-key: "sha256:7d4c9bedc024f112"
  exercise.rightmost-minimum: "sha256:c84b34f1b05fb4ab"
  exercise.check-lies: "sha256:faaddae7ff1a6b16"
  precondition.selection-keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.comparisons-are-all-pairs: "sha256:3b10cf86cc9f74cc"
  property.exchanges-equal-misplaced-positions: "sha256:45d4ee32f36eb951"
  property.writes-are-two-per-exchange: "sha256:cb50bf132258ead9"
  property.selection-rows-consistent: "sha256:2202447b87c83a0b"
  formal.scope: "sha256:b86b66f47a05f186"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:14d0a92221ab4d22"
  steps: "sha256:ccee0cdbf7bb8f66"
  complexity-interpretation: "sha256:773a9b6d44a3dd07"
  experiment: "sha256:84c42a35fc9dfea9"
  teaching: "sha256:7c8a4ea065a70d65"
  accessibility: "sha256:b0fa56692bcb93fe"
  objective.count-every-pair: "sha256:f8eddb48903a1cff"
  objective.writes-at-most: "sha256:2e7aeade2dde5678"
  misconception.sorted-is-faster: "sha256:d24379d21065bdc5"
---

## title

Řazení výběrem

## summary

Seřadí seznam celočíselných klíčů tak, že pro každou pozici zleva vybere nejmenší klíč ze zbytku a vymění ho na tuto pozici.

## explanation

Průchody porovnají každou dvojici právě jednou: n(n − 1)/2 srovnání na každém vstupu, seřazeném i neseřazeném. Pozice, jejíž minimum už stojí na místě, nestojí nic, každá jiná jednu výměnu o dvou zápisech do pole, takže zápisů nikdy není víc než 2(n − 1) a na seřazeném vstupu není žádný: nejméně výměn ze všech elementárních řazení. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod: pozice, kterou plní, index vybraného minima (při shodě klíčů to nejlevější, takže pozice, která už drží nejmenší klíč, zůstane), tento klíč, počet srovnání jeho prohledání a zda vyměňoval. Součty řádků jsou celkové počty.

## complexity

n²/2 srovnání, n − 1 výměn

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, výměn a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.rightmost-minimum

Nech prohledání ponechat poslední ze shodných minim tím, že se posune i na stejný klíč. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená výměna, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.selection-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.comparisons-are-all-pairs

počet srovnání je n(n - 1)/2 na každém vstupu: každé prohledání porovná každý klíč za svou pozicí jednou

## property.exchanges-equal-misplaced-positions

počet výměn se rovná počtu pozic, které v okamžiku plnění ještě nedrží svůj klíč z referenčního seřazení, přičemž nejlevější ze shodných minim zůstává na místě

## property.writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu, a tedy nejvýše 2(n - 1)

## property.selection-rows-consistent

jeden typovaný řádek na každou pozici kromě poslední, v pořadí, každý přehraný proti vstupu: nejlevější minimum zbytku, jeho prohledání a jeho výměna; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model řazení výběrem vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení výběrem je způsob, jakým řadí člověk, který přehlédne všechno, co zbývá, vybere nejmenší a
položí ho jako další: najdi minimum, vyměň ho na místo, opakuj. Počet jeho srovnání vůbec nezávisí na
vstupu, a proto je to nejjasnější příklad algoritmu, jehož cenu určuje jen velikost vstupu. S
výměnami je to naopak: nejvýše jedna na pozici, celkem nejvýše n − 1, méně než u kteréhokoli jiného
elementárního řazení, a proto má stále smysl tam, kde zápis stojí mnohem víc než srovnání. Je to také
nejprostší příklad nestabilního řazení: jediná dlouhá výměna může přenést klíč přes jiný, stejný
klíč.

## steps

1. Začni na pozici 0; vše od ní až po konec je neseřazený zbytek.
2. Projdi zbytek jednou a porovnej každý klíč s dosud nejmenším nalezeným; ze shodných minim ponech to nejlevější.
3. Pokud toto minimum ještě nestojí na dané pozici, vyměň oba klíče (dva zápisy do pole); jinak nezapisuj nic.
4. Přejdi na další pozici; zaplněný začátek naroste o jeden klíč a drží nejmenší klíče v pořadí.
5. Skonči, když zbývá jediný klíč: je největší a už stojí na místě.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Průchod pro pozici i porovná každý z n − 1 − i klíčů za ní
jednou, takže každý vstup stojí n(n − 1)/2 srovnání: 32 640 na mezi 256 klíčů, seřazený nebo ne.
Průchod vyměňuje jen tehdy, když klíč na jeho pozici není nejmenší ze zbytku, takže výměn je tolik,
kolik pozic ještě nedrží svůj seřazený klíč, když na ně průchod dojde. Na navzájem různých klíčích je
to n minus počet cyklů permutace: žádná na seřazeném vstupu, ⌊n/2⌋ na obráceném vstupu a n − 1 na
rotaci o jedno místo, což je nejhorší případ s 2(n − 1) zápisy.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/selection-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každý průchod: pozici, kterou plní, minimum, které vybral, jeho
srovnání a zda vyměňoval. Potom seznam nejdřív seřaď vzestupně a spusť znovu: srovnání zůstanou na
66 a žádný průchod nevyměňuje. Nakonec spusť `[2, 2, 1]` a sleduj, jak se první dvojka ocitne za
druhou.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět počet srovnání pro libovolný seznam n klíčů, než ho spustí, a pak předpovědět
výměny tak, že projdou seřazený seznam zleva doprava a u každé pozice se zeptají, zda klíč, který tam
už je, je ten, který tam patří. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat
správně: když si prohledání ponechá poslední ze shodných minim místo prvního, seznam je stále
seřazený, a přesto nezávislé orákulum odmítne počet výměn, protože se teď zbytečně vyměňují stejné
klíče. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou
permutaci vstupu, ne že toto Rhai počítá tento model; Rhai je ověřeno shodou s orákulem a
referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na průchod: šedé pásmo nad zaplněným začátkem, světle jantarové pásmo nad
zbytkem, který průchod prohledal, zelenou značku na pozici, kterou plní, a když vyměňoval, jantarovou
značku tam, odkud minimum přišlo. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
průchodu, jeho klíč, pozici, odkud klíč přišel, a počet srovnání slovy a čísly. `steps` ve výsledku
drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník
Step se ovládá šipkami.

## objective.count-every-pair

Napočítej n(n − 1)/2 srovnání na každém vstupu, Already sorted nevyjímaje.

## objective.writes-at-most

Sleduj, že Array writes zůstanou nejvýše 2(n − 1): nejvýše jedna výměna na pozici, po dvou zápisech.

## misconception.sorted-is-faster

Seřazený vstup řazení výběrem zrychlí; ve skutečnosti porovnává přesně stejně a jen zápisy klesnou na nulu.
