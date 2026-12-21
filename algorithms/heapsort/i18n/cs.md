---
schema: algoglyph.i18n/v1
id: heapsort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:f8d48957bf4c7ef7"
  summary: "sha256:cff91bd99e7504b1"
  explanation: "sha256:4f55354441035708"
  complexity: "sha256:6008125b4157ca0b"
  exercise.reversed-is-a-heap: "sha256:9b4efb0ecadc3425"
  exercise.sink-to-the-smaller-child: "sha256:2c6099445fdf90f7"
  exercise.forget-the-root-exchange: "sha256:8b2692e9f05c5edd"
  exercise.check-lies: "sha256:b5abb8da3a7801d7"
  precondition.heapsort-keys-integers-512: "sha256:d24ccf477ce23a37"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.heap-is-max-heap: "sha256:f4d4ed1c565bd321"
  property.heap-removals-replay: "sha256:58fb583be8bbe1d0"
  property.heap-work-matches-reference: "sha256:5f6da21d410215cf"
  property.heap-within-bounds: "sha256:14c977803396cece"
  property.heap-writes-twice-exchanges: "sha256:f1eaf42bde8cfcbe"
  formal.scope: "sha256:54962d2f2b5ba6d0"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:729905c866af433f"
  steps: "sha256:e5e3a757893a7588"
  complexity-interpretation: "sha256:9b61509aded4f1e4"
  experiment: "sha256:a4d297020c73d768"
  teaching: "sha256:240196d4a0813035"
  accessibility: "sha256:724be6bb68c048b5"
  objective.reversed-is-a-heap: "sha256:6214db4e92bc37ba"
  objective.read-the-comparisons: "sha256:2963265c13f22f84"
  objective.bottom-up-is-linear: "sha256:bd4b519995699ac0"
  misconception.sorted-is-faster: "sha256:dcff4dadea66555e"
---

## title

Řazení haldou

## summary

Seřadí seznam celočíselných klíčů na místě: zdola nahoru postaví maximovou haldu tak, že nechá klesnout každého rodiče od posledního až po kořen, a pak opakovaně vymění maximum v kořeni s posledním klíčem haldy, zmenší haldu o jeden klíč a nechá klesnout klíč, který kořen nahradil.

## explanation

`heap` je pole po dokončení stavby: každý rodič je alespoň tak velký jako jeho děti a největší klíče leží vlevo. Každý řádek `steps` je jedno odebrání: odebrané maximum, velikost haldy, která zbyla, a počty srovnání a výměn, které stálo jeho klesání. Srovnání je porovnání dvou dětí mezi sebou nebo rodiče s jeho větším dítětem; každá výměna jsou dva zápisy do pole. Obrácený vstup už haldou je, takže stavba udělá n − 1 srovnání a žádnou výměnu; žádný vstup nestojí víc než 2n⌊lg n⌋ srovnání a samé stejné klíče stojí 3n − 6.

## complexity

nejhůře 2 n lg n srovnání, na místě

## exercise.reversed-is-a-heap

Než to spustíš, odhadni počet srovnání a výměn při stavbě na dvanácti klíčích v sestupném pořadí; pak to spusť a přečti počty stavby a každý řádek odebrání.

## exercise.sink-to-the-smaller-child

Pokaz klesání tak, aby se rodič posouval k menšímu dítěti, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.forget-the-root-exchange

Vynech výměnu kořene s posledním klíčem z průběžného součtu, jako by zápisy stály jen výměny při klesání. Seznam je stále seřazený; spusť to a přečti, které počty orákulum odmítne.

## exercise.check-lies

Totéž pokažené klesání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.heapsort-keys-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.heap-is-max-heap

halda po stavbě obsahuje klíče vstupu a každý rodič je alespoň tak velký jako jeho děti

## property.heap-removals-replay

jeden typovaný řádek na každé odebrání, i-té odebrání bere i-tý největší klíč z haldy o n − i klíčích, a řádky spolu se stavbou dávají v součtu celkové počty

## property.heap-work-matches-reference

počty srovnání a výměn, při stavbě i celkem, se rovnají počtům referenčního řazení haldou napsaného odděleně od balíčku

## property.heap-within-bounds

nejvýše 2n⌊lg n⌋ srovnání celkem a nejvýše 2n − 2ν(n) − e₂(n) při stavbě

## property.heap-writes-twice-exchanges

každá výměna jsou dva zápisy do pole a žádný jiný zápis není

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model fáze odebírání řazení haldou, který bere největší zbylý klíč a staví ho za ostatní, vrací vzestupnou permutaci vstupu, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho haldu, klesání či počty.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení haldou je řazení, které je rychlé i v nejhorším případě a nepotřebuje druhé pole: žádný vstup
ho nedonutí k víc než 2n⌊lg n⌋ srovnáním a klíče přesouvá jen výměnami uvnitř pole, které dostalo.
Dělá to tak, že z pole udělá prioritní frontu, binární haldu uloženou po úrovních, a pak se jí n − 1
krát zeptá na maximum. Je to nejjasnější místo, kde vidět, jak datová struktura mění cenu algoritmu:
fáze odebírání je tatáž myšlenka jako řazení výběrem a halda je to, co každou volbu maxima zlevní ze
skenu na lg n.

## steps

1. Čti pole jako binární strom: klíč na pozici k (číslováno od 1) má děti na pozicích 2k a 2k + 1.
2. Postav maximovou haldu zdola nahoru: pro každého rodiče od posledního, pozice ⌊n/2⌋, až po kořen nech jeho klíč klesnout, tedy ho vyměňuj s větším dítětem, dokud je to dítě větší.
3. Vyměň maximum v kořeni s posledním klíčem haldy; ten klíč je teď na svém konečném místě.
4. Zmenši haldu o jeden klíč a nech klesnout klíč, který nahradil kořen, aby se halda obnovila.
5. Opakuj, dokud v haldě nezůstane jediný klíč; pole je pak vzestupné.

## complexity-interpretation

Mez počítá srovnání a výměny, každá výměna jsou dva zápisy do pole. Klesání porovná obě děti a pak
rodiče s větším z nich, takže stojí nejvýše dvě srovnání na úroveň haldy výšky ⌊lg n⌋: celé řazení
udělá nejvýše 2n⌊lg n⌋ srovnání (9 216 na mezi 512 klíčů). Stavba haldy zdola nahoru je levnější, než
vypadá: většina rodičů sedí u listů a klesne jen o úroveň nebo dvě, takže stavba udělá nejvýše
2n − 2ν(n) − e₂(n) srovnání, méně než 2n. Obrácený vstup už haldou je, stavba ho stojí n − 1 srovnání a
žádnou výměnu, a samé stejné klíče stojí celkem 3n − 6 srovnání. Seřazený vstup dobrým případem není:
od haldy má nejdál.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/heapsort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé odebrání: maximum odebrané z kořene, velikost haldy, která
zbyla, a srovnání a výměny, které stálo jeho klesání. Potom seřaď klíče sestupně a spusť znovu: počty
stavby ukážou n − 1 srovnání a žádnou výměnu. Nakonec nastav všechny klíče stejné a ověř, že srovnání
je 3n − 6.

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

## teaching

Nech žáky nakreslit dvanáct klíčů referenčního požadavku jako strom, než ho spustí, a odhadnout, kteří
rodiče při stavbě klesnou. Pokažená cvičení jsou vybraná tak, aby škoda byla buď hlasitá, nebo tichá:
klesání k menšímu dítěti rozbije haldu a s ní i seřazený seznam, kdežto vynechání výměny kořene ze
součtu nechá seznam seřazený a odmítnou ho jen počty. Řekni nahlas, co soubor v Leanu dokazuje: že
jeho vlastní seznamový model fáze odebírání vrací vzestupnou permutaci vstupu, ne že toto Rhai počítá
tento model, ani nic o haldě; Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na odebrání: šedý pruh nad klíči, které jsou ještě v haldě, zelenou značku
na pozici, do které se maximum vymění, a jednu jantarovou čárku za každou výměnu jeho klesání. Nic
není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo odebrání, odebraný klíč, jeho pozici,
počet zbylých klíčů a počty srovnání a výměn slovy a čísly. `steps` ve výsledku drží tytéž řádky jako
data, takže čtečka obrazovky může řazení sledovat odebrání po odebrání. Posuvník Step se ovládá
šipkami.

## objective.reversed-is-a-heap

Spusť Reversed: vstup už je maximová halda, takže stavba udělá n − 1 srovnání a žádný zápis před první výměnou.

## objective.read-the-comparisons

Přečti Comparisons na 512 klíčích: 7 604 na Random permutation, 7 958 na Already sorted a na žádném vstupu nikdy víc než 2n⌊lg n⌋ = 9 216.

## objective.bottom-up-is-linear

Vysvětli, proč stavba haldy zdola nahoru stojí méně než 2n srovnání, kdežto každé z n − 1 odebrání stojí až dvě na úroveň.

## misconception.sorted-is-faster

Seřazený vstup řazení haldou zrychlí; na 512 klíčích stojí Already sorted 7 958 srovnání, víc než 7 604 na Random permutation.
