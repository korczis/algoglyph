---
schema: algoglyph.i18n/v1
id: sort-tapestry
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:30f876a7c1bb1ab0"
  summary: "sha256:9a16a8cb5d1f0d5a"
  explanation: "sha256:ba94e6293377afcb"
  complexity: "sha256:8200a5cade2a5f79"
  exercise.largest-first: "sha256:4d1fd34ff4f22742"
  exercise.skip-a-digit: "sha256:a6644e806f5846e4"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.keys-from-zero-up: "sha256:71de120df6d6f8d1"
  property.rows-hold-the-sorted-keys: "sha256:3d710964c2f4397e"
  property.neighbour-exchanges-count-inversions: "sha256:fc859971fb7d8b44"
  property.costs-recounted-per-method: "sha256:b02a8b8abae863bd"
  formal.scope: "sha256:e713b67c139d1026"
  param.keys: "sha256:c58313b0ee4c2b42"
  motivation: "sha256:aef5e81cbcd24f94"
  steps: "sha256:63407417659062c5"
  complexity-interpretation: "sha256:18618f17c26b6017"
  experiment: "sha256:790b24569a112e0d"
  teaching: "sha256:91c9ad9b80076d01"
  accessibility: "sha256:bd8a28a6a8e924f8"
  objective.radix-without-comparison: "sha256:289874425697b337"
  objective.selection-every-pair: "sha256:8fd51090dac8afd0"
  misconception.every-sort-compares: "sha256:0ce6b47cddd82c80"
  misconception.fewer-comparisons-is-faster: "sha256:679ceebed872ae12"
  misconception.cost-belongs-to-the-method: "sha256:66149b47fccdcb4d"
---

## title

Tapiserie řazení

## summary

Seřadí jeden řádek nezáporných celočíselných klíčů každým z algoritmů tapiserie (bublinkové, koktejlové,
vkládáním, výběrem, Shellovo s Ciurovými kroky, hřebenové, Lomutův quicksort, haldou, slučováním zdola a
radix LSD v základu 4) a postaví jejich náklady vedle sebe, počítané stejně, jako je počítá tapiserie.

## explanation

Každý řádek `algorithms` je jeden algoritmus nad stejnými klíči: jeho porovnání a zápisy, přičemž výměna
jsou dva zápisy a umístění při slučování nebo v radixu jeden, a klíče, které zanechá. Kvadratická řazení
platí n(n − 1)/2 porovnání nebo téměř tolik, řazení typu n log n zhruba n lg n a radix vůbec žádné: jeden
průchod o n zápisech na každou číslici největšího klíče v základu 4.

## complexity

podle algoritmu

## motivation

Pro zábavu neřadí nikdo, ale databáze, tabulky a vyhledávače to dělají celý den a volba metody záleží na
tom, co je drahé: porovnat dva klíče, nebo je přesunout. Tapiserie nechá každou metodu pracovat na stejných
zamíchaných řádcích, takže vzory se dají srovnat jako látka a účty jako čísla.

## steps

1. Vezměte jeden řádek klíčů a každé metodě dejte vlastní kopii.
2. Metodu spusťte a každé porovnání dvou klíčů počítejte jako jedno.
3. Každý klíč zapsaný do řádku počítejte jako jeden zápis, výměna jsou tedy dva.
4. Postavte účty vedle sebe: deset metod, stejný seřazený řádek, deset cen.
5. Opakujte s řádkem už seřazeným, obráceným nebo plným shod a sledujte, čí účet se změní.

## complexity-interpretation

Dvojnásobný řádek zdraží bublinkové, koktejlové řazení a řazení vkládáním na zamíchaných klíčích asi
čtyřikrát, porovnání u řazení výběrem vždy. Slučování, quicksort a řazení haldou narostou o něco víc než
dvakrát. Radix platí délkou klíčů: jeden průchod o n zápisech na každou číslici největšího z nich.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?lang=cs) a spusťte níže
uvedený požadavek, řádek pozpátku. Bublinkové, koktejlové řazení i řazení vkládáním zapíšou 56krát, dvakrát
za každou z 28 dvojic, které stojí obráceně. Potom řádek nejdřív seřaďte ručně a spusťte znovu: tyto tři
nezapíšou nic, zatímco řazení výběrem porovnává přesně tolikrát jako předtím.

```json input
{"keys":[7,6,5,4,3,2,1,0]}
```

## teaching

Dejte skupinám stejně zamíchané karty, každé jednu metodu, a jeden člen ať vede účet. Účty porovnejte, až
všichni skončí. První rozbité cvičení řadí pozpátku za stejnou cenu, takže samotný účet nic nedokazuje;
druhé zapomene číslici a některé klíče nechá na místě jen díky štěstí.

## accessibility

Stopa je tabulka s jedním řádkem na metodu: název, porovnání a zápisy. Tabule kreslí řádky barevně, ale
porovnání, zápisy i počet seřazených řádků uvádí vedle v textu. Metoda se volí v nabídce a velikost řádků
jezdci ovladatelnými šipkami.

## objective.radix-without-comparison

Zvolte Radix LSD v základu 4 při 96 hodnotách na řádek: 0 porovnání a 384 zápisů na řádek, jeden průchod
o n zápisech na každou číslici čísla n − 1 v základu 4, při 96 čtyři.

## objective.selection-every-pair

Zvolte řazení výběrem při 96 hodnotách na řádek: 4 560 porovnání, tedy n(n − 1)/2 na každém řádku, a nejvýš
2(n − 1) zápisů.

## misconception.every-sort-compares

Každé řazení porovnává klíče; radix však seřadí každý řádek bez jediného porovnání, jen zápisy.

## misconception.fewer-comparisons-is-faster

Rychlejší je řazení s méně porovnáními; výměna však stojí dva zápisy a řazení výběrem, na porovnání
nejnáročnější, tu na zamíchaném řádku zapisuje ze všech nejméně.

## misconception.cost-belongs-to-the-method

Náklady patří samotnému algoritmu; patří však algoritmu a vstupu a řazení vkládáním potřebuje na seřazeném
řádku jen n − 1 porovnání.

## exercise.largest-first

Nechte řazení výběrem brát největší klíč místo nejmenšího, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí. Jak jeho řádek vypadá teď a změnil se počet porovnání?

## exercise.skip-a-digit

Nechte radix přeskočit každou druhou číslici v základu 4. Které klíče skončí ve špatném pořadí a proč ne
všechny?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.keys-from-zero-up

keys je seznam nejvýš 192 celých čísel, žádné není záporné.

## property.rows-hold-the-sorted-keys

každá metoda zanechá klíče vstupu ve vzestupném pořadí a metody stojí v pořadí tapiserie

## property.neighbour-exchanges-count-inversions

metody, které vyměňují jen sousedy, zapíšou dvakrát za každou dvojici, která stála obráceně

## property.costs-recounted-per-method

porovnání a zápisy každé metody odpovídají téže metodě napsané znovu

## formal.scope

Lean dokazuje, že kontrola přijme řádek právě tehdy, když je vzestupný a obsahuje každý klíč tolikrát jako
vstup, a že žádný vstup nemá takové řádky dva, a formuluje řádek každého referenčního případu; nic
nedokazuje, že kterýkoli z deseti algoritmů řadí, ani že algorithm.rhai počítá právě tuto kontrolu.

## param.keys

jeden řádek nezáporných celočíselných klíčů v pořadí vstupu
