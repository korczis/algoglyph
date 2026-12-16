---
schema: algoglyph.i18n/v1
id: exchange-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:1f52972869f8bd29
  summary: sha256:ef8accb342d738b8
  explanation: sha256:c593ece5e3233f31
  complexity: sha256:e14e58660e7554f8
  exercise.predict-the-exchanges: sha256:45f876c5ec3a7eae
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.exchange-equal-keys: sha256:992164cc7804a07f
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.exchange-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.exchange-comparisons-are-all-pairs: sha256:924dfe7c9f9aa0fb
  property.exchange-exchanges-are-running-minima: sha256:87ab425cacce2dcb
  property.exchange-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.exchange-writes-within-twice-inversions: sha256:9e65bce5ac0072fb
  property.exchange-rows-consistent: sha256:673559f27852f8d4
  formal.scope: sha256:5bb617964a708094
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:d2c4cffe280d4c75
  steps: sha256:dbf5b68d5c3424b3
  complexity-interpretation: sha256:c4aa8e0c1bfe77a6
  experiment: sha256:79acc66bdd5cc9d0
  teaching: sha256:d7974febfec47a20
  accessibility: sha256:07be22cd28e0c704
  objective.all-pairs: sha256:dfc197adfd1eccd3
  objective.writes-within-inversions: sha256:d81303a97c752bb9
  objective.versus-selection: sha256:05ba6e8b1aafcad3
  misconception.distant-exchange: sha256:ad2c9539e9339d00
---

## title

Řazení výměnou

## summary

Seřadí seznam celočíselných klíčů tak, že porovná každou pozici s každou pozdější a obě vymění, kdykoli je pozdější klíč menší, takže po svém vnitřním cyklu drží každá pozice minimum klíčů od ní dál.

## explanation

Každá dvojice pozic se porovná jednou: n(n − 1)/2 srovnání na každém vstupu. Výměna jsou dva zápisy do pole a zápisů nikdy není víc než dvojnásobek inverzí: žádný na seřazeném vstupu, n(n − 1) na obráceném. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jedna pozice zleva (poslední žádné prohledání nepotřebuje): její srovnání, výměny, které její prohledání provedlo (jedna za každý nový nejmenší klíč nalezený za ní), a klíč, se kterým skončí, nejmenší z klíčů od ní dál. Součty řádků jsou celkové počty.

## complexity

n² v každém případě; dodatečná paměť 1

## exercise.predict-the-exchanges

Než to spustíš, projdi klíče za pozicí 0 a spočítej, kolikrát se objeví klíč menší než všechny před ním: tolik výměn udělá první prohledání. Pak to spusť a porovnej s prvním řádkem stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.exchange-equal-keys

Nech prohledání vyměňovat i při stejných klíčích. Výstup je stále seřazený; spusť to na klíčích s opakováním a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.exchange-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.exchange-comparisons-are-all-pairs

srovnání je n(n - 1)/2 na každém vstupu: každá dvojice pozic se porovná jednou

## property.exchange-exchanges-are-running-minima

výměn je, sečteno přes všechny pozice, tolik, kolik nových nejmenších klíčů každé prohledání potká za svou pozicí

## property.exchange-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.exchange-writes-within-twice-inversions

zápisů do pole nikdy není víc než dvojnásobek inverzí vstupu

## property.exchange-rows-consistent

jeden typovaný řádek na každou pozici kromě poslední, v pořadí, přehraný otočením klíčů na pozicích rekordů: jeho srovnání, jeho výměny a nejmenší klíč, se kterým skončí; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model řazení výměnou, ve kterém každá pozice vezme minimum klíčů od ní dál, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení výměnou je nejdoslovnější způsob, jak dát nejmenší klíč na začátek: porovnej první pozici s každou pozdější a prohoď je, kdykoli je pozdější klíč menší, pak totéž pro druhou pozici a tak dál. Každou dvojici porovná právě jednou, takže jeho srovnání nikdy nezávisí na vstupu, a vyměňuje mnohem víc, než potřebuje: každý nový nejmenší klíč nalezený během prohledání prohodí na místo, i když zůstane jen poslední z nich. Vedle řazení výběrem, které dělá stejná srovnání, ale pamatuje si minimum a vymění jednou, ukazuje, co ušetří zapamatovaná pozice.

## steps

1. Vezmi pozici 0.
2. Porovnej klíč na ní postupně s každým pozdějším klíčem; kdykoli je pozdější klíč menší, oba vyměň (dva zápisy do pole), takže pozice vždy drží nejmenší dosud viděný klíč.
3. Po prohledání drží pozice nejmenší klíč od ní dál: přejdi na další pozici.
4. Skonči, když zbývá jediná pozice; drží největší klíč.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Prohledání pozice i porovná n − 1 − i klíčů za ní, takže každý vstup stojí n(n − 1)/2 srovnání: 32 640 na mezi 256 klíčů. Prohledání vymění jednou za každý klíč, který je menší než všechny klíče, které pozice předtím držela, tedy za průběžná minima zbytku, takže seřazený vstup nevymění nic a obrácený vstup vymění každou dvojici, n(n − 1)/2 výměn a n(n − 1) zápisů. Dlouhá výměna může vytvořit inverze s klíči, přes které přeskočí, ale zápisů nikdy není víc než dvojnásobek inverzí vstupu.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/exchange-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každou pozici: její srovnání, její výměny a klíč, se kterým skončí. Potom spusť `[5, 3, 1]` a spočítej dvě výměny prvního prohledání, jednu kvůli trojce a jednu kvůli jedničce.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět výměny prohledání tak, že projdou zbytek seznamu a odškrtnou každý klíč, který je menší než všechny dříve odškrtnuté; stopa je ověří pozici po pozici. Pak porovnej celkové počty s řazením výběrem na stejném vstupu: stejná srovnání, mnohem víc výměn. Pokažené cvičení, které vyměňuje i stejné klíče, seznam stále seřadí, a přesto nezávislé orákulum odmítne počet výměn. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na pozici: šedé pásmo nad už zaplněnými pozicemi, světle jantarové pásmo nad zbytkem, který prohledání prošlo, a zelenou značku na pozici, kterou prohledání plní. Nic není řečeno jen barvou: popisek pod obrázkem uvádí pozici, její srovnání, její výměny a klíč, se kterým skončí, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat pozici po pozici. Posuvník Step se ovládá šipkami.

## objective.all-pairs

Napočítej n(n − 1)/2 srovnání na každém vstupu: na datech závisí jen zápisy.

## objective.writes-within-inversions

Sleduj, že Array writes zůstanou nejvýše na dvojnásobku inverzí, od žádného na Already sorted po n(n − 1) na Reversed.

## objective.versus-selection

Porovnej s řazením výběrem, které dělá stejná srovnání s nejvýše jednou výměnou na pozici.

## misconception.distant-exchange

Výměna vzdálené převrácené dvojice může zanechat víc inverzí než předtím; vytvoří některé s klíči mezi nimi, ale celkem vždy aspoň jednu odstraní.
