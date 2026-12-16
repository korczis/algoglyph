---
schema: algoglyph.i18n/v1
id: cartesian-tree-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:f5a52ad03701c786"
  summary: "sha256:e0c6052ebad5daa3"
  explanation: "sha256:7c036fe581f84dc7"
  complexity: "sha256:71d4cfb92ba29bfd"
  exercise.count-the-sorted-case: "sha256:f512f37901385c61"
  exercise.lose-the-key: "sha256:206a5dd8289d453d"
  exercise.pop-equal-keys: "sha256:f6d8365f44ef14ef"
  exercise.check-lies: "sha256:0fbfe6f663e053cb"
  precondition.cartesian-keys-are-integers-512: "sha256:d24ccf477ce23a37"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.cartesian-build-comparisons-closed-form: "sha256:ca2aff44fa500f7c"
  property.cartesian-queue-follows-tree: "sha256:3aab957101c4f2bd"
  property.cartesian-heap-replayed: "sha256:2ae4773c8bb4a11c"
  property.cartesian-writes-are-output: "sha256:8f249c54c792e655"
  property.cartesian-rows-consistent: "sha256:cc8c636a5e405f8e"
  formal.scope: "sha256:ea6ad6131d48cb8e"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:5de0afd058baf6ff"
  steps: "sha256:1b7e88764978483b"
  complexity-interpretation: "sha256:fc535f8d786aa3ff"
  experiment: "sha256:cd68670d38845bf1"
  teaching: "sha256:722932a844335b29"
  accessibility: "sha256:af91a7cf21e38926"
  objective.path-is-linear: "sha256:72dc6201ea1abdfd"
  objective.organ-pipe: "sha256:216e9cac61c439b5"
  objective.build-then-heap: "sha256:b889896f329a517f"
  misconception.heap-is-n-log-n: "sha256:1c53c2c4f1847f59"
---

## title

Řazení kartézským stromem

## summary

Seřadí seznam celočíselných klíčů přes jejich kartézský strom, binární strom, který je min-haldou a jehož průchod v pořadí je vstup, postavený jedním průchodem se zásobníkem podél pravé páteře; pak prioritní fronta začne kořenem a každý krok z ní vyjme nejmenší uzel ve frontě, zapíše jeho klíč a zařadí jeho dva potomky.

## explanation

Srovnání jsou dva klíče proti sobě, na zásobníku nebo v binární haldě fronty. Fronta drží vždy jen potomky už zapsaných uzlů, takže na téměř seřazeném vstupu zůstává malá a řazení stojí O(n log(Osc/n)) srovnání (Levcopoulos a Petersson 1989); `widest_queue` je její největší velikost. Uzly jsou n pomocných zápisů, buňky fronty další, počítané jako buňky, jejichž klíč se mezi dvěma kroky změní; výstup je n zápisů do pole.

Každý řádek `steps` je jeden zapsaný klíč: uzel, který fronta vydala, jeho klíč, velikost fronty poté, co do ní vstoupili potomci uzlu, a srovnání haldy v tomto kroku. Srovnání zásobníku předcházejí prvnímu řádku; pod dvěma klíči se nic nestaví a není žádný řádek.

## complexity

n v nejlepším případě, n log n v průměrném i nejhorším; dodatečná paměť n

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, nejširší frontu a pomocné zápisy na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz výstup tak, aby se klíč zapsal změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.pop-equal-keys

Nech zásobník vyjmout i uzel, jehož klíč se rovná novému, takže kořenem se stane poslední ze stejných nejmenších klíčů. Výstup je stále seřazený; spusť to a přečti, jak nezávislé orákulum odmítne frontu a počty haldy.

## exercise.check-lies

Tentýž pokažený výstup, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.cartesian-keys-are-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.cartesian-build-comparisons-closed-form

srovnání mimo řádky výstupu jsou srovnání zásobníku, (n - R) + (n - 1 - M) jen z klíčů

## property.cartesian-queue-follows-tree

každý krok zapíše uzel z fronty (kořen, nebo potomka už zapsaného uzlu), jehož klíč je nejmenší ve frontě, a fronta naroste o jeho potomky; nejširší fronta je ta největší

## property.cartesian-heap-replayed

srovnání haldy v každém kroku a zápisy do buněk fronty se rovnají druhé binární haldě, spuštěné na tomtéž stromu podle zdokumentovaných pravidel

## property.cartesian-writes-are-output

n zápisů do pole, jeden na každý zapsaný klíč, od dvou klíčů výš; pod nimi žádný

## property.cartesian-rows-consistent

jeden typovaný řádek na každý zapsaný klíč od dvou klíčů výš, očíslovaný v pořadí, každý uzel zapsaný jednou a se svým vlastním klíčem

## formal.scope

Lean dokazuje, že jeho vlastní model, kartézský strom postavený děleními u prvního nejmenšího klíče a vypsaný slučováním svých podstromů, vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, fronty a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení haldou platí n log n na každém vstupu, i na takovém, který už je seřazený. Řazení
kartézským stromem (Levcopoulos a Petersson, 1989) haldu ponechává, ale krmí ji jen tím, co
vyžaduje nepořádek vstupu. Kartézský strom klíčů je min-halda, jejíž průchod v pořadí je vstup;
další klíč k zapsání je vždy kořenem některého dosud nezapsaného podstromu, takže stačí malá
prioritní fronta těchto kořenů. Na seřazeném, obráceném nebo konstantním vstupu je strom jedna
cesta, fronta nikdy nedrží víc než jeden uzel a celé řazení je lineární. Je to nejjasnější příklad
adaptivního řazení, jehož cena se řídí mírou nepořádku, ne jen velikostí.

## steps

1. Postav kartézský strom jedním průchodem zleva doprava se zásobníkem pravé páteře: vyjmi každý uzel, jehož klíč je větší než nový klíč; poslední vyjmutý se stane levým potomkem nového uzlu a nový uzel se stane pravým potomkem uzlu, který zůstal navrchu.
2. Vlož kořen, první nejmenší klíč, do prázdné prioritní fronty (binární haldy podle klíče).
3. Vyjmi z fronty nejmenší uzel a zapiš jeho klíč na výstup (jeden zápis do pole).
4. Vlož do fronty levého a pravého potomka uzlu, pokud je má.
5. Opakuj, dokud nejsou zapsané všechny klíče.

## complexity-interpretation

Mez počítá srovnání, zápisy do pole a pomocné zápisy. Zásobník udělá na každém vstupu o dvou a
více klíčích mezi n − 1 a 2n − 3 srovnáními, protože každý uzel se vloží i vyjme nejvýše jednou.
Fronta pak drží jen kořeny nezapsaných podstromů: na cestě nikdy víc než jeden, takže Already
sorted, Reversed i samé stejné klíče stojí n − 1 srovnání, 511 na mezi 512 klíčů, s 2n − 1
pomocnými zápisy. Na náhodném vstupu fronta roste a každé vyjmutí stojí logaritmus její velikosti,
takže nejhorší případ je O(n log n) a vstup s oscilací Osc stojí O(n log(Osc/n)). Výstup je na
každém vstupu n zápisů do pole.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort), zvol **Step** a
spusť referenční požadavek níže, pak čti každý krok výstupu: uzel, který fronta vydala, jeho klíč,
srovnání haldy v kroku a frontu, která po něm zbyla. Potom spusť `[1, 2, 3, 4, 5, 6, 7, 8]` a
sleduj, jak fronta zůstává na jednom uzlu a srovnání se zastaví na sedmi, a spusť vstup 64 klíčů,
který nejdřív stoupá a pak klesá: 125 srovnání, 2n − 3.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky nakreslit kartézský strom krátkého seznamu ručně, nejmenší klíč v kořeni, klíče před ním
vlevo a klíče za ním vpravo, a pak jen z nákresu předpovědět frontu po každém kroku. Pokažená
cvičení jsou vybraná tak, aby výstup mohl stále vypadat správně: když zásobník vyjímá i stejné
klíče, kořenem se stane poslední ze stejných nejmenších klíčů, seznam je stále seřazený, a přesto
nezávislé orákulum odmítne frontu, protože se uzel zapíše dřív než jeho předek ve stromu, jak ho
popisuje kontrakt, i počty haldy. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní model,
strom postavený děleními a vypsaný slučováním podstromů, vrací vzestupnou permutaci vstupu a že
výstup modelu na každém referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento model.
Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na každý zapsaný klíč: zelenou značku na pozici vstupu uzlu, který
fronta vydala, šedé značky na pozicích už zapsaných a v pruhu vpravo jantarový pruh tak dlouhý, jak
velká je fronta po kroku, v měřítku nejširší fronty. Nic není řečeno jen barvou, protože popisek pod
obrázkem uvádí číslo kroku, jeho klíč, pozici, odkud přišel, srovnání haldy a uzly, které zbyly ve
frontě, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat krok po kroku. Posuvník Step se ovládá šipkami.

## objective.path-is-linear

Spusť Already sorted nebo Reversed s 64 klíči: 63 srovnání, n − 1, a 127 pomocných zápisů, protože strom je jedna cesta.

## objective.organ-pipe

Spusť Organ pipe s 64 klíči: 125 srovnání, 2n − 3, pro vstup, který není ani vzestupný, ani sestupný.

## objective.build-then-heap

Přečti údaj Comparisons, když se údaj Phase přepne na výstup: stavba udělala na každém vstupu mezi n − 1 a 2n − 3 srovnáními; zbytek patří haldě kandidátů.

## misconception.heap-is-n-log-n

Řazení, které vypisuje přes binární haldu, platí n log n na každém vstupu; ve skutečnosti toto řazení na Already sorted, Reversed a samých stejných klíčích udělá n − 1 srovnání.
