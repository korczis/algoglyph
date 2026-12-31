---
schema: algoglyph.i18n/v1
id: comb-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:a01e86c52fc1515f
  summary: sha256:bdb93d6097d14899
  explanation: sha256:b76a98466225c086
  complexity: sha256:d24bd2b939dbd002
  exercise.predict-the-gaps: sha256:df68244bc8dc9949
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.shrink-by-1-2: sha256:0a47e9abce3bf154
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.comb-keys-are-integers-512: sha256:d24ccf477ce23a37
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.comb-gaps-shrink-by-13-tenths: sha256:c0305082ca94a7e5
  property.comb-comparisons-are-n-minus-gap: sha256:d7e3703caaf3ca75
  property.comb-exchanges-replay: sha256:48579aa3b5f49d8d
  property.comb-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.comb-rows-consistent: sha256:2fafe32de9c53427
  formal.scope: sha256:de28560402ebfcc8
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:ec7df7c688fa60b6
  steps: sha256:9a9d602d4ab74174
  complexity-interpretation: sha256:05e5aca4dc6aa0e2
  experiment: sha256:4d07477b57c58e3a
  teaching: sha256:3e8a2d260beb6503
  accessibility: sha256:a23c1767e6f11e70
  objective.shrinking-gap: sha256:55bb0522e376e2d4
  objective.sorted-per-gap: sha256:7f12705df0bf2898
  objective.phase-passes: sha256:e83aeb1d81407406
  misconception.optimal-factor: sha256:a799b7f75d91f954
---

## title

Hřebenové řazení

## summary

Seřadí seznam celočíselných klíčů bublinkovými průchody přes klíče vzdálené o mezeru: mezera začíná na n a před každým průchodem se zmenší na ⌊10g/13⌋ (faktor zmenšení 1,3), a jakmile je 1, průchody pokračují, dokud některý nic nevymění.

## explanation

`gaps` uvádí mezeru každého průchodu v pořadí. Každý průchod s mezerou g udělá n − g srovnání; výměna jsou dva zápisy do pole. Rané velké mezery rychle posunou malé klíče u konce („želvy“) dopředu, což obyčejné bublinkové řazení dělá o jedno místo za průchod. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod: jeho mezera, jeho srovnání, kterých je n − mezera, a jeho výměny. Součty řádků jsou celkové počty a poslední řádek je první průchod s mezerou 1, který nic nevymění.

## complexity

n log n v nejlepším případě, průměrný neznámý, n² v nejhorším; dodatečná paměť 1

## exercise.predict-the-gaps

Než to spustíš na šestnácti klíčích, napiš si mezery: začni na 16 a ber ⌊10g/13⌋, dokud nedojdeš k 1. Pak to spusť a porovnej s mezerou každého řádku stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.shrink-by-1-2

Nech mezeru zmenšovat faktorem 1,2 místo 1,3. Výstup je stále seřazený; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.comb-keys-are-integers-512

keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.comb-gaps-shrink-by-13-tenths

mezery jsou posloupnost zmenšování n -> floor(10g / 13), nejméně 1, a pak mezera 1, dokud průchod nic nevymění

## property.comb-comparisons-are-n-minus-gap

srovnání je n - g sečteno přes všechny průchody

## property.comb-exchanges-replay

výměn je tolik, kolik jich průchody udělají při přehrání na vstupu

## property.comb-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.comb-rows-consistent

jeden typovaný řádek na průchod, každý přehraný na vstupu: jeho mezera, jeho n - mezera srovnání a jeho výměny; poslední je první klidný průchod s mezerou 1; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní model hřebenového řazení, průchody s mezerou a pak bublinkové průchody, dokud některý nic nevymění, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho mezery a počty srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Hřebenové řazení si od bublinkového řazení bere porovnání a výměnu, ale začíná s klíči daleko od sebe. První průchod porovná klíče vzdálené o mezeru zhruba n/1,3 a mezera se před každým průchodem zmenší faktorem 1,3, takže malé klíče u konce skočí dopředu brzy, místo aby se plazily o jedno místo za průchod. Když mezera dojde k 1, průchody jsou obyčejné bublinkové a opakují se, dokud některý nic nevymění. Ukazuje, jak velkou část ceny jednoduchého řazení tvoří klíče, které mají daleko, a proč ji dobře zvolená posloupnost mezer z velké části odstraní; samotný faktor 1,3 je empirická volba.

## steps

1. Začni s mezerou rovnou n.
2. Zmenši mezeru na ⌊10g/13⌋, nikdy však pod 1.
3. Porovnej každý klíč s klíčem o mezeru dál a vyměň je, když je první větší (dva zápisy do pole).
4. Je-li mezera větší než 1, vrať se ke kroku 2.
5. S mezerou 1 opakuj průchod, dokud některý nic nevymění; pak skonči.

```math
g \leftarrow \max \left( 1, \left\lfloor \frac{10g}{13} \right\rfloor \right)
```

Mezera g se zmenší na deset třináctin, zaokrouhleno dolů, nikdy však pod 1.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Průchod s mezerou g porovná n − g dvojic vzdálených o g, takže srovnání je součet n − g přes prošlé mezery. Mezery až po první 1 vyplývají jen z n, takže seřazený vstup stojí právě jeden průchod na mezeru a žádný zápis: 16 klíčů projde s mezerami 12, 9, 6, 4, 3, 2 a 1. Na datech závisí jen počet průchodů navíc s mezerou 1. Výměny přes mezeru přeskakují klíče mezi sebou, takže řazení je nestabilní a zápisy nejsou svázané s inverzemi.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/comb-sort), zvol **Krok** a spusť referenční požadavek níže, pak čti každý průchod: jeho mezeru, jeho srovnání a jeho výměny. Potom seznam nejdřív seřaď a spusť znovu: jeden průchod na mezeru, žádná výměna.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky napsat posloupnost mezer jejich seznamu dřív, než ho spustí, od n s ⌊10g/13⌋ v každém kroku, a předpovědět srovnání jako součet n − g; stopa ověří obojí. Pokažené cvičení, které zmenšuje mezeru faktorem 1,2, seznam stále seřadí, a nezávislé orákulum ho odmítne podle jeho mezer, které jsou součástí smlouvy. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na průchod: pásmo nad klíči, které začínají porovnanou dvojici, světle jantarové, když průchod vyměňoval, a šedé, když byl klidný, se zelenou značkou širokou jako mezera. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho mezeru, srovnání a výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Krok se ovládá šipkami.

## objective.shrinking-gap

Sleduj, jak dlouhé výměny přes širokou mezeru ustupují krátkým, jak se mezera zmenšuje faktorem 1,3.

## objective.sorted-per-gap

Napočítej na Already sorted jeden průchod s n − g srovnáními pro každou mezeru g a žádný zápis.

## objective.phase-passes

Spočítej průchody v údaji Phase, jeden na mezeru, a průchody navíc s mezerou 1, které potřebuje závěrečná bublinková fáze.

## misconception.optimal-factor

Faktor zmenšení 1,3 je analyticky odvozené optimum; je to běžná empirická volba.
