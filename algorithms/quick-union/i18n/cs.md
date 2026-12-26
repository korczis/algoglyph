---
schema: algoglyph.i18n/v1
id: quick-union
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:2538d222be18e23c"
  summary: "sha256:75924235ed1b02b4"
  explanation: "sha256:d35fc9be127f56ca"
  complexity: "sha256:d46a6373022ab10b"
  exercise.move-the-site-alone: "sha256:94ff6455a3d6a93c"
  exercise.under-the-site: "sha256:25fca8df4e53cab4"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.sites-and-connections: "sha256:e69d3d56977fb1ea"
  property.one-root-exactly-when-connected: "sha256:735c5eed30ee22ad"
  property.deepest-way-walked: "sha256:d9fec1e22d83ea8f"
  property.quick-union-replays: "sha256:4ad77a9036b8049a"
  formal.scope: "sha256:9a5fbecf852b198d"
  param.pairs: "sha256:7c1a493a62b04f7e"
  param.sites: "sha256:c19d1fa2b01edbf2"
  motivation: "sha256:829e5815f684ad78"
  steps: "sha256:45ca4bde56c33fd2"
  complexity-interpretation: "sha256:1b46eaee3cbd4dd1"
  experiment: "sha256:364667985edffb2c"
  teaching: "sha256:7d03607f84bb98be"
  accessibility: "sha256:1dc15a4d34834bb9"
  objective.link-one-root: "sha256:f633b883c8fab841"
  objective.a-single-path: "sha256:9f5bbe9a8cf9e5cc"
  misconception.the-root-goes-under: "sha256:8524894787b35314"
  misconception.one-write-is-not-all: "sha256:79a2560367f98b63"
  misconception.deep-without-waste: "sha256:e304d9c4a51c7f1d"
identical:
  - title
---

## title

Quick-union

## summary

Sleduje, která místa jsou propojená, zatímco spojení přibývají, a každému místu pamatuje jednoho rodiče:
hledání stoupá ke kořeni jeho stromu a sjednocení pověsí jeden kořen pod druhý.

## explanation

Místo, které je samo sobě rodičem, je kořen, a dvě místa jsou propojená právě tehdy, když výstup z obou
skončí u téhož kořene. Kořen prvního místa se vždy pověsí pod kořen druhého, ať stromy vypadají jakkoli,
takže nešťastné pořadí spojení postaví jednu dlouhou cestu; `deepest` říká, kolik odkazů pod svým kořenem
je nakonec nejhlubší místo. `accesses` počítá každé čtení i zápis do pole, prvních `sites` z nich na jeho
naplnění: hledání přečte jednu položku na každý odkaz a jednu na kořen, sjednocení jednu zapíše. Každý
řádek `steps` je jedno spojení: kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1,
když už spojené byly), kolik komponent zbývá a kolik přístupů to stálo.

## complexity

úměrně výšce stromu na hledání, v nejhorším případě n

## motivation

Přeznačit kvůli každému spojení celou množinu je spousta psaní. Co kdyby si místo pamatovalo jen jedno
další místo své množiny a to zase jiné, až k jednomu, které zastupuje všechna? Spojit dvě množiny je pak
jediná poznámka: tohle teď patří pod tamto.

## steps

1. Ať je každé místo samo sobě rodičem.
2. U každého spojení vystoupejte z obou míst, rodič po rodiči, k místu, které je samo sobě rodičem, tedy ke kořeni.
3. Skončí-li oba výstupy u jednoho kořene, místa už propojená jsou.
4. Jinak udělejte z druhého kořene rodiče prvního a vezměte další spojení.

## complexity-interpretation

Sjednocení zapisuje jednou, ale jeho dvě hledání stoupají. Jak daleko, je jen věc štěstí: při nešťastném
pořadí spojení je les jedna dlouhá cesta a hledání z jejího konce projde všechna místa.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/quick-union?lang=cs) a spusťte níže
uvedený požadavek. Les je jedna cesta hluboká tři odkazy. Přidejte na konec spojení `[0,3]`: nic nespojí a
jeho hledání z místa 0 vystoupá po všech třech odkazech.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## teaching

Ať každý ukáže na jiného člověka své skupiny, a na sebe, pokud ji vede. Spojit dvě skupiny pak znamená, že
jeden vedoucí ukáže na druhého. V prvním rozbitém cvičení ukáže ten, kdo byl vyvolán, a ne vedoucí, a část
skupiny se ztratí. Ve druhém se ukazuje na vyvolaného místo na jeho vedoucího; neztratí se nikdo a cesty se
prodlouží.

## accessibility

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## objective.link-one-root

Zlevnit sjednocení tím, že se jeden kořen pověsí pod druhý.

## objective.a-single-path

Vidět, proč stromy nic nedrží nízké: řetězový vstup promění les v jedinou cestu.

## misconception.the-root-goes-under

Pod druhé místo jde to jmenované; jde tam jeho kořen, jinak se zbytek jeho stromu odřízne.

## misconception.one-write-is-not-all

Sjednocení stojí jeden zápis, takže metoda je levná; obě hledání před ním stoupají po stromech a ty nic
nedrží nízké.

## misconception.deep-without-waste

Hluboký strom znamená, že se plýtvalo spojeními; řetěz nemá žádné navíc, a přesto je hluboký, jak jen to
jde.

## exercise.move-the-site-alone

Pověste pod druhý kořen jmenované místo místo jeho kořene, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí. Které místo se odřízne?

## exercise.under-the-site

Pověste první kořen pod místo, které bylo jmenováno jako druhé, a ne pod jeho kořen. Vše zůstane propojené;
co naroste?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.sites-and-connections

sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do
sites − 1.

## property.one-root-exactly-when-connected

dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty
jsou spočítány správně

## property.deepest-way-walked

deepest je nejdelší cesta z místa nahoru k jeho kořeni

## property.quick-union-replays

každé spojení pověsí kořen prvního místa pod kořen druhého a započte se každé čtení i zápis do pole

## formal.scope

Lean dokazuje, že pověšení jednoho kořene pod druhý přesune právě místa jeho stromu, o jeden odkaz dál od
nového kořene, takže dvě místa mají společný kořen, když ho měla dřív nebo když stála ve dvou spojených
stromech, a že řetěz spojení udělá ze všech míst jednu cestu, a formuluje rodiče každého referenčního
případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.sites

místa jsou 0 až n − 1

## param.pairs

spojení [místo, místo], prováděná v tomto pořadí
