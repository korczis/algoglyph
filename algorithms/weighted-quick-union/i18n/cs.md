---
schema: algoglyph.i18n/v1
id: weighted-quick-union
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:08b90bd4003c220b"
  summary: "sha256:54b05f2fd659f43b"
  explanation: "sha256:9a699691ea0f48b6"
  complexity: "sha256:69283f6634a8e2ef"
  exercise.large-under-small: "sha256:669fe453f4280588"
  exercise.count-one-site: "sha256:a58d5481ea17bc47"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.sites-and-connections: "sha256:e69d3d56977fb1ea"
  property.one-root-exactly-when-connected: "sha256:735c5eed30ee22ad"
  property.sizes-counted-and-ways-within-lg: "sha256:1016a25b5d8dc7b0"
  property.weighted-quick-union-replays: "sha256:9a289a41ab1a8693"
  formal.scope: "sha256:ee808271a3dcb8f0"
  param.pairs: "sha256:7c1a493a62b04f7e"
  param.sites: "sha256:c19d1fa2b01edbf2"
  motivation: "sha256:ea671d2f06529020"
  steps: "sha256:3156c1a1fa78679b"
  complexity-interpretation: "sha256:9ed8ff657dcd0f8f"
  experiment: "sha256:abfd54a953c9d4d4"
  teaching: "sha256:c55622ec314b96eb"
  accessibility: "sha256:1dc15a4d34834bb9"
  objective.small-under-large: "sha256:0cfa46e6165dd45b"
  objective.double-to-sink: "sha256:7559645f9405986c"
  misconception.compare-the-sites: "sha256:e17b54bd0c1c2240"
  misconception.not-always-flat: "sha256:adc23c9774b018f4"
  misconception.only-roots-count: "sha256:7584f3d21a142743"
---

## title

Vážený quick-union

## summary

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů a menší strom vždy pověsí pod
kořen většího.

## explanation

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem. Kořen si pamatuje i to, kolik
míst jeho strom má; pod druhý jde strom, který jich má méně, a při shodě jde strom druhého místa pod strom
prvního. Místo klesne o úroveň, jen když se jeho strom alespoň zdvojnásobí, takže žádné není víc než lg n
odkazů pod svým kořenem; `deepest` říká, jak hluboko je nakonec nejhlubší. `size` drží u každého kořene
počet a u jiného místa počet z doby, kdy bylo kořenem naposledy. `accesses` počítá každé čtení i zápis do
obou polí, první dva na každé místo na jejich naplnění: hledání přečte jednu položku na každý odkaz a jednu
na kořen, sjednocení přečte dvě velikosti a zapíše rodiče a velikost. Každý řádek `steps` je jedno spojení:
kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené byly), kolik
komponent zbývá a kolik přístupů to stálo.

## complexity

nejvýš lg n odkazů na hledání

## motivation

Spojit dva stromy je jedna poznámka, ale špatná volba, kdo půjde pod koho, dělá dlouhé cesty. Lékem je
jediné číslo u každého kořene: kolik míst pod ním stojí. Pod druhý jde menší strom a už to samo drží každou
cestu krátkou, ať jsou spojení jakákoli.

## steps

1. Ať je každé místo samo sobě rodičem a má velikost jedna.
2. U každého spojení vystoupejte z obou míst ke kořenům.
3. Liší-li se, porovnejte jejich velikosti a kořen menšího stromu pověste pod druhý; při shodě druhý pod první.
4. K velikosti kořene, který zůstal, přičtěte tu menší.

## complexity-interpretation

Když místo klesne o úroveň, jeho strom se alespoň zdvojnásobil, a to se může stát jen lg n krát. Z tisíce
míst je každé nejvýš devět odkazů hluboko, z milionu nejvýš devatenáct.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?lang=cs) a
spusťte níže uvedený požadavek. Tentýž řetěz, ze kterého quick-union udělá cestu hlubokou tři odkazy, tu
zůstane hluboký jediný odkaz. Nejhlubší strom ze čtyř míst dostanete, když spojíte 0 s 1, 2 s 3 a potom 0 s
2.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Zeptejte se, jak se místo může ocitnout deset odkazů hluboko: jeho strom desetkrát šel pod jiný, alespoň
stejně velký. První rozbité cvičení porovnání otočí a dlouhou cestu postaví znovu. Druhé drží špatné
velikosti, takže se škoda ukáže až v pozdějším sjednocení, a ne v tomto.

## accessibility

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## objective.small-under-large

Omezit výšku každého stromu tím, že se menší strom věší pod větší.

## objective.double-to-sink

Sledovat argument: místo klesne o úroveň, jen když se jeho strom alespoň zdvojnásobí.

## misconception.compare-the-sites

Nahoře musí zůstat hlubší strom; na udržení každé cesty do lg n stačí porovnávat počty míst.

## misconception.not-always-flat

Vážení dělá každý strom plochým; stejné stromy spojované stále znovu přesto pokaždé o úroveň vyrostou.

## misconception.only-roots-count

Velikosti se musí udržovat u každého místa; na velikost se nikdo neptá než kořene.

## exercise.large-under-small

Otočte porovnání, aby šel větší strom pod menší, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Jak hluboko je teď nejhlubší ze čtyř míst?

## exercise.count-one-site

K velikosti kořene, který zůstal, přičtěte jedničku, ať pod něj přišlo míst kolikkoli. Které pozdější
sjednocení by se teď rozhodlo špatně?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.sites-and-connections

sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do
sites − 1.

## property.one-root-exactly-when-connected

dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty
jsou spočítány správně

## property.sizes-counted-and-ways-within-lg

každý kořen drží počet míst svého stromu a žádné místo není pod ním hlouběji než lg tohoto počtu

## property.weighted-quick-union-replays

každé spojení pověsí strom s méně místy pod druhý, při shodě druhý pod první, a započte se každé čtení i
zápis

## formal.scope

Lean dokazuje, že strom postavený věšením stromu s méně místy pod druhý má při hloubce h odkazů alespoň 2^h
míst, takže žádné místo není hlouběji než ⌊lg n⌋, a že spojování stejných stromů této meze dosáhne, a
formuluje rodiče každého referenčního případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.sites

místa jsou 0 až n − 1

## param.pairs

spojení [místo, místo], prováděná v tomto pořadí
