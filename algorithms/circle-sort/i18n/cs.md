---
schema: algoglyph.i18n/v1
id: circle-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:cdf8580f5efe0892
  summary: sha256:ae52e2d6c30ad5a7
  explanation: sha256:6a9bb67fe03d47e8
  complexity: sha256:2ca2980417939d89
  exercise.predict-the-sweep: sha256:c81bc34fe021ea6d
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.one-sweep-too-many: sha256:23d10845ad55f58a
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.circle-keys-are-integers-512: sha256:d24ccf477ce23a37
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.circle-comparisons-per-sweep-from-n: sha256:5124b5fa3e1a053f
  property.circle-exchanges-replay: sha256:7b747fa41d4b5c48
  property.circle-sweeps-until-quiet: sha256:07e3e70adc3338c0
  property.circle-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.circle-rows-consistent: sha256:47990be6343b5752
  formal.scope: sha256:5c07f91c99f31fe7
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:0ed71dedc87dae99
  steps: sha256:d3e9c8d016d1e1c5
  complexity-interpretation: sha256:6df5c20c10815080
  experiment: sha256:8f7e07455f11d214
  teaching: sha256:3c784714282b110f
  accessibility: sha256:fd4ddf26b2ae92a9
  objective.sweeps: sha256:d92f5bc7691ebf83
  objective.sorted-one-sweep: sha256:719c901cf832392d
  objective.reversed-two-sweeps: sha256:db796296886859f6
  misconception.logarithmic-sweeps: sha256:257d2ec28ca1a48d
---

## title

Kruhové řazení

## summary

Seřadí seznam celočíselných klíčů tahy: porovná a případně vymění první klíč s posledním, druhý s předposledním a tak dál dokola (lichý prostřední klíč s jeho pravým sousedem), pak stejně projde obě poloviny, rekurzivně; celé tahy opakuje, dokud některý nic nevymění.

## explanation

Srovnání jednoho tahu závisí jen na n, takže `comparisons` je `sweeps` krát toto číslo. Každá výměna jsou dva zápisy do pole. Seřazený vstup potřebuje jeden tah; dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden celý tah: jeho srovnání a jeho výměny. Součty řádků jsou celkové počty a jen poslední nic nevymění.

## complexity

n log n v nejlepším případě, průměrný a nejhorší neznámý; dodatečná paměť log n

## exercise.predict-the-sweep

Než to spustíš na sedmi klíčích, spočítej srovnání jednoho tahu: ⌈len/2⌉ pro celý kruh, pak pro každou polovinu až po jednotlivé klíče. Pak to spusť a přečti srovnání každého řádku stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.one-sweep-too-many

Nech řazení vždy udělat druhý tah, než skončí. Výstup je stále seřazený; spusť to na klíčích, které už jsou v pořadí, a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.circle-keys-are-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.circle-comparisons-per-sweep-from-n

srovnání je počet tahů krát to, co porovná jeden tah přes n klíčů, ceil(len / 2) na každý kruh půlicího stromu

## property.circle-exchanges-replay

výměn je tolik, kolik jich tahy udělají při přehrání na vstupu

## property.circle-sweeps-until-quiet

tahy pokračují až do prvního, který nic nevymění

## property.circle-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.circle-rows-consistent

jeden typovaný řádek na tah, každý přehraný na vstupu: jeho srovnání a jeho výměny, klidný jen poslední; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje pro svůj vlastní model nad přirozenými čísly, že tah bez výměny najde klíče seřazené, že každá výměna zvýší omezený vážený součet, takže tahy skončí, a že výsledek je proto jediné vzestupné uspořádání klíčů. Nic nedokazuje, že algorithm.rhai počítá tento model, ani počty, které hlásí, ani jak málo tahů stačí; Rhai je ověřeno shodou s nezávislým orákulem a referenčními případy.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Kruhové řazení porovnává klíče v zrcadlových dvojicích: první s posledním, druhý s předposledním a tak dál směrem ke středu, a pak totéž uvnitř každé poloviny, rekurzivně. Celý tah kruhů se opakuje, dokud některý nic nevymění. Zajímavé je, že tvar tahu, a tedy jeho srovnání, závisí jen na n; na klíčích závisí jen počet tahů, a nikdo nedokázal, kolik jich je potřeba. Je to malý, poctivý příklad algoritmu, který se snadno spouští, a přesto zůstává otevřený k analýze.

## steps

1. Jsou-li méně než dva klíče, skonči.
2. Tah: přes celý seznam porovnej každý klíč s jeho zrcadlem z druhého konce a vyměň je, když je levý větší (dva zápisy do pole); při liché délce porovnej prostřední klíč s jeho pravým sousedem.
3. Rozděl rozsah na dvě poloviny a projdi každou stejně, až po jednotlivé klíče.
4. Pokud celý tah nic nevyměnil, klíče jsou seřazené: skonči. Jinak udělej další tah.

## complexity-interpretation

Mez počítá tahy, srovnání a zápisy do pole. Jeden tah porovná ⌈len/2⌉ dvojic v každém kruhu svého půlicího stromu, což je číslo závislé jen na n, takže srovnání je počet tahů krát toto číslo: jeden tah a (n/2) lg n srovnání na seřazeném vstupu, je-li n mocnina dvou, 12 pro osm klíčů. Každá výměna jsou dva zápisy. Kolik tahů potřebuje nejhorší vstup, není známo: žádná analýza to neomezuje a smlouva jen ověřuje, že tahy skončí u prvního klidného.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/circle-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý tah: jeho srovnání, vždy stejná, a jeho výměny, ubývající k nule. Potom spusť osm klíčů v obráceném pořadí a sleduj, jak je první tah otočí.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky spočítat srovnání jednoho tahu ručně, ⌈len/2⌉ pro celý rozsah a pak pro každou polovinu, dřív než cokoli spustí; každý řádek stopy musí ukázat toto číslo. Pak se zeptej, co se mění od vstupu ke vstupu: jen počet řádků. Pokažené cvičení, které vždy udělá druhý tah, seznam stále seřadí, a nezávislé orákulum odmítne jeho počet tahů. Řekni nahlas, proč tahy skončí, jak to dokazuje soubor v Leanu: každá výměna posune větší klíč doprava, takže součet klíčů vážený jejich pozicemi roste, a růst donekonečna nemůže.

## accessibility

Obrázek kreslí jeden řádek na tah: šedé pásmo nad každou pozicí, kterou tah navštívil, a tmavší jantarový pruh tak dlouhý, kolik výměn tah udělal. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo tahu, jeho srovnání a jeho výměny slovy a čísly a říká, kdy tah našel klíče seřazené. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat tah po tahu. Posuvník Step se ovládá šipkami.

## objective.sweeps

Spočítej tahy v údaji Phase: každý tah udělá stejná srovnání, takže údaj Comparisons je počet tahů krát srovnání jednoho tahu.

## objective.sorted-one-sweep

Sleduj, že Already sorted stojí jeden tah a žádný zápis, (n/2) lg n srovnání, je-li n mocnina dvou.

## objective.reversed-two-sweeps

Sleduj, jak Reversed otočí hned první kruh: dva tahy a 2⌊n/2⌋ zápisů do pole.

## misconception.logarithmic-sweeps

Je známo, že počet tahů je logaritmický; autor to tvrdí bez důkazu a žádná analýza ho neomezuje.
