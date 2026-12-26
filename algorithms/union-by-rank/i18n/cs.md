---
schema: algoglyph.i18n/v1
id: union-by-rank
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:a97bcf8c12be4424"
  summary: "sha256:b3d6e2cb6e109ac4"
  explanation: "sha256:7db6eabbb521d7db"
  complexity: "sha256:e9faad370bea4fda"
  exercise.high-under-low: "sha256:5ac50361787e779f"
  exercise.never-promote: "sha256:29bba1389146438c"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.sites-and-connections: "sha256:e69d3d56977fb1ea"
  property.one-root-exactly-when-connected: "sha256:735c5eed30ee22ad"
  property.rank-is-the-depth-within-lg: "sha256:9eacbce2ee6c6b00"
  property.union-by-rank-replays: "sha256:44308e30286fd814"
  formal.scope: "sha256:c1277d957d1a1548"
  param.pairs: "sha256:7c1a493a62b04f7e"
  param.sites: "sha256:c19d1fa2b01edbf2"
  motivation: "sha256:0685d6e8a1c61695"
  steps: "sha256:a9cc482d40836cd9"
  complexity-interpretation: "sha256:08d67f18b458f0aa"
  experiment: "sha256:89f45dde4622bf41"
  teaching: "sha256:d67cd80220a732c6"
  accessibility: "sha256:1dc15a4d34834bb9"
  objective.who-survives: "sha256:2beb53a9ddc725a0"
  objective.two-to-the-rank: "sha256:4c672dc8b35798d2"
  objective.pair-the-equals: "sha256:1dba958efb8c5027"
  misconception.not-a-count-of-sites: "sha256:5916227bae157ba4"
  misconception.grows-on-a-tie-alone: "sha256:4286036fd8245cfd"
  misconception.below-a-root-forgotten: "sha256:8930a407a821d835"
---

## title

Sjednocení podle ranku

## summary

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů a kořen s nižším rankem vždy
pověsí pod druhý.

## explanation

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem. Každý kořen nese rank, na
začátku 0. Pod druhý jde kořen s nižším rankem a nic dalšího se nemění; při shodě jde kořen druhého místa
pod kořen prvního a jeho rank o jedna vzroste. Kořen s rankem r stojí nad alespoň 2^r místy, takže žádný
rank nepřekročí lg n. Hledání tu odkazy nemění, takže rank kořene je přesně hloubka jeho stromu a `deepest`
je největší z nich; tabule umí cesty i komprimovat a rank pak hloubku jen omezuje shora. `rank` drží rank
každého kořene a u jiného místa rank z doby, kdy bylo kořenem naposledy. `accesses` počítá každé čtení i
zápis do obou polí, první dva na každé místo na jejich naplnění. Každý řádek `steps` je jedno spojení:
kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené byly), kolik
komponent zbývá a kolik přístupů to stálo.

## complexity

nejvýš ⌊lg n⌋ odkazů na hledání

## motivation

Aby cesty v lese zůstaly krátké, stačí vědět, který ze dvou stromů je hlubší. To je menší číslo než počet
míst stromu a mění se mnohem méně často: nový strom je hlubší, jen když se potkají dva stejně hluboké.

## steps

1. Ať je každé místo samo sobě rodičem a má rank nula.
2. U každého spojení vystoupejte z obou míst ke kořenům.
3. Liší-li se, pověste ten s nižším rankem pod druhý. Nic dalšího se nemění.
4. Při shodě pověste druhý pod první a rank prvního zvyšte o jedna.

## complexity-interpretation

Kořen s rankem r vyhrál shodu r krát a každá shoda zdvojnásobila nejmenší počet míst, nad nimiž může stát.
Žádný rank tak nepřekročí lg n: na každý rank nad čtyřmi miliardami míst stačí šest bitů, zatímco velikost
jich potřebuje dvaatřicet.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/union-by-rank?lang=cs) a spusťte níže
uvedený požadavek. Tři shody udělají rank 2 a les hluboký dva odkazy. Přidejte páté místo a spojení
`[0,4]`: rank zůstane, protože jediné místo se pod kořen vejde, aniž strom prohloubí.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## teaching

Porovnejte ho na stejných spojeních s váženou verzí: lesy se často shodují, ale čísla u kořenů nikdy
neznamenají totéž. První rozbité cvičení porovnání otočí. Druhé žádný kořen nepovýší, takže každé
sjednocení vypadá jako shoda a les nic nedrží nízký.

## accessibility

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## objective.who-survives

Spojit dva stromy podle ranku a říct, který kořen přežije a kdy rank vzroste.

## objective.two-to-the-rank

Sledovat argument: kořen s rankem r má pod sebou alespoň 2^r míst, takže žádný rank nepřekročí lg n.

## objective.pair-the-equals

Postavit nejhorší případ, vyvážené párování, a přečíst jeho výšku z tabule.

## misconception.not-a-count-of-sites

Rank počítá místa stromu; počítá, kolik shod jeho kořen vyhrál, a to je hloubka stromu, dokud hledání nic
nemění.

## misconception.grows-on-a-tie-alone

Rank kořene, který zůstal, vždy roste; roste jen při shodě, protože nižší strom se pod něj vejde, aniž ho
prohloubí.

## misconception.below-a-root-forgotten

Ranky se musí udržovat i pod kořeny; místa, které šlo pod jiné, se na rank už nikdo nezeptá.

## exercise.high-under-low

Otočte porovnání, aby pod druhý šel kořen s vyšším rankem, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí. Co teď rank o svém stromu říká?

## exercise.never-promote

Nechte při shodě rank, jaký je. Proč teď každé sjednocení vypadá jako shoda?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.sites-and-connections

sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do
sites − 1.

## property.one-root-exactly-when-connected

dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty
jsou spočítány správně

## property.rank-is-the-depth-within-lg

rank každého kořene je hloubka jeho stromu a nejvýš lg počtu míst, nad nimiž stojí

## property.union-by-rank-replays

každé spojení pověsí kořen s nižším rankem pod druhý, shoda zvýší rank prvního kořene o jedna a započte se
každé čtení i zápis

## formal.scope

Lean dokazuje, že dokud hledání nic nemění, je rank kořene hloubkou jeho stromu, že kořen s rankem r stojí
nad alespoň 2^r místy, takže žádný rank nepřekročí ⌊lg n⌋, a že samé shody této meze dosáhnou, a formuluje
rodiče a ranky každého referenčního případu; nic nedokazuje, co s hloubkami udělá komprese cest, ani že
algorithm.rhai počítá právě tento model.

## param.sites

místa jsou 0 až n − 1

## param.pairs

spojení [místo, místo], prováděná v tomto pořadí
