---
schema: algoglyph.i18n/v1
id: cycle-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:1a0427ae826edc77
  summary: sha256:069cbd2d42d3435a
  explanation: sha256:7d7152b27f9f74fc
  complexity: sha256:e14e58660e7554f8
  exercise.predict-the-writes: sha256:fe7c37397d01c1af
  exercise.skip-no-equal-key: sha256:01ba9c8ac4eef5ae
  exercise.miscount-first-write: sha256:59325c83d668dbbf
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.cycle-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.cycle-writes-are-misplaced-positions: sha256:c301dee92cc808f8
  property.cycle-comparisons-at-least-all-pairs: sha256:8099ba2788a83913
  property.cycle-cycles-replay: sha256:500b50cbde186f43
  property.cycle-rows-consistent: sha256:a5c0910a79e2de42
  formal.scope: sha256:47b3a1481101417a
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:c2a7e7947994d5a4
  steps: sha256:cbc8bb8f37107cfd
  complexity-interpretation: sha256:05d91c9b75f8ceb6
  experiment: sha256:64565b109e4eb351
  teaching: sha256:1d6ad9a6371b33d3
  accessibility: sha256:e1ad1d8d15a115c3
  objective.writes-out-of-place: sha256:8379e61e0fe75c32
  objective.comparisons-quadratic: sha256:2326ef42ec381427
  objective.reversed-cycles: sha256:b4f93ee6ba3640c3
  misconception.few-writes-little-work: sha256:f84bc65061fc482c
---

## title

Cyklické řazení

## summary

Seřadí seznam celočíselných klíčů s nejmenším počtem zápisů do pole: pro každou výchozí pozici spočítá klíče za ní, které jsou menší než klíč na ní, což je konečné místo toho klíče (posunuté za stejné klíče, které už tam leží); zapíše ho tam, zvedne klíč, který vytlačil, a sleduje cyklus, dokud se neuzavře ve výchozí pozici.

## explanation

Každý klíč se zapíše nejvýše jednou, rovnou na své konečné místo, takže `writes` je počet klíčů mimo své místo a nikdy víc než n. Nalezení míst stojí aspoň n(n − 1)/2 srovnání, na seřazeném vstupu přesně tolik. Stejné klíče mohou změnit pořadí: řazení je nestabilní.

Každý řádek `steps` je jedna výchozí pozice (poslední žádnou nepotřebuje): klíč, který držela, zápisy cyklu, který otevřela (žádné, když ten klíč už byl na místě), a srovnání na ni vynaložená. Součty řádků jsou celkové počty.

## complexity

n² v každém případě; dodatečná paměť 1

## exercise.predict-the-writes

Než to spustíš, porovnej klíče s jejich seřazeným pořadím a spočítej pozice, které se liší: tolik zápisů řazení udělá. Pak to spusť a přečti zápisy každého řádku stopy.

## exercise.skip-no-equal-key

Pokaz první krok každého cyklu tak, aby už nepřeskakoval klíče stejné jako ten, který umisťuje, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Výstup je stále seřazený.

## exercise.miscount-first-write

Nech první zápis každého cyklu nezapočítat. Výstup je stále seřazený; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.cycle-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.cycle-writes-are-misplaced-positions

zápisů do pole je tolik, kolik pozic se ve vstupu liší od referenčního seřazení: každý klíč se zapíše jednou, na své konečné místo

## property.cycle-comparisons-at-least-all-pairs

srovnání je aspoň n(n - 1)/2, jen za počítací průchody, a rovnají se tomu, co porovnají přehrané výchozí pozice

## property.cycle-cycles-replay

cykly jsou výchozí pozice, jejichž klíč při jejich dosažení ještě nebyl na místě

## property.cycle-rows-consistent

jeden typovaný řádek na každou výchozí pozici kromě poslední, každý přehraný na vstupu: klíč, který držela, zápisy jejího cyklu a její srovnání; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model cyklického řazení, ve kterém se každý klíč rozmístí na své konečné místo podle počtů menších klíčů, vrací vzestupný seznam s každým klíčem tolikrát jako vstup, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty cyklů, srovnání a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Cyklické řazení minimalizuje jedinou věc: zápisy do pole. Konečné místo každého klíče najde tak, že spočítá klíče menší než on, zapíše ho tam, zvedne klíč, který vytlačil, a pokračuje, dokud se cyklus neuzavře. Každý klíč mimo své místo se zapíše právě jednou, rovnou tam, kam patří, a klíče, který už na místě je, se nikdy nedotkne, takže zápisů je tolik, kolik pozic se ve vstupu a v seřazeném seznamu liší. To je důležité tam, kde je zápis drahý, například u flashové paměti, a má to jasnou cenu: počítání míst stojí na každém vstupu aspoň n(n − 1)/2 srovnání.

## steps

1. Vezmi výchozí pozici 0 a zvedni její klíč.
2. Spočítej klíče za výchozí pozicí, které jsou menší: výchozí pozice plus tento počet je místo klíče; posuň se za stejné klíče, které už tam leží.
3. Je-li tím místem sama výchozí pozice, klíč už je na místě: přejdi k další výchozí pozici.
4. Jinak zapiš klíč na jeho místo (jeden zápis do pole), zvedni klíč, který tam byl, a najdi jeho místo stejně.
5. Opakuj, dokud místem klíče není výchozí pozice: cyklus je uzavřený. Pak přejdi k další výchozí pozici, až po předposlední.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Každá výchozí pozice spočítá klíče za sebou, takže každý vstup stojí aspoň n(n − 1)/2 srovnání, přesně tolik na seřazeném vstupu, kde se žádný cyklus neotevře; sledování cyklu zopakuje počítání pro každý klíč, který posune. Zápisy žádnou simulaci nepotřebují: jsou to pozice, kde se vstup liší od svého seřazeného pořadí, nikdy víc než n. Obrácený vstup se rozpadne na cykly délky dvě, ve kterých si každý klíč vymění místo se svým zrcadlem: osm klíčů stojí osm zápisů ve čtyřech cyklech.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/cycle-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každou výchozí pozici: klíč, který držela, zápisy jejího cyklu a její srovnání. Potom spusť `[2, 3, 4, 5, 1]`: jeden cyklus o pěti zápisech.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky napsat seřazený seznam pod vstup a zakroužkovat pozice, které se liší: to jsou všechny zápisy, které řazení udělá, ještě než se spustí. Pak s nimi ručně projdi jeden cyklus od jeho výchozí pozice. Pokažené cvičení, které přestane přeskakovat stejné klíče, seznam stále seřadí, ale zapíše klíč na stejný klíč, a nezávislé orákulum odmítne počet zápisů. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupný seznam s každým klíčem tolikrát jako vstup a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na výchozí pozici: šedé pásmo nad pozicemi před ní, světle jantarové pásmo nad zbytkem, tmavší jantarový pruh tak dlouhý, kolik zápisů má cyklus, a zelenou značku na výchozí pozici. Nic není řečeno jen barvou: popisek pod obrázkem uvádí výchozí pozici, její klíč, zápisy jejího cyklu nebo to, že klíč už byl na místě, a její srovnání slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat pozici po pozici. Posuvník Step se ovládá šipkami.

## objective.writes-out-of-place

Čti Array writes jako počet klíčů mimo své místo: každý se zapíše jednou, rovnou na svou konečnou pozici, a nikdy jich není víc než n.

## objective.comparisons-quadratic

Napočítej aspoň n(n − 1)/2 srovnání na každém vstupu a přesně tolik bez jediného zápisu na Already sorted.

## objective.reversed-cycles

Sleduj, jak se Reversed rozpadne na cykly délky dvě, ve kterých si každý klíč vymění místo se svým zrcadlem, zatímco Random permutation tvoří dlouhé cykly.

## misconception.few-writes-little-work

Málo zápisů znamená málo práce; srovnání zůstávají kvadratická na každém vstupu, Already sorted nevyjímaje.
