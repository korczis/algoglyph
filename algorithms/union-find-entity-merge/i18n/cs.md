---
schema: algoglyph.i18n/v1
id: union-find-entity-merge
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:967b6e372dffece8"
  summary: "sha256:452b0b7a75d8e75c"
  explanation: "sha256:9c02f77b80ba1ca5"
  complexity: "sha256:6b56fc6fdc937511"
  exercise.miss-the-threshold: "sha256:847813966e4323e0"
  exercise.take-pairs-as-listed: "sha256:78d4349c2e715de1"
  exercise.check-lies: "sha256:e99ebb84ade40c1b"
  precondition.records-with-scored-pairs: "sha256:9c4136f8288d7bdf"
  property.clusters-are-the-pieces: "sha256:87b056d381bd958e"
  property.merges-most-similar-first: "sha256:bfc245cf6f3d7275"
  property.matches-and-scores-counted: "sha256:94d2f9c5fd11f379"
  property.merge-trace-replays: "sha256:1af85a4936778535"
  formal.scope: "sha256:fea8d889d2cabb03"
  param.entities: "sha256:65f164dd21a87145"
  param.pairs: "sha256:651f9922c89f5cec"
  param.similarity: "sha256:1737b42c150672ad"
  param.threshold: "sha256:5519d5f2b96f20bd"
  motivation: "sha256:bac936b7ad2c3614"
  steps: "sha256:ca227b621ce94645"
  complexity-interpretation: "sha256:4ba376b38979a772"
  experiment: "sha256:318309042092201e"
  teaching: "sha256:f0cc9ddb4793fc94"
  accessibility: "sha256:e5cde3646348cf46"
  objective.most-similar-first: "sha256:101eaed5c23ad97b"
  objective.components-are-entities: "sha256:f7150e39b83cfdc1"
  objective.threshold-trades: "sha256:c87ee158b5af277a"
  misconception.cluster-means-alike: "sha256:68a091ee2c3d3033"
  misconception.order-decides: "sha256:8c9738b7185dd850"
  misconception.precision-is-complete: "sha256:b5a8f9bcf19e2d73"
---

## title

Slučování duplicit pomocí union-find

## summary

Přiřadí nepřesné záznamy skutečným entitám: bere kandidátní dvojice od nejpodobnější, dvojici s
podobností alespoň na prahu považuje za shodu a každá shoda spojí shluky obou svých záznamů.

## explanation

`pairs` uvádí oba záznamy každé kandidátní dvojice a `similarity` ve stejném pořadí jejich podobnost;
stejně podobné dvojice se berou v pořadí, v jakém jsou zapsány. Shluky udržuje vážené rychlé
sjednocování s kompresí cest: menší shluk se připojí k většímu a při shodě velikostí shluk druhého
záznamu k prvnímu. `comp` označuje shluk každého záznamu záznamem v jeho kořeni, `resolved` je počet
shluků, `matches` počet dvojic alespoň na prahu a `merges` uvádí shody, které spojily dva shluky,
jejich pořadím v `pairs` a v pořadí, v jakém se braly; každá jiná shoda už ležela uvnitř jednoho
shluku. `entities` říká, které entitě každý záznam opravdu patří. Z dvojic záznamů se jich `together`
ocitlo v jednom shluku, `alike` má opravdu společnou entitu a pro `both` platí obojí: přesnost
`precision` je both / together a úplnost `recall` both / alike, obě rovny 1, kdyby se mělo dělit
nulou. `steps` říká, co se stalo s každou dvojicí v pořadí, v jakém se braly, a kolik shluků po ní
zbylo.

## complexity

O(m log m) na seřazení m kandidátních dvojic, potom téměř konstantní čas na sjednocení

## motivation

Stejná firma je ve třech rejstřících zapsaná třemi způsoby. Než se dá cokoli sečíst nebo porovnat,
musí se ze záznamů o jedné věci stát jeden. Porovnání názvů dá dvojice, které vypadají podobně; tento
algoritmus z nich udělá skupiny a tam, kde je známá pravda, změří, jak dobré jsou.

## steps

1. Seřaďte kandidátní dvojice od nejpodobnější, stejně podobné v zapsaném pořadí.
2. Vezměte další dvojici. Je-li pod prahem, není to shoda a nic se neděje.
3. Jinak najděte shluky obou záznamů. Jsou-li stejné, shoda neříká nic nového.
4. Liší-li se, spojte je, menší do většího, a dvojici zapište jako sloučení.
5. Nakonec je každý shluk jednou entitou; spočítejte dvojice záznamů spojené správně a chybně.

Každé sloučení sníží počet shluků o jeden, takže z n záznamů po k sloučeních zbude n − k entit.

## complexity-interpretation

Nejdražší je seřazení dvojic. Každá potom potřebuje dvě hledání kořene a díky vážení s kompresí cest
stojí téměř konstantní čas. Hodnocení porovnává každý záznam s každým, tedy n(n − 1)/2 dvojic, což pro
200 záznamů stačí, ale u celého rejstříku by se muselo počítat z velikostí skupin.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?lang=cs) a
spusťte níže uvedený požadavek. Záznam 1 se podobá záznamu 0, své skutečné dvojici, i cizímu záznamu 2.
Při prahu 0,45 skončí všechny tři v jednom shluku a `precision` je třetina. Zvyšte práh na 0,6: cizí
záznam odpadne a obě hodnoty jsou 1.

```json input
{"entities":[0,0,1],"pairs":[[0,1],[1,2],[0,2]],"similarity":[0.9,0.5,0.1],"threshold":0.45}
```

## teaching

Nejdřív se zeptejte, co je horší: dva lidé sloučení do jednoho, nebo jeden člověk vedený dvakrát.
Odpověď určuje práh. První rozbité cvičení vynechá dvojice přesně na prahu, což je běžné přehlédnutí.
Druhé bere dvojice v zapsaném pořadí, a přesto najde správné shluky, takže ukazuje, o čem pořadí
nerozhoduje. Lean to pro svůj model dokazuje: shody dají v jakémkoli pořadí stejné shluky.

## accessibility

Stopa je tabulka s jedním řádkem pro každou dvojici: oba záznamy, výsledek slovy a počet zbylých
shluků. Nic se nesděluje jen barvou. Tabule u malých vstupů označuje záznamy jmény a shluky, přesnost i
úplnost uvádí textem. Práh i kroky jsou jezdce ovladatelné šipkami.

## objective.most-similar-first

Brát kandidátní dvojice od nejpodobnější, přičemž shoda alespoň na prahu znamená sjednocení.

## objective.components-are-entities

Číst komponenty jako rozpoznané entity.

## objective.threshold-trades

Vidět, že nižší práh zvyšuje úplnost a obvykle snižuje přesnost, protože nepřesná jména řetězí entity
dohromady.

## misconception.cluster-means-alike

Dva záznamy v jednom shluku jsou si podobné; spojuje je ale řetěz shod a jeho konce nemusí mít nic
společného.

## misconception.order-decides

Pořadí dvojic rozhoduje, kdo skončí pohromadě; rozhoduje jen o tom, které shody se počítají jako
sloučení, shluky jsou v každém pořadí stejné.

## misconception.precision-is-complete

Přesnost 1 znamená, že se našly všechny duplicity; říká jen, že se nic nespojilo chybně, a co se
přehlédlo, ukazuje úplnost.

## exercise.miss-the-threshold

Odmítněte dvojici, která je podobná přesně na prahu, výpočet spusťte a přečtěte si, které vlastnosti
nezávislé orákulum označí.

## exercise.take-pairs-as-listed

Berte dvojice v zapsaném pořadí místo podle podobnosti. Shluky zůstanou správné; které vlastnosti si
toho všimnou?

## exercise.check-lies

Znovu vynechaná dvojice na prahu, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní
kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto
odmítne.

## precondition.records-with-scored-pairs

entities obsahuje 1 až 200 celých čísel, pairs nejvýše 4 000 dvojic různých záznamů, similarity jedno
číslo od 0 do 1 pro každou dvojici a threshold je číslo od 0 do 1; dvě čísla bližší než 2^-52 se berou
jako stejná.

## property.clusters-are-the-pieces

dva záznamy mají společný shluk právě tehdy, když je spojuje řetěz shod, a shluk je pojmenovaný jedním
ze svých záznamů

## property.merges-most-similar-first

sloučení jsou shody, které spojily dva shluky, brané od nejpodobnější

## property.matches-and-scores-counted

počet shod, dvojice záznamů v základu přesnosti a úplnosti i obě hodnoty odpovídají počítání po
jednotlivých dvojicích

## property.merge-trace-replays

každá dvojice je uvedena jednou, od nejpodobnější, s tím, co se s ní stalo a kolik shluků zbylo

## formal.scope

Lean dokazuje, že postupné spojování shluků podle shod spojí v jakémkoli pořadí přesně ty záznamy,
které propojuje řetěz shod, a počet shluků každého referenčního případu formuluje jako větu podle
seznamu jeho shod; výběr shod podle podobnosti, pořadí sloučení ani hodnocení v jeho větách nejsou a
nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.entities

skutečná entita každého záznamu; záznamy jsou 0 až n − 1

## param.pairs

kandidátní dvojice [záznam, záznam]

## param.similarity

podobnost obou záznamů každé dvojice, od 0 do 1

## param.threshold

dvojice s alespoň touto podobností je shoda
