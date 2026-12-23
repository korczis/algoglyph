---
schema: algoglyph.i18n/v1
id: double-selection-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:de57eaaa1d887e3e
  summary: sha256:75397c18bd5c422d
  explanation: sha256:45cf880605f82e48
  complexity: sha256:e14e58660e7554f8
  exercise.predict-the-comparisons: sha256:9af8272fd684460a
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.forget-the-moved-maximum: sha256:6135ed43895be0d3
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.double-selection-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.double-selection-passes-are-half-n: sha256:dde959a22b45acb6
  property.double-selection-comparisons-from-records: sha256:293823d9137f5e55
  property.double-selection-exchanges-replay: sha256:90a63cb34652481e
  property.double-selection-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.double-selection-rows-consistent: sha256:8a549c19f9001513
  formal.scope: sha256:f66fd0ccf1a8e3d5
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:63954eb410393c4f
  steps: sha256:9264c54332c1e0d8
  complexity-interpretation: sha256:433776e129e4eb8e
  experiment: sha256:c687ca65aa5de9e7
  teaching: sha256:e59208b248ba8862
  accessibility: sha256:8e1ba587a8b7b8a8
  objective.two-bands: sha256:632ca5e1a96b168b
  objective.comparisons-range: sha256:7cf1f6be723d1582
  objective.writes-bound: sha256:2cb4dbdc5906b309
  misconception.halves-comparisons: sha256:adecd1e8f840ec61
---

## title

Dvojité řazení výběrem

## summary

Seřadí seznam celočíselných klíčů průchody přes neseřazený střed, které najdou jeho minimum a maximum současně a vymění je na oba konce, takže se střed za průchod zkrátí o dva klíče a průchodů je ⌊n/2⌋.

## explanation

Každý klíč průchodu se porovná s dosavadním minimem a, když není menší, s dosavadním maximem: mezi ⌊n²/4⌋ srovnáními (obrácený vstup) a 2⌊n²/4⌋ (seřazený). Průchod udělá nejvýše dvě výměny, každou o dvou zápisech do pole. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod přes střed od `lo` do `hi`: index minima, které našel (nejlevější ze shodných), a maxima (nejpravější), jeho srovnání a jeho výměny. Součty řádků jsou celkové počty.

## complexity

n² v každém případě; dodatečná paměť 1

## exercise.predict-the-comparisons

Než to spustíš na sedmi klíčích v obráceném pořadí, předpověz srovnání: každý klíč průchodu po prvním je nové minimum, takže každý stojí jedno srovnání. Pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.forget-the-moved-maximum

Odstraň opravu pro maximum, které začalo tam, kam jde minimum. Spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.double-selection-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.double-selection-passes-are-half-n

průchodů je floor(n / 2): každý dá jeden klíč na každý konec středu

## property.double-selection-comparisons-from-records

srovnání leží mezi floor(n^2 / 4) a 2 floor(n^2 / 4) a rovnají se 2(hi - lo) na průchod méně nová ostrá minima, která jeho prohledání potká

## property.double-selection-exchanges-replay

výměn je tolik, kolik jich udělají přehrané průchody, nejvýše dvě na průchod

## property.double-selection-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.double-selection-rows-consistent

jeden typovaný řádek na průchod, každý přehraný na vstupu: jeho střed, nejlevější minimum a nejpravější maximum, které našel, jeho srovnání a výměny; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model dvojitého řazení výběrem, ve kterém jdou minimum a maximum středu na jeho konce, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty průchodů, srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Dvojité řazení výběrem spouští řazení výběrem z obou konců zároveň: jedno prohledání neseřazeného středu najde jeho nejmenší i největší klíč a oba se vymění na konce, takže se střed za průchod zkrátí o dva klíče. Je to dobrá zkouška lákavé myšlenky, že nalezení dvou extrémů najednou práci způlí. Způlí průchody, ale klíč, který není novým minimem, se stále musí porovnat s maximem, takže srovnání zůstávají řádu n². Jeden případ vyžaduje pozornost: když maximum začíná tam, kam se chystá jít minimum, první výměna ho přesune.

## steps

1. Střed je celý seznam.
2. Prohledej střed jednou: porovnej každý klíč s dosavadním nejmenším a, když není menší, s dosavadním největším; drž nejlevější minimum a nejpravější maximum.
3. Vyměň minimum na levý konec středu (dva zápisy do pole), pokud už tam není.
4. Pokud bylo maximum na levém konci, právě se přesunulo tam, kde bylo minimum; vyměň ho odtud na pravý konec, pokud už tam není.
5. Zkrať střed o jeden klíč na každém konci a opakuj, dokud drží aspoň dva klíče.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Průchodů je ⌊n/2⌋. Průchod přes střed délky m porovná každý klíč po prvním jednou nebo dvakrát, jednou, když je novým minimem, takže udělá mezi m − 1 a 2(m − 1) srovnáními. Sečteno je to mezi ⌊n²/4⌋ srovnáními na obráceném vstupu, kde je každý klíč novým minimem, a 2⌊n²/4⌋ na seřazeném vstupu. Průchod udělá nejvýše dvě výměny, takže zápisů je nejvýše 4⌊n/2⌋.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/double-selection-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý průchod: jeho střed, minimum a maximum, které našel, jeho srovnání a výměny. Potom spusť `[9, 1, 5, 3, 7]`, kde maximum začíná na levém konci, a přečti, jak ho první průchod přesto umístí.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět srovnání seřazeného a obráceného vstupu stejné délky dřív, než je spustí, a vysvětlit, proč seřazený vstup stojí dvakrát tolik. Pokažené cvičení, které odstraní opravu pro maximum na levém konci, ukazuje, proč oprava existuje: minimum se pak pošle na pravý konec a výstup už není seřazený, což nezávislé orákulum pojmenuje. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na průchod: šedá pásma nad klíči už umístěnými na obou koncích, světle jantarové pásmo nad středem, který průchod prohledal, zelenou značku na minimu a modrou značku na maximu, které našel. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho střed, kde našel minimum a maximum, jeho srovnání a výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se ovládá šipkami.

## objective.two-bands

Sleduj, jak se dvě seřazená pásma uzavírají z obou konců, dva klíče umístěné za průchod.

## objective.comparisons-range

Napočítej mezi ⌊n²/4⌋ srovnáními na Reversed, kde je každý klíč novým minimem, a 2⌊n²/4⌋ na Already sorted, kde se každý klíč porovná i s maximem.

## objective.writes-bound

Sleduj, že Array writes zůstanou nejvýše na 4⌊n/2⌋, dvě výměny na průchod.

## misconception.halves-comparisons

Nalezení obou extrémů v jednom průchodu způlí srovnání; způlí průchody a srovnání zůstávají řádu n².
