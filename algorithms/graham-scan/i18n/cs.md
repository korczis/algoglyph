---
schema: algoglyph.i18n/v1
id: graham-scan
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:ee1481e3694de4bf"
  summary: "sha256:ca69f0a61306a354"
  explanation: "sha256:18bb0a87ec6775a4"
  complexity: "sha256:3ac9b0ebbf0c2b1e"
  exercise.keep-straight-points: "sha256:d1905d27975ef5a9"
  exercise.farthest-first: "sha256:8fd388a04fe03b9c"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.distinct-points-on-the-grid: "sha256:37db85ec2de30b62"
  property.hull-by-monotone-chain: "sha256:a5c37b4f1924a38f"
  property.scan-cost-counted: "sha256:30a07deaaf0a3ee0"
  property.scan-trace-replays: "sha256:ca95fb394f17b4d5"
  formal.scope: "sha256:235f79ad182b4b35"
  param.points: "sha256:2b79dd5ecba87945"
  motivation: "sha256:67945e1fad400b28"
  steps: "sha256:260df529d3fc489c"
  complexity-interpretation: "sha256:d8139676c1e29cac"
  experiment: "sha256:f7828c4b5e4fe924"
  teaching: "sha256:aa20d701591f6630"
  accessibility: "sha256:f490a3e5d32a9fb5"
  objective.sort-by-angle: "sha256:2bc4ba8168e0d974"
  objective.convex-stack: "sha256:8c6395d13ee1841f"
  objective.linear-scan: "sha256:d93869d4c3206f1c"
  misconception.needs-angles: "sha256:2d6e465f05b0166d"
  misconception.popped-too-early: "sha256:cb67ea56d07d696b"
  misconception.quadratic-pops: "sha256:0ba248017861f228"
---

## title

Grahamovo prohledávání

## summary

Najde konvexní obal množiny bodů: seřadí je podle úhlu kolem nejnižšího bodu a potom je projde se
zásobníkem, ze kterého odebere každý bod, u něhož by cesta zahnula doprava nebo šla rovně.

## explanation

Kotvou je nejnižší bod, z nejnižších ten nejvíc vlevo. Každý jiný bod leží od ní pod úhlem z [0, π),
takže dva z nich přesně seřadí jediný test orientace, na společném paprsku bližší dřív. Průchod vkládá
body v tomto pořadí a odebírá vrchol zásobníku, dokud poslední tři body nezahýbají ostře doleva;
zásobník je proto v každém kroku konvexním řetězcem a zůstávají v něm jen rohy. `hull` uvádí rohy
proti směru hodinových ručiček od kotvy, `indices` jejich pořadí na vstupu. Každý bod se jednou vloží a
nejvýše jednou odebere: `pops` je n − h pro h rohů a `scan_tests`, tedy testy orientace při průchodu
bez řazení, nejvýše 2(n − 2). Body jsou navzájem různá celá čísla `[x, y]`. `steps` má jeden řádek na
bod v úhlovém pořadí: kolik bodů odebral a kolik jich je potom na zásobníku.

## complexity

O(n log n), rozhoduje řazení podle úhlu

## motivation

Hledat obal hranu po hraně je pomalé, když na něm leží mnoho bodů. Ronald Graham v roce 1972 navrhl
body nejdřív dobře seřadit: při pohledu z nejnižšího bodu podle úhlu přicházejí rohy jeden za druhým a
každé špatné zahnutí se hned pozná. Cenou je jedno řazení, ať má množina jakýkoli tvar.

## steps

1. Vezměte nejnižší bod, z nejnižších ten nejvíc vlevo, jako kotvu a vložte ho na zásobník.
2. Ostatní seřaďte podle úhlu kolem kotvy, na společném paprsku bližší dřív.
3. Vezměte další bod. Dokud poslední dva body zásobníku a tento bod nezahýbají ostře doleva, odebírejte vrchol zásobníku.
4. Bod vložte.
5. Po posledním bodě jsou na zásobníku rohy, proti směru hodinových ručiček od kotvy.

Odebraný bod leží uvnitř trojúhelníku bodů, které zůstávají, nebo mezi dvěma z nich, takže rohem být
nemůže.

## complexity-interpretation

Řazení stojí přibližně n log n porovnání a určuje cenu. Následný průchod je lineární, i když má smyčku
ve smyčce: každý bod se jednou vloží a nejvýše jednou odebere, takže odebrání je n − h pro h rohů a
testů nejvýše 2(n − 2). Na rozdíl od balení dárku na tvaru množiny téměř nezáleží.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/graham-scan?lang=cs) a spusťte níže
uvedený požadavek. Sledujte v `steps` hloubku `depth`: klesá tam, kde se body odebírají, a skončí na 4,
tedy na počtu rohů. Odeberou se dva body, jeden uprostřed strany a jeden uvnitř, takže `pops` je 6 − 4.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## teaching

Nechte studenty seřadit několik bodů kolem nejnižšího od oka a potom každé porovnání zdůvodnit testem
orientace. První rozbité cvičení ponechá body uprostřed strany jako rohy. Druhé změní jen rozhodování
při shodě na paprsku a ztratí skutečný roh, což se u náhodných bodů projeví málokdy. Lean dokazuje, že
zásobník zahýbá v každém kroku doleva při jakémkoli pořadí.

## accessibility

Stopa je tabulka s jedním řádkem na bod: jeho číslo a souřadnice, kolik bodů odebral a hloubka
zásobníku. Nic se nesděluje jen barvou. Tabule textem říká, který bod se vkládá a které se odebírají, a
uvádí počet rohů i testů. Počet bodů i kroky jsou jezdce ovladatelné šipkami.

## objective.sort-by-angle

Seřadit body podle úhlu kolem nejnižšího bodu pomocí testů orientace: jeden vektorový součin přesně
seřadí dva body s celočíselnými souřadnicemi, na společném paprsku bližší dřív.

## objective.convex-stack

Držet zásobník a odebírat jeho vrchol, dokud poslední tři body zahýbají doprava nebo nezahýbají vůbec,
takže zásobník je v každém kroku konvexním řetězcem.

## objective.linear-scan

Vysvětlit, proč je průchod lineární: každý bod se jednou vloží a nejvýše jednou odebere, takže cenu
určuje řazení podle úhlu.

## misconception.needs-angles

Řazení podle úhlu potřebuje úhly; dva body kolem nejnižšího však na celých číslech přesně seřadí jeden
test orientace.

## misconception.popped-too-early

Odebraný bod může být ještě potřeba; leží ale uvnitř trojúhelníku bodů, které zůstávají, takže z něj
žádný další bod roh neudělá.

## misconception.quadratic-pops

Průchod je kvadratický, protože odebírá ve smyčce; bod se však jednou vloží a nejvýše jednou odebere,
takže všech odebrání dohromady je méně než bodů.

## exercise.keep-straight-points

Přestaňte odebírat, když poslední tři body leží na přímce, výpočet spusťte a přečtěte si, které
vlastnosti nezávislé orákulum označí.

## exercise.farthest-first

Seřaďte body na jednom paprsku od nejvzdálenějšího k nejbližšímu. Který roh průchod zahodí?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.distinct-points-on-the-grid

points obsahuje 3 až 1 000 různých bodů [x, y] s celými čísly o velikosti nejvýše 100 000 000.

## property.hull-by-monotone-chain

rohy jsou stejné jako u monotónního řetězce, proti směru hodinových ručiček od nejnižšího bodu, každý
se svým pořadím na vstupu

## property.scan-cost-counted

každý bod, který není rohem, se jednou odebere a testů orientace je tolik jako při přehraném průchodu

## property.scan-trace-replays

řádky berou body v úhlovém pořadí, každý s počtem odebraných bodů a hloubkou zásobníku

## formal.scope

Lean dokazuje, že zásobník zahýbá v každém kroku ostře doleva při jakémkoli pořadí bodů a že obsahuje
jen body ze vstupu, a obal každého referenčního případu formuluje jako větu o svém vlastním řazení a
průchodu; že žádný bod nezůstane venku, obecně dokázáno není, a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## param.points

navzájem různé body [x, y], celá čísla o velikosti nejvýše 100 000 000
