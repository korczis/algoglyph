---
schema: algoglyph.i18n/v1
id: shellsort-sedgewick
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:f0bbc9b3b9c0c414"
  summary: "sha256:edd28f351f3580dd"
  explanation: "sha256:3a828efad8dc3c4a"
  complexity: "sha256:092a51eb82462371"
  exercise.count-the-sorted-case: "sha256:1e9028ebe6fdd080"
  exercise.lose-the-key: "sha256:cb52d6433ee0e125"
  exercise.equal-keys-pass: "sha256:9f097a835733686c"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.shellsort-sedgewick-keys-are-integers-1024: "sha256:3e5337f8ecaf25aa"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.shellsort-sedgewick-gaps-are-sequence: "sha256:8f6cf250cf1ecb5f"
  property.shellsort-sedgewick-shifts-equal-chain-inversions: "sha256:5961cd052a0f2d71"
  property.shellsort-sedgewick-comparisons-predicted: "sha256:fd6119ba6fbf1ff7"
  property.shellsort-sedgewick-writes-are-shifts-plus-moved: "sha256:52c70b2e69e6297a"
  property.shellsort-sedgewick-rows-consistent: "sha256:c118ddd5da85868e"
  formal.scope: "sha256:2f8a380010222fd3"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:ac69ba437f315948"
  steps: "sha256:8ab652ac35a5f4d2"
  complexity-interpretation: "sha256:5c7a907ddda2e39d"
  experiment: "sha256:f381260c3189d267"
  teaching: "sha256:78820eb81df54238"
  accessibility: "sha256:61811ce7f5450c83"
  objective.compare-sequences: "sha256:a1856d2994f3c75a"
  objective.sorted-cost: "sha256:41575b6612647d1b"
---

## title

Shellovo řazení, Sedgewickovy přírůstky

## summary

Seřadí seznam celočíselných klíčů řazeními vkládáním přes klíče vzdálené h, pro Sedgewickovy přírůstky z roku 1986 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) menší než n, od největšího; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## explanation

`gaps` vypisuje přírůstky v pořadí, v jakém se použijí. Srovnání je jeden klíč proti klíči o h míst dříve; posun i vložení jsou po jednom zápisu do pole. Seřazený vstup nezapíše nic a udělá n − h srovnání na každý přírůstek h. Posloupnost dává v nejhorším případě O(n^(4/3)) srovnání. Dlouhé přesuny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod pro jeden přírůstek h menší než n: přírůstek, srovnání jeho h-řazení, klíče, které posunul o h míst, a jeho zápisy do pole (posuny a vložení). Součty řádků jsou celkové počty.

## complexity

O(n^(4/3)) v nejhorším případě pro tuto posloupnost

## exercise.count-the-sorted-case

Než to spustíš, odhadni přírůstky, počet srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý průchod stopy.

## exercise.lose-the-key

Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.equal-keys-pass

Nech každé h-řazení přesunout klíč i přes stejný klíč tím, že se zastaví jen u ostře menšího klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.shellsort-sedgewick-keys-are-integers-1024

keys je seznam nejvýše 1024 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.shellsort-sedgewick-gaps-are-sequence

přírůstky jsou Sedgewickovy 4^k + 3·2^(k − 1) + 1 menší než n, od největšího, a končí jedničkou

## property.shellsort-sedgewick-shifts-equal-chain-inversions

posuny jsou inverze každého h-řetězce, průchod po průchodu, přičemž každý řetězec se poté seřadí

## property.shellsort-sedgewick-comparisons-predicted

srovnání jsou v každém h-řetězci jeho inverze plus jedno zastavení za každý klíč, který není menší než všechny klíče před ním

## property.shellsort-sedgewick-writes-are-shifts-plus-moved

zápisy do pole jsou posuny plus jedno vložení za každý klíč, před nímž v jeho řetězci stojí větší klíč

## property.shellsort-sedgewick-rows-consistent

jeden typovaný řádek na každý přírůstek menší než n, v pořadí, každý přehraný proti předpovězenému průchodu: jeho přírůstek, srovnání, posuny a zápisy; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model Shellova řazení se Sedgewickovými přírůstky vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho přírůstky a počty srovnání, posunů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

O rychlosti Shellova řazení rozhodují jeho přírůstky a jejich volba je sama o sobě výzkumný
problém. Posloupnost Roberta Sedgewicka z roku 1986, 1, 8, 23, 77, 281, …, tedy členy
4^k + 3·2^(k − 1) + 1, jako první snížila dokázaný nejhorší případ na O(n^(4/3)) srovnání, pod
O(n^(3/2)) Knuthovy posloupnosti 3h + 1. Tento balíček je totéž řazení vkládáním s mezerami jako
balíček 3h + 1, změněné jsou jen přírůstky, takže je lze porovnat na stejném vstupu a vliv
posloupnosti přímo odečíst. Je to lekce, že cenu algoritmu určují nejen jeho struktura, ale i jeho
konstanty a parametry.

## steps

1. Vytvoř přírůstky 4^k + 3·2^(k − 1) + 1 menší než n (8, 23, 77, 281, …) a použij je od největšího, nakonec 1.
2. Pro jeden přírůstek h projdi klíče od pozice h do konce; každý klíč vyjmi.
3. Porovnej ho s klíčem o h míst dříve; dokud je ten větší, posuň ho o h míst doprava (jeden zápis) a vrať se o h míst zpět.
4. Vlož klíč do mezery, u které se zastavil (ještě jeden zápis, pokud se nepohnul, odpadá): klíče vzdálené h jsou teď seřazené, řetězec po řetězci.
5. Opakuj s dalším menším přírůstkem; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

```math
h_k = 4^k + 3 \cdot 2^{k-1} + 1
```

Pro k = 1, 2, 3 a tak dál dává tento vzorec přírůstky 8, 23, 77; poslední průchod má přírůstek 1.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Na seřazeném vstupu každý průchod porovná každý klíč jednou
s klíčem o h míst dříve a nic nepřesune: Σ (n − h) srovnání přes přírůstky menší než n, 403 na
128 klíčích přes h = 77, 23, 8, 1. Pod devíti klíči je jediným přírůstkem 1, takže tam jde o
obyčejné řazení vkládáním. Na obráceném vstupu s 512 klíči udělá 4 664 srovnání a 4 399 zápisů,
zatímco přímé řazení vkládáním posouvá 130 816krát. V rámci průchodu jsou posuny inverze každého
h-řetězce. Mez O(n^(4/3)) je dokázaný nejhorší případ; na konkrétním vstupu může posloupnost
3h + 1 stále udělat méně, jak ukazuje obrácený případ, a poctivě porovnat posloupnosti umí jen
měření přes mnoho vstupů.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick), zvol **Step**
a spusť referenční požadavek níže, pak čti každý průchod: jeho přírůstek, srovnání, klíče posunuté
o h míst a zápisy. Potom spusť stejný seznam ve
[Shellově řazení 3h + 1](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth) a porovnej
průchody. Nakonec obrať seznam 24 klíčů: do posloupnosti přibude přírůstek 23 a jediným srovnáním
přenese největší klíč přes celý seznam.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky spočítat první přírůstky ze vzorce a říct, které z nich se pro dané n použijí; pak ať
ručně rozdělí seznam na jeho 8-řetězce a každý seřadí. Nezávislé orákulum předpovídá každý průchod
stejně, řetězec po řetězci, z inverzí každého řetězce, bez spuštění h-řazení. Pokažená cvičení jsou
vybraná tak, aby výstup mohl stále vypadat správně: když h-řazení nechá klíč přeskočit stejný
klíč, seznam je stále seřazený, a přesto orákulum odmítne posuny, protože se stejné klíče teď
přesouvají zbytečně. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model
vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný
seznam; ne že toto Rhai počítá tento model, ani jeho počty.

## accessibility

Obrázek kreslí jeden řádek na průchod: přírůstek zapsaný jako h = …, šedý pruh pro srovnání jeho
h-řazení a tenčí jantarový pruh pro klíče, které posunul, oba v měřítku nejpracovitějšího
průchodu. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo průchodu, jeho
přírůstek a počty srovnání, posunů a zápisů slovy a čísly. `steps` ve výsledku drží tytéž řádky
jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se
ovládá šipkami.

## objective.compare-sequences

Spusť průchody vkládáním se Sedgewickovými přírůstky 1, 8, 23, 77, 281, … a porovnej v laboratoři jejich počitadla s posloupností 3h + 1 na jednom vstupu.

## objective.sorted-cost

Napočítej Σ(n − h) srovnání přes její přírůstky h < n a žádný zápis na vstupu Already sorted.
