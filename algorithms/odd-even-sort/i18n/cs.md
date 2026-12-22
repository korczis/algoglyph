---
schema: algoglyph.i18n/v1
id: odd-even-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:a748dd60fd75e393
  summary: sha256:242fdbc2353d0c33
  explanation: sha256:d5e439e8895b0ba6
  complexity: sha256:49f918c0946a6265
  exercise.predict-the-rounds: sha256:8525de06d5aa3645
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.even-round-first: sha256:96e29e0ca4f148a0
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.odd-even-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.odd-even-exchanges-are-inversions: sha256:3c33f327f2425dc5
  property.odd-even-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.odd-even-comparisons-per-round-pair: sha256:b2e202d150cb5a0b
  property.odd-even-rounds-replay: sha256:3910500682a9bf43
  property.odd-even-last-exchange-within-n: sha256:73be68f1c197f72f
  property.odd-even-rows-consistent: sha256:514e8e9ec641830c
  formal.scope: sha256:8ea49c989f5d2858
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:8da42ff6671cbcab
  steps: sha256:cb643509860c3eae
  complexity-interpretation: sha256:53aa3f35d1964f98
  experiment: sha256:e32d2b8878549239
  teaching: sha256:e7e7525b26839282
  accessibility: sha256:9a4dbfb82cbf4f09
  objective.rounds: sha256:d7582a99a53c7156
  objective.writes-are-inversions: sha256:0279869ed0484f6a
  objective.sorted-two-rounds: sha256:6e90efefcf601ca5
  misconception.parallel-less-work: sha256:dd37d9eaf75d62b1
---

## title

Lichosudé transpoziční řazení

## summary

Seřadí seznam celočíselných klíčů koly, která střídají liché dvojice (1, 2), (3, 4), … a sudé dvojice (0, 1), (2, 3), … a vymění každou dvojici v nesprávném pořadí; dvojice jednoho kola jsou disjunktní, takže na paralelním stroji je kolo jeden krok s jedním procesorem na dvojici. Řazení skončí po lichém a sudém kole bez výměny.

## explanation

Každá výměna je mezi sousedy, odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí. n kol vždy stačí (Habermann 1972); toto řazení skončí nejpozději po 2⌈n/2⌉ + 2 kolech, po dvou klidných kolech, která pořadí dokážou. Posune se jen ostře větší levý klíč: řazení je stabilní.

Každý řádek `steps` je jedno kolo: první index jeho dvojic (1 pro lichá, 0 pro sudá), jeho srovnání, jedno na dvojici, a jeho výměny. Součty řádků jsou celkové počty.

## complexity

n v nejlepším případě, n² v průměrném a nejhorším; dodatečná paměť 1

## exercise.predict-the-rounds

Než to spustíš na osmi klíčích v obráceném pořadí, předpověz srovnání lichého a sudého kola dohromady a celkový počet výměn. Pak to spusť a přečti každé kolo stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.even-round-first

Nech každou dvojici kol začít sudými dvojicemi. Výstup je stále seřazený; spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.odd-even-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.odd-even-exchanges-are-inversions

počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu

## property.odd-even-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.odd-even-comparisons-per-round-pair

srovnání je (kola / 2)(n - 1): liché a sudé kolo dohromady porovnají každou sousední dvojici jednou

## property.odd-even-rounds-replay

kol je tolik, kolik jich udělá přehrání, dokud liché i sudé kolo nic nevymění

## property.odd-even-last-exchange-within-n

poslední výměna přijde nejpozději v n-tém kole (Habermann 1972) a je to poslední kolo, ve kterém přehrání vyměňuje

## property.odd-even-rows-consistent

jeden typovaný řádek na kolo, lichá a sudá se střídají, každé přehrané na vstupu: jeho dvojice a jeho výměny; součty řádků jsou celkové počty

## formal.scope

algorithm.lean modeluje řazení v Leanu a dokazuje, že jen přeskupuje klíče, ale jeho vzestupná polovina (OddEvenSort.oddEvenSort_sorted) je otevřený cíl uvedený v config/lean-open-goals.yaml a otevřený cíl není opora: tato smlouva necituje žádný důkaz v Leanu. Rhai je ověřeno jen shodou s nezávislým orákulem a referenčními případy.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Lichosudé transpoziční řazení je bublinkové řazení přeuspořádané pro paralelní hardware. Kolo se dívá jen na dvojice sousedů, které nesdílejí žádný klíč, liché nebo sudé dvojice, takže každou dvojici kola může ve stejném okamžiku seřadit její vlastní procesor. Kola se střídají, dokud liché i sudé kolo nenajdou nic k výměně. Je to nejjednodušší řadicí síť a dobré místo, kde oddělit dvě ceny, které sekvenční kód slévá: kola, kterých je málo, a srovnání, která zůstávají kvadratická.

## steps

1. Jsou-li méně než dva klíče, skonči.
2. Liché kolo: porovnej dvojice (1, 2), (3, 4), … a vyměň každou dvojici, jejíž levý klíč je větší (dva zápisy do pole).
3. Sudé kolo: udělej totéž pro dvojice (0, 1), (2, 3), ….
4. Pokud ani jedno kolo nic nevyměnilo, každá dvojice sousedů je v pořadí: skonči.
5. Jinak opakuj od kroku 2.

## complexity-interpretation

Mez počítá kola, srovnání a zápisy do pole. Liché a sudé kolo dohromady porovnají každou dvojici sousedů jednou, n − 1 srovnání, takže srovnání je počet kol krát (n − 1)/2. Každá výměna je mezi sousedy a odstraní jednu inverzi, takže zápisů je dvojnásobek inverzí, stejně jako u bublinkového řazení. Habermann (1972) dokázal, že n kol seřadí libovolných n klíčů, takže poslední výměna přijde nejpozději v n-tém kole; tento skript pak potřebuje ještě jedno liché a sudé kolo bez výměny, aby věděl, že je hotovo: 2 kola a n − 1 srovnání na seřazeném vstupu.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/odd-even-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každé kolo: liché nebo sudé, jeho srovnání a jeho výměny. Potom spusť osm klíčů v obráceném pořadí a najdi kolo poslední výměny: osmé, jak Habermannova mez dovoluje.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky nakreslit dvojice lichého a sudého kola jako závorky pod seznamem a všimnout si, že závorky jednoho kola nikdy nesdílejí klíč, a právě proto je kolo jeden paralelní krok. Pak porovnej údaj Rounds se srovnáními: málo kol, kvadratická práce. Pokažené cvičení, které začíná každou dvojici kol sudými dvojicemi, seznam stále seřadí; nezávislé orákulum odmítne jeho stopu, protože kola se už nestřídají tak, jak je deklarováno. Řekni nahlas, že soubor v Leanu dokazuje jen to, že kolo přeskupí klíče: že je kola seřadí, je otevřený cíl, a proto tato smlouva necituje žádný důkaz v Leanu.

## accessibility

Obrázek kreslí jeden řádek na kolo: značku za každou dvojici, kterou kolo porovná, zelenou značku na jejím levém klíči, dvojice světle jantarové, když kolo vyměňovalo, a šedé, když bylo klidné. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo kola, zda jsou jeho dvojice liché nebo sudé, jeho srovnání a jeho výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat kolo po kole. Posuvník Step se ovládá šipkami.

## objective.rounds

Sleduj údaj Rounds: každá výměna přijde během prvních n kol a běh skončí nejpozději po 2⌈n/2⌉ + 2.

## objective.writes-are-inversions

Čti Array writes jako dvojnásobek inverzí, stejně jako u bublinkového řazení.

## objective.sorted-two-rounds

Sleduj, jak Already sorted skončí po dvou kolech a n − 1 srovnáních.

## misconception.parallel-less-work

Paralelní kola zmenší celkovou práci; na jednom procesoru zůstává kvadratická a málo je jen kol.
