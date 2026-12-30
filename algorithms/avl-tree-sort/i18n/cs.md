---
schema: algoglyph.i18n/v1
id: avl-tree-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:2ef29c5c55921c4e"
  summary: "sha256:f4fe57ffcbecfca8"
  explanation: "sha256:06b934c5efccc8b1"
  complexity: "sha256:d73d2c722e0d5f9a"
  exercise.count-the-sorted-case: "sha256:d5dfc80c83bf8b4e"
  exercise.lose-the-key: "sha256:e55c957737fbd12a"
  exercise.loosen-the-balance: "sha256:bf916e0a36812ab7"
  exercise.check-lies: "sha256:277ea12f2d3595c7"
  precondition.avl-keys-are-integers-512: "sha256:d24ccf477ce23a37"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.avl-counts-replayed: "sha256:6136caa865fabf0f"
  property.avl-height-within-bound: "sha256:5fb973802202bdc6"
  property.avl-writes-are-walk-and-nodes: "sha256:32d0104c0a4d8604"
  property.avl-rows-consistent: "sha256:8043b4a4915dff5d"
  formal.scope: "sha256:4546ccb7d89c0f9b"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:da11745fee589e4e"
  steps: "sha256:66f9d31b4e6a5acb"
  complexity-interpretation: "sha256:6516cd8d17da2cdf"
  experiment: "sha256:ebe1aa0330c8d9f5"
  teaching: "sha256:92e30738d4289f9a"
  accessibility: "sha256:670d9c048238d57e"
  objective.sorted-at-scale: "sha256:dde0b4aaa27d187e"
  objective.right-spine: "sha256:bb548f063d7d4d50"
  objective.writes-are-n: "sha256:f1d036bdcf09679a"
  misconception.sorted-is-worst: "sha256:f206c173d4682187"
---

## title

Řazení AVL stromem

## summary

Seřadí seznam celočíselných klíčů tak, že je jeden po druhém vkládá do AVL stromu, binárního vyhledávacího stromu, který po každém vložení jednoduchou nebo dvojitou rotací obnoví pravidlo, že se výšky dvou sourozeneckých podstromů liší nejvýše o jedna; pak strom projde v pořadí a klíče zapíše zpět.

## explanation

Srovnání je nový klíč proti uzlu na cestě dolů, takže vložení stojí nejvýše tolik, kolik je strom vysoký, a vyvážení drží výšku pod 1,44 lg(n + 2): O(n log n) srovnání na každém vstupu, seřazeném i obráceném. Každý uzel je při vytvoření jeden pomocný zápis; průchod je n zápisů do pole. Stejné klíče jdou doprava, takže průchod v pořadí zachová jejich pořadí: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, srovnání na jeho cestě dolů, rotace, které vyvážily cestu zpět nahoru (dvojitá rotace se počítá dvakrát), a výška stromu po něm. Součty řádků jsou celkové počty; pod dvěma klíči se žádný strom nestaví a není žádný řádek.

## complexity

n log n v každém případě; dodatečná paměť n

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, rotací a výslednou výšku na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz průchod v pořadí tak, aby se klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.loosen-the-balance

Dovol levému podstromu vyrůst o dvě úrovně výš než jeho sourozenec, než přijde rotace. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tentýž pokažený průchod, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.avl-keys-are-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.avl-counts-replayed

počty srovnání a rotací a výška se rovnají těm z druhého AVL stromu, sestaveného odděleně od skriptu

## property.avl-height-within-bound

strom není vyšší, než může být AVL strom o n uzlech, H(n) z rekurence N(h) = N(h - 1) + N(h - 2) + 1

## property.avl-writes-are-walk-and-nodes

n zápisů do pole (průchod v pořadí) a n pomocných zápisů (jeden uzel na klíč) od dvou klíčů výš, pod nimi žádný

## property.avl-rows-consistent

jeden typovaný řádek na každý klíč od dvou klíčů výš, v pořadí vstupu, každý přehraný proti druhému stromu, přičemž žádné vložení neporovnává častěji, než může být strom před ním vysoký; součty řádků jsou celkové počty a poslední výška je výška stromu

## formal.scope

Lean dokazuje, že jeho vlastní model AVL stromu řadí, že jeho rotace zachovávají pořadí průchodu, že jeho výsledek je vzestupná permutace vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, rotací, výšky a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení stromem je nejjednodušší způsob, jak řadit přes vyhledávací strom: vlož všechny klíče a
pak strom přečti v pořadí. Jeho slabinou je tvar stromu: seřazený vstup udělá z obyčejného
binárního vyhledávacího stromu řetěz a řazení se stane kvadratickým. AVL strom, první vyvážený
vyhledávací strom (Adelson-Velskij a Landis, 1962), opraví tvar po každém vložení rotací, která
změní strom, ale nikdy pořadí, v jakém se čte. Řazení AVL stromem ukazuje, co tato záruka přináší:
O(n log n) srovnání na každém vstupu včetně seřazeného, za cenu n uzlů stromu a několika rotací.

## steps

1. Začni s prázdným stromem.
2. Vezmi další klíč a jdi od kořene dolů, porovnávej ho s každým uzlem: menší klíče jdou doleva, ostatní doprava, takže stejné klíče zachovají pořadí vstupu.
3. Zavěs klíč jako nový list (jeden pomocný zápis) tam, kde cesta skončí.
4. Vrať se po cestě nahoru a aktualizuj výšku každého uzlu; kde se výšky dvou podstromů uzlu liší o dvě, rotuj jednou, pokud nový klíč šel na vnější stranu, nebo dvakrát (dvojitá rotace), pokud šel na vnitřní stranu.
5. Když jsou všechny klíče ve stromu, projdi ho v pořadí a zapiš klíče zpět (každý jeden zápis do pole).

## complexity-interpretation

Mez počítá srovnání, rotace, zápisy do pole a pomocné zápisy. Vložení porovná nový klíč s jedním
uzlem na každé úrovni a rotace drží výšku pod 1,44 lg(n + 2), takže každé vložení stojí O(log n)
srovnání a celé řazení O(n log n) na každém vstupu. Seřazený vstup, nejhorší případ obyčejného
řazení stromem, stojí Σ(⌊lg m⌋ + 1) srovnání přes m = 1..n − 1: 321 při 64 klíčích a 4 097 na mezi
512, kde obyčejné řazení stromem potřebuje 2 016 a 130 816. Průchod i uzly jsou po n zápisech bez
ohledu na pořadí; rotace přepojují uzly a nezapisují žádný klíč.

```math
C(n) = \sum_{m=1}^{n-1} \left( \lfloor \lg m \rfloor + 1 \right)
```

Na seřazených klíčích se porovnání C sčítají přes stromy o m klíčích: délka cesty, kterou nový klíč
projde.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, jeho srovnání, rotace, které strom
vyvážily, a výšku po něm. Potom spusť `[1, 2, 3, 4, 5, 6, 7, 8]` a sleduj, jak rotace drží výšku na
čtyřech, a pak spusť `[1, 2, 3, 5, 6, 4, 7, 8]`, které stojí 18 srovnání, nejvíc ze všech pořadí
osmi klíčů.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět počet srovnání na seřazeném vstupu před spuštěním tak, že nakreslí strom po
každém vložení, a pak ať zkontrolují řádky. Pokažená cvičení jsou vybraná tak, aby výstup mohl
stále vypadat správně: když levá strana smí vyrůst o dvě úrovně výš, než přijde rotace, seznam je
stále seřazený, a přesto nezávislé orákulum odmítne počty srovnání, rotací i výšku, protože strom
už není AVL strom, jak ho popisuje kontrakt. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní model stromu řadí, že jeho rotace zachovávají pořadí průchodu a že výstup modelu na každém
referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou
s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedý pruh tak dlouhý, kolik srovnání klíč udělal, pod ním
zelený pruh tak dlouhý, jak vysoký je strom po něm, v jednom měřítku, a jantarovou značku za každou
rotaci u pravého okraje. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, jeho klíč a počty srovnání, rotací a výšku slovy a čísly. `steps` ve výsledku drží tytéž
řádky jako data, takže čtečka obrazovky může řazení sledovat vložení po vložení. Posuvník Step se
ovládá šipkami.

## objective.sorted-at-scale

Spusť Already sorted s 64 klíči: 321 srovnání, kde obyčejné řazení stromem potřebuje 2 016; při 512 klíčích 4 097 proti 130 816.

## objective.right-spine

Spočti srovnání vstupu Already sorted jako Σ (⌊lg m⌋ + 1) přes m = 1..n − 1: každý nový klíč projde pravou páteří stromu, který rotace drží vyvážený.

## objective.writes-are-n

Přečti Array writes a Auxiliary writes: po n na každém vstupu; rotace přepojují uzly a nezapisují žádný klíč.

## misconception.sorted-is-worst

Already sorted je nejhorší vstup, stejně jako u obyčejného řazení stromem; ve skutečnosti při osmi klíčích stojí 17 srovnání, zatímco nejhorší permutace 18, což je mez výšky AVL stromu.
