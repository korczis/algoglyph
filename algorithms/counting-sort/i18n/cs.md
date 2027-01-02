---
schema: algoglyph.i18n/v1
id: counting-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:454e3a2168b6a863"
  summary: "sha256:6d9fa9aa3af8e6a1"
  explanation: "sha256:8739a94c7759f1cf"
  complexity: "sha256:857abd885a58637f"
  exercise.predict-the-counts: "sha256:41bdd469d6b2667f"
  exercise.lose-the-key: "sha256:3946d027da54d9dc"
  exercise.distribute-from-the-back: "sha256:cf048768eb2b117e"
  exercise.count-the-table: "sha256:a7fac7bd91853ac2"
  exercise.check-lies: "sha256:0a57f2ac710d618e"
  precondition.counting-sort-keys-in-range: "sha256:b232bd684f99f3eb"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.counting-sort-counts-tally: "sha256:344e0b8720a798cf"
  property.counting-sort-starts-prefix-sums: "sha256:5be48c6675992657"
  property.counting-sort-placements-stable: "sha256:342211c07442eb01"
  property.counting-sort-work-closed-form: "sha256:4bc8c97fa32540aa"
  formal.scope: "sha256:c038c99ba7544045"
  param.keys: "sha256:ece017e91d2dce55"
  param.range: "sha256:02740953a39dcb55"
  motivation: "sha256:f93888a37a941ff3"
  steps: "sha256:d1bb625edf97c783"
  complexity-interpretation: "sha256:1d402d3ba2f73760"
  experiment: "sha256:a3fbed46722c0c9a"
  teaching: "sha256:5ae2aacbbf037be8"
  accessibility: "sha256:8e9bdd0ccd13cbef"
  objective.read-the-counters: "sha256:b3d6aec41e523c2d"
  objective.counts-become-addresses: "sha256:c05f41b6080545fb"
  objective.order-does-not-matter: "sha256:1cdc8ae94dc7a934"
  misconception.counting-compares: "sha256:0d7b3dc6cc78d19a"
---

## title

Řazení počítáním podle klíče

## summary

Seřadí celočíselné klíče z rozsahu 0 až R − 1, aniž by je porovnávalo: spočítá každý klíč, z počtů udělá počáteční pozice a rozdělí klíče do pomocného pole, každý rovnou na další volné místo svého vlastního klíče; pak pomocné pole zkopíruje zpět.

## explanation

`counts` drží, kolikrát se který klíč vyskytuje, a `starts`, kde jeho běh ve výsledku začíná. Každý řádek `placed` je jeden klíč vstupu, v pořadí vstupu, a pozice `to`, na kterou byl zapsán: stejné klíče si zachovají pořadí, takže řazení je stabilní, a to je krok, který LSD radix sort opakuje jednou pro každou číslici. Žádné porovnání tu není; každý vstup o n klíčích stojí n zápisů do pomocného pole a n zápisů do pole, ať jsou seřazené jakkoli, a rozsah klíčů se projeví jen v tabulce počtů.

## complexity

n + R operací pro klíče v 0..R−1

## exercise.predict-the-counts

Než to spustíš, zapiš si tabulku počtů a počáteční pozice čtrnácti klíčů níže; pak to spusť a porovnej každý řádek umístění se svými počátečními pozicemi.

## exercise.lose-the-key

Pokaz rozdělování tak, aby se každý klíč zapsal na své místo změněný o jedničku, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.distribute-from-the-back

Rozděluj klíče od posledního k prvnímu, každý stále na další volné místo jeho klíče. Výsledek je stále seřazený; spusť to, přečti, kterou vlastnost orákulum odmítne, a proč by to samotná celá čísla nikdy neukázala.

## exercise.count-the-table

Vykazuj i aktualizace tabulky počtů jako zápisy do pomocného pole, jako by každá hodnota klíče stála jeden zápis. Spusť to a přečti, k jakému uzavřenému vzorci orákulum počítadla drží.

## exercise.check-lies

Totéž pokažené rozdělování, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.counting-sort-keys-in-range

range je celé číslo od 1 do 1024 a keys seznam nejvýše 4096 celých čísel, každé od 0 do range − 1, tedy deklarované meze balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.counting-sort-counts-tally

tabulka počtů má jednu položku na každou hodnotu klíče a každá udává, kolikrát se ten klíč vyskytuje ve vstupu

## property.counting-sort-starts-prefix-sums

počáteční pozice každého klíče je počet menších klíčů ve vstupu

## property.counting-sort-placements-stable

jeden typovaný řádek na každý klíč vstupu, v pořadí vstupu, každý posílá svůj klíč na pozici, kterou mu dává stabilní řazení, a výsledek tam ten klíč drží

## property.counting-sort-work-closed-form

žádné porovnání, n zápisů do pomocného pole a n zápisů do pole pro n klíčů, ať jsou seřazené jakkoli

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model řazení počítáním, jeden běh na každou hodnotu klíče dlouhý jako její počet, je vzestupný, zachovává počet každé hodnoty klíče a je permutací každého vstupu, jehož klíče leží pod rozsahem, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počáteční pozice, umístění (stabilitu) či počty zápisů.

## param.keys

celočíselné klíče, každý v 0 až R − 1

## param.range

každý klíč leží v 0 až R − 1

## motivation

Řazení počítáním podle klíče řadí, aniž by porovnalo dva klíče: když jsou klíče malá celá čísla,
hodnota klíče může posloužit jako adresa. Je to řazení, které prolomí dolní mez n lg n řazení
porovnáváním, a ukazuje přesně proč: ta mez počítá porovnání a toto řazení žádné nedělá. Je také
stabilní, stejné klíče si drží pořadí ze vstupu, a právě díky tomu ho LSD radix sort může spustit
jednou pro každou číslici a řadit dlouhé klíče po číslicích. Cenou je tabulka počtů velká jako rozsah
klíčů a druhé pole velké jako vstup.

## steps

1. Spočítej, kolikrát se ve vstupu vyskytuje každá hodnota klíče 0 až R − 1.
2. Udělej z počtů počáteční pozice: běh klíče v začíná za všemi menšími klíči, na součtu počtů pod v.
3. Ber klíče v pořadí vstupu a každý zapiš na další volné místo jeho vlastního běhu v pomocném poli; další volné místo toho běhu se tím posune o jedno.
4. Zkopíruj pomocné pole zpět do vstupního pole.

```math
s_v = \sum_{u < v} c_u
```

Úsek klíče v začíná na místě s, součtu počtů c všech menších klíčů.

## complexity-interpretation

Mez počítá zápisy do pole a do pomocného pole. Každý klíč se zapíše jednou do pomocného pole a jednou
zpět, takže každý vstup o n klíčích stojí přesně n zápisů do pomocného pole a n zápisů do pole, ať
jsou seřazené jakkoli, a žádné porovnání. Rozsah klíčů R se projeví jen v tabulce počtů a jejích
prefixových součtech, celkem n + R operací; plocha tu tabulku nekreslí ani nepočítá. Když je R mnohem
větší než n, tabulka převáží, a proto radix sort dělí dlouhý klíč na číslice z malého rozsahu.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/counting-sort), zvol **Krok** a spusť
referenční požadavek níže, pak čti každé umístění: pozici ve vstupu, klíč a pozici v pomocném poli,
kam se zapíše. Porovnej pozice čtyř klíčů rovných 3: rostou v pořadí vstupu. Potom klíče nejdřív
seřaď a spusť znovu: počítadla se nezmění.

```json input
{"range":6,"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3]}
```

## teaching

Nech žáky zapsat tabulku počtů a počáteční pozice referenčního požadavku ručně, než ho spustí, a pak
porovnat každý řádek umístění se svými počátečními pozicemi. Pokažená cvičení jsou vybraná tak, aby
výstup mohl stále vypadat správně: rozdělování od posledního klíče k prvnímu dá stále seřazený seznam
celých čísel a jen řádky umístění ukážou, že si stejné klíče prohodily pořadí, a tak se ztracená
stabilita projeví, i když se řadí jen celá čísla. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní seznamový model, jeden běh na hodnotu klíče, je vzestupný a zachovává počet každého klíče, ne
že toto Rhai počítá tento model, ani nic o jeho umístěních; Rhai je ověřeno shodou s orákulem a
referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na každý klíč vstupu: šedou značku na jeho pozici ve vstupu, zelenou značku
na pozici v pomocném poli, kam se zapíše, a čáru mezi nimi. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí číslo umístění, klíč, jeho pozici ve vstupu a jeho cílovou pozici slovy a
čísly. `placed` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může rozdělování
sledovat klíč po klíči. Posuvník Krok se ovládá šipkami.

## objective.read-the-counters

Čti počítadla na libovolném vstupu o n klíčích: žádné porovnání, n Auxiliary writes za rozdělení a n Array writes za kopii zpět, 512 od každého na 512 klíčích.

## objective.counts-become-addresses

Vysvětli, jak počty, převedené na počáteční pozice, pošlou každý klíč rovnou na jeho vlastní místo v pomocném poli.

## objective.order-does-not-matter

Vysvětli, proč se kreslená cena nemění s pořadím klíčů a kde se projeví rozsah klíčů R: v tabulce počtů, kterou plocha nekreslí ani nepočítá.

## misconception.counting-compares

Řazení počítáním porovnává klíče, aby našlo jejich místa; počítadlo porovnání zůstává na každém vstupu na nule, protože hodnota klíče je jeho adresa.
