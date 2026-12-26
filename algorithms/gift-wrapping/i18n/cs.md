---
schema: algoglyph.i18n/v1
id: gift-wrapping
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:5b7cd76c442d93da"
  summary: "sha256:062e6362313d1894"
  explanation: "sha256:7798e48e7e9b6ec5"
  complexity: "sha256:89b24c68509e5fdf"
  exercise.turn-the-other-way: "sha256:7917445cf0773242"
  exercise.nearest-on-the-line: "sha256:4e5ad1d3c9f4919c"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.distinct-points-on-the-grid: "sha256:37db85ec2de30b62"
  property.hull-by-monotone-chain: "sha256:a5c37b4f1924a38f"
  property.march-cost-counted: "sha256:b9adc358afafc5b7"
  property.march-trace-replays: "sha256:3ef5d38c6e954c2f"
  formal.scope: "sha256:6614ee57715c5a9c"
  param.points: "sha256:2b79dd5ecba87945"
  motivation: "sha256:d988ec3e0f17669c"
  steps: "sha256:b73ef59e0f1f7d48"
  complexity-interpretation: "sha256:10cffcc10e5a99c5"
  experiment: "sha256:83cb1e0665d4bc74"
  teaching: "sha256:c88b7d5ea762ea13"
  accessibility: "sha256:c4ba96861d710d4c"
  objective.march-around: "sha256:382cae5adaf55e8a"
  objective.farthest-on-a-line: "sha256:9abb040f44f893e4"
  objective.work-follows-the-hull: "sha256:96899395561ab700"
  misconception.needs-angles: "sha256:cd760064bdf98fae"
  misconception.boundary-point-is-a-corner: "sha256:598f5822a9847153"
  misconception.always-quadratic: "sha256:020f80ec2ed3262d"
---

## title

Balení dárku

## summary

Najde konvexní obal množiny bodů jejím obejitím (Jarvisův pochod): z nejnižšího bodu vybere v každém
kroku jako další roh ten bod, který má všechny ostatní po levé ruce.

## explanation

Každý krok projde všechny body a drží si kandidáta. Nahradí ho každým bodem, který leží ostře vpravo
od něj, nebo na jeho přímce a dál: jeden test orientace na bod, žádné úhly a žádné dělení. Z kandidátů
na jedné přímce vyhrává nejvzdálenější, takže bod uprostřed hrany obalu se nikdy nevezme jako roh.
`hull` uvádí rohy proti směru hodinových ručiček od nejnižšího bodu (z nejnižších toho nejvíc vlevo),
`indices` jejich pořadí na vstupu. Každý krok testuje všechny body kromě svého rohu a prvního
kandidáta, takže `orientation_tests` je h(n − 2) pro h rohů. Body jsou navzájem různá celá čísla
`[x, y]`. `steps` má jeden řádek na hranu obalu: roh, jeho polohu a roh, ke kterému pochod pokračuje.

## complexity

O(nh) testů orientace pro h vrcholů obalu; O(n²), když na obalu leží každý bod

## motivation

Natáhněte gumičku kolem několika hřebíků a pusťte ji: tvar, který zaujme, je konvexní obal. Ohraničuje
množinu měření, napoví, zda se dvě tělesa mohou srazit, a dá plochu, kterou prošlo stádo nebo flotila.
Nejpřímější způsob, jak ho najít, je balit množinu jako dárek, hranu po hraně.

## steps

1. Začněte v nejnižším bodě, z nejnižších v tom nejvíc vlevo. Ten je rohem určitě.
2. Vezměte kterýkoli jiný bod jako kandidáta na další roh.
3. Otestujte všechny zbylé body: leží-li některý vpravo od přímky ke kandidátovi, nebo na ní a dál, stane se kandidátem on.
4. Po posledním bodě má kandidát všechny ostatní po levé ruce. Přejděte k němu.
5. Opakujte, dokud nejste zpátky na začátku.

Nejvzdálenější bod na přímce vyhrává proto, že bližší by ležel uprostřed hrany.

## complexity-interpretation

Každý roh stojí n − 2 orientačních testů, takže práce je tento počet krát počet rohů. Při deseti rozích
mezi tisícem bodů je to asi deset průchodů daty, méně, než kolik by stálo jejich seřazení. Je-li rohem
každý bod, jako na kružnici, je průchodů n a vyhrává Grahamovo prohledávání.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?lang=cs) a spusťte
níže uvedený požadavek. Obal má čtyři rohy a `orientation_tests` je 4 · 4 = 16. Posuňte bod `[2,2]`
kamkoli dovnitř: nic se nezmění. Potom ho posuňte ven, na `[6,2]`: přibude pátý roh a testů bude 20.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## teaching

Zahrajte si to s lidmi místo bodů a s provazem. První rozbité cvičení se otáčí na druhou stranu a
najde přesto konvexní tvar, jen po směru hodinových ručiček, takže ukazuje, že k odpovědi patří i
pořadí rohů. Druhé bere na přímce nejbližší bod a jeden roh uřízne. Orákulum hledá obal jinou metodou,
takže chybu pochodu zopakovat nemůže.

## accessibility

Stopa je tabulka s jedním řádkem na hranu: roh, jeho souřadnice a další roh. Nic se nesděluje jen
barvou. Tabule současný roh a kandidáta pojmenuje textem a uvádí počet rohů i testů. Počet bodů i kroky
jsou jezdce ovladatelné šipkami.

## objective.march-around

Obejít množinu od nejnižšího bodu a v každém kroku držet kandidáta, který má všechny ostatní po levé
ruce, s jedním testem orientace na bod a bez úhlů i dělení.

## objective.farthest-on-a-line

Vysvětlit, proč z kandidátů na jedné přímce vyhrává nejvzdálenější, takže se body uprostřed hrany obalu
nikdy nevezmou jako rohy.

## objective.work-follows-the-hull

Dát práci do souvislosti s obalem: n − 2 orientačních testů na každý vrchol obalu, tedy rychle na
rovnoměrné množině a kvadraticky na kružnici, kde je rohem každý bod.

## misconception.needs-angles

Pochod potřebuje úhly; který ze dvou kandidátů leží víc vpravo, však přesně určí jeden test orientace,
bez úhlu a bez dělení.

## misconception.boundary-point-is-a-corner

Bod na hranici je roh; bod uprostřed hrany ale na obalu leží, a rohem není, a nejvzdálenější kandidát
na přímce ho vynechá.

## misconception.always-quadratic

Metoda je pomalá, protože je kvadratická; práce je však n − 2 orientačních testů na roh, takže množina s několika
rohy se zabalí rychleji, než by se dala seřadit.

## exercise.turn-the-other-way

Držte kandidáta, který má všechny body po pravé ruce místo levé, výpočet spusťte a přečtěte si, které
vlastnosti nezávislé orákulum označí. Jaký tvar vyjde?

## exercise.nearest-on-the-line

Z kandidátů na jedné přímce dejte přednost nejbližšímu. Který roh se přehlédne?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.distinct-points-on-the-grid

points obsahuje 3 až 1 000 různých bodů [x, y] s celými čísly o velikosti nejvýše 100 000 000.

## property.hull-by-monotone-chain

rohy jsou stejné jako u monotónního řetězce, proti směru hodinových ručiček od nejnižšího bodu, každý
se svým pořadím na vstupu

## property.march-cost-counted

každý roh stojí jeden test orientace na každý bod kromě sebe a svého prvního kandidáta

## property.march-trace-replays

řádky jsou hrany obalu v pořadí, každá od rohu k dalšímu a poslední zpět na začátek

## formal.scope

Lean dokazuje, že celý konvexní obal leží vlevo od každé hrany, kterou kontrola přijme, a že roh nikdy
neleží uvnitř hrany, a obal každého referenčního případu formuluje jako větu o svém vlastním pochodu;
že pochod vrátí obal pro každý vstup, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě
tento model.

## param.points

navzájem různé body [x, y], celá čísla o velikosti nejvýše 100 000 000
