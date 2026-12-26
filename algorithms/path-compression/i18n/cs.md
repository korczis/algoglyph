---
schema: algoglyph.i18n/v1
id: path-compression
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:6e2fa490ea759c25"
  summary: "sha256:bdfcb86c30b2bf70"
  explanation: "sha256:43e929c4884b21bb"
  complexity: "sha256:4d1fbf4dd6197889"
  exercise.large-under-small: "sha256:973b9a3b762938b7"
  exercise.write-the-parent-back: "sha256:a0f1b1c80bf93697"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.sites-and-connections: "sha256:e69d3d56977fb1ea"
  property.one-root-exactly-when-connected: "sha256:735c5eed30ee22ad"
  property.sizes-counted-no-way-past-lg: "sha256:3792d826bfafcda9"
  property.path-compression-replays: "sha256:7dfa99c902f4565e"
  formal.scope: "sha256:ed37a246d522756c"
  param.pairs: "sha256:7c1a493a62b04f7e"
  param.sites: "sha256:c19d1fa2b01edbf2"
  motivation: "sha256:aa8b722692f3ccc0"
  steps: "sha256:897aa139c8259a43"
  complexity-interpretation: "sha256:0e66493630eb04bb"
  experiment: "sha256:053dd47aa95c49fb"
  teaching: "sha256:ef64f5391743ed25"
  accessibility: "sha256:1dc15a4d34834bb9"
  objective.flatten-the-way: "sha256:5d2c50de1b90c6a9"
  objective.at-most-four: "sha256:21ba0d3714f6acd1"
  misconception.dear-now-cheap-later: "sha256:f1b118032923384b"
  misconception.only-the-passed-move: "sha256:f059fbf1cd3e41e0"
  misconception.nobody-changes-sets: "sha256:78eec381737a32d7"
---

## title

Vážený quick-union s kompresí cest

## summary

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů, menší strom věší pod větší a
po každém hledání nasměruje každé místo, kterým prošlo, přímo na kořen.

## explanation

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem, a potom projde tutéž cestu
ještě jednou a do každého místa na ní zapíše kořen. Příští hledání z kteréhokoli z nich projde jediný
odkaz. Kořen si pamatuje i to, kolik míst jeho strom má; pod druhý jde strom, který jich má méně, a při
shodě jde strom druhého místa pod strom prvního. `size` drží u každého kořene počet a u jiného místa počet
z doby, kdy bylo kořenem naposledy; `deepest` říká, kolik odkazů pod svým kořenem je nakonec nejhlubší
místo. `accesses` počítá každé čtení i zápis do obou polí, první dva na každé místo na jejich naplnění:
hledání přečte jednu položku na každý odkaz a jednu na kořen, jeho druhý průchod na každý odkaz jednu
přečte a jednu zapíše a sjednocení přečte dvě velikosti a zapíše rodiče a velikost. Každý řádek `steps` je
jedno spojení: kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené
byly), kolik komponent zbývá a kolik přístupů to stálo.

## complexity

O(m α(n)) přístupů k poli na m operací

## motivation

Hledání vystoupá po dlouhé cestě ke kořeni a všechno, co vidělo, zapomene. Příští hledání z téhož místa jde
celou cestu znovu. Zapsat do každého místa, co se právě zjistilo, totiž kde je kořen, stojí jeden průchod
navíc a ušetří všechny pozdější.

## steps

1. Vystoupejte z místa ke kořeni.
2. Projděte tutéž cestu ještě jednou a z kořene udělejte rodiče každého místa, kterým jdete.
3. Obojí proveďte pro obě místa spojení.
4. Liší-li se kořeny, pověste strom s méně místy pod druhý a velikosti sečtěte.

## complexity-interpretation

Jedno hledání může pořád vystoupat po lg n odkazech. Za celý běh ale drahá hledání zaplatí ta levná po nich
a průměr vyjde na číslo, které pro žádný vstup, jaký se vejde do počítače, nepřekročí čtyři.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/path-compression?lang=cs) a spusťte
níže uvedený požadavek: místo 3 je dva odkazy hluboko. Přidejte spojení `[3,3]`, které nic nespojí. Jeho
první hledání projde dva odkazy, druhé už jen jeden a potom není žádné místo hlouběji než jeden odkaz.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## teaching

Zeptejte se, k čemu je tu spojení místa se sebou samým: je to hledání a nic jiného. První rozbité cvičení
ukazuje, že komprese vážení nenahradí. Druhé zapisuje zpátky, co přečetlo, což stojí stejně a nikomu
nepomůže.

## accessibility

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## objective.flatten-the-way

Narovnat každou cestu, kterou hledání projde, aby pozdější hledání z těchto míst udělala jediný krok.

## objective.at-most-four

Přečíst amortizovanou mez vážení s kompresí: α(n), v praxi nejvýš čtyři.

## misconception.dear-now-cheap-later

Komprese dělá hledání levnějším; to, které ji provádí, stojí na každý odkaz trojnásobek a vydělají až ta
pozdější.

## misconception.only-the-passed-move

Po jednom hledání je celý strom plochý; stěhují se jen místa, kterými prošlo, a ostatní zůstanou stejně
hluboko nebo vystoupí s nimi.

## misconception.nobody-changes-sets

Nasměrovat místa na kořen změní, kdo je s kým propojený; každé místo si nechá kořen, který mělo.

## exercise.large-under-small

Otočte porovnání, aby šel větší strom pod menší, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Samotná komprese tento les nezachrání; proč ne?

## exercise.write-the-parent-back

Nechte druhý průchod zapsat každému místu rodiče, kterého mělo. Množiny i velikosti zůstanou správné; které
cesty jsou delší, než mají být?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.sites-and-connections

sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do
sites − 1.

## property.one-root-exactly-when-connected

dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty
jsou spočítány správně

## property.sizes-counted-no-way-past-lg

každý kořen drží počet míst svého stromu a žádná cesta není delší než lg tohoto počtu

## property.path-compression-replays

každé hledání nasměruje všechna místa, kterými prošlo, na kořen, každé sjednocení pověsí strom s méně místy
pod druhý a započte se každé čtení i zápis

## formal.scope

Lean dokazuje, že nasměrovat místo, nebo každé místo cesty, přímo na jeho kořen nechá každé místo pod
kořenem, který mělo, a žádné hledání neprodlouží, a formuluje rodiče každého referenčního případu; nic
nedokazuje amortizovanou mez ani to, že algorithm.rhai počítá právě tento model.

## param.sites

místa jsou 0 až n − 1

## param.pairs

spojení [místo, místo], prováděná v tomto pořadí
