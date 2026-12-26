---
schema: algoglyph.i18n/v1
id: simple-closed-path
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:e29458761b8086ce"
  summary: "sha256:64621dfdbbde63d2"
  explanation: "sha256:a9bbe46cc3d7cc38"
  complexity: "sha256:997ff68d4433a2da"
  exercise.last-ray-nearest-first: "sha256:dddaf0bb54c718f6"
  exercise.sort-clockwise: "sha256:177fda83c15846c5"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.distinct-points-not-on-one-line: "sha256:2bff1fbeb3b79f4f"
  property.path-visits-every-point: "sha256:f22fdfef34685694"
  property.path-never-crosses: "sha256:be81f99a76921a08"
  property.angular-trace-replays: "sha256:9f48ff945bb834f7"
  formal.scope: "sha256:1267f3901b798961"
  param.points: "sha256:2b79dd5ecba87945"
  motivation: "sha256:22573c2cefe88edb"
  steps: "sha256:0cd1f92962ed035c"
  complexity-interpretation: "sha256:dab333068bc4bf6f"
  experiment: "sha256:5d17e449c2d9ad4e"
  teaching: "sha256:0b76bfec688731e7"
  accessibility: "sha256:9860395270b69790"
  objective.sort-by-angle: "sha256:e8277904285d9b57"
  objective.star-shaped: "sha256:a8b7920e9eef5002"
  objective.last-ray: "sha256:1f2a3e73406321d3"
  misconception.given-order: "sha256:83d16b8ab65d8d86"
  misconception.path-is-the-hull: "sha256:20b0b1a03b0f8dbe"
  misconception.nearest-first-everywhere: "sha256:3c06ce5d26059673"
---

## title

Jednoduchá uzavřená cesta

## summary

Spojí množinu bodů do mnohoúhelníku, který sám sebe nikdy nekříží: seřadí je podle úhlu kolem
nejnižšího bodu a v tomto pořadí je propojí.

## explanation

Kotvou je nejnižší bod, z nejnižších ten nejvíc vlevo. Každý jiný bod leží od ní pod úhlem z [0, π),
takže dva z nich seřadí jediný test orientace, na společném paprsku bližší dřív. Na posledním paprsku
se body berou od nejvzdálenějšího, jinak by přes ně vedla uzavírací hrana zpátky ke kotvě. `path` je
mnohoúhelník od kotvy a `order` pořadí každého jeho vrcholu na vstupu. `steps` má jeden řádek na vrchol
s číslem jeho paprsku, počítaným od 1 podle úhlu; kotva má 0. Body jsou navzájem různá celá čísla
`[x, y]` a neleží všechny na jedné přímce.

## complexity

O(n log n), řazení podle úhlu

## motivation

Zeměměřič obejde pole, zapíše polohu kůlů a chce všemi vést jeden plot. V pořadí, jak je zapsal, se
plot sám kříží. Když se postaví k nejnižšímu kůlu a pomalu se otáčí zprava doleva, potkává ostatní
v pořadí, ve kterém se nekříží nikdy. Ze stejného pořadí vychází Grahamovo prohledávání konvexního
obalu.

## steps

1. Vezměte nejnižší bod, z nejnižších ten nejvíc vlevo, jako kotvu.
2. Ostatní body seřaďte podle úhlu kolem ní, na společném paprsku bližší dřív.
3. Najděte poslední paprsek, tedy body s největším úhlem, a jejich pořadí obraťte: vzdálenější dřív.
4. Body v tomto pořadí spojte a cestu uzavřete zpátky ke kotvě.

Bez kroku 3 by uzavírací hrana vedla zpátky přes body, které právě navštívila.

## complexity-interpretation

Řazení stojí přibližně n log n testů orientace a spojení bodů je jeden průchod. Ověřovat výsledek po
dvojicích je mnohem víc práce, n² dvojic hran, takže pořadí se nejen snadno najde, ale také se na něj dá
spolehnout: cesta podle úhlu kontrolu nepotřebuje.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?lang=cs) a
spusťte níže uvedený požadavek. V `steps` leží body `[0,2]` a `[0,1]` na posledním paprsku a
vzdálenější z nich je první. Potom přidejte `[1,1]`: leží na paprsku bodu `[2,2]` a navštíví se před
ním, protože tento paprsek není poslední.

```json input
{"points":[[0,0],[2,0],[2,2],[0,1],[0,2]]}
```

## teaching

Dejte studentům sedm teček a chtějte plot bez křížení; většina ho najde, málokdo řekne, proč funguje.
První rozbité cvičení zapomene na poslední paprsek a chybuje jen tehdy, leží-li na něm dva body, takže
ho náhodné testy často přehlédnou. Druhé řadí po směru hodinových ručiček: mnohoúhelník se nekříží ani
tak a liší se jen stopa, což odděluje to, co je slíbeno, od způsobu, jak se toho dosáhne.

## accessibility

Stopa je tabulka s jedním řádkem na vrchol: jeho číslo, souřadnice a paprsek. Nic se nesděluje jen
barvou. Tabule kotvu i každý připojený vrchol pojmenuje textem. Počet bodů i kroky jsou jezdce
ovladatelné šipkami.

## objective.sort-by-angle

Seřadit body podle úhlu kolem nejnižšího bodu jedním testem orientace na dvojici a při shodě rozhodnout
podle vzdálenosti.

## objective.star-shaped

Vysvětlit, proč spojení v tomto pořadí dává mnohoúhelník hvězdicovitý vůči kotvě, který sám sebe křížit
nemůže.

## objective.last-ray

Brát body na posledním paprsku od nejvzdálenějšího, aby přes ně nevedla uzavírací hrana zpátky ke kotvě.

## misconception.given-order

Body se dají spojit v pořadí, v jakém byly zadány; taková cesta se ale kříží, jakmile se potkají dvě
její hrany, a brání tomu právě úhel kolem jednoho pevného bodu.

## misconception.path-is-the-hull

Cesta je obal; navštíví však každý bod, takže se prohýbá dovnitř, kdežto obal si nechává jen rohy.

## misconception.nearest-first-everywhere

Bližší dřív je správně na každém paprsku; na posledním by ale cesta zpátky ke kotvě vedla přes právě
navštívené body.

## exercise.last-ray-nearest-first

Nechte body posledního paprsku od nejbližšího, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Která hrana vede přes vrchol?

## exercise.sort-clockwise

Obraťte porovnání úhlů. Cesta se nekříží ani teď; v čem je jiná?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.distinct-points-not-on-one-line

points obsahuje 3 až 400 různých bodů [x, y] s celými čísly o velikosti nejvýše 100 000 000, které
neleží všechny na jedné přímce.

## property.path-visits-every-point

cesta začíná v nejnižším bodě a navštíví každý bod jednou, každý se svým pořadím na vstupu

## property.path-never-crosses

žádné dvě hrany uzavřené cesty nemají společný bod, jen sousední svůj společný vrchol

## property.angular-trace-replays

řádky berou body podle úhlu kolem kotvy, na paprsku bližší dřív a na posledním vzdálenější dřív

## formal.scope

Lean dokazuje, že jeden test orientace řadí body nad kotvou podle úhlu a že certifikát drží dvě hrany od
sebe, a cestu každého referenčního případu formuluje jako větu o svém vlastním řazení; že je každá
taková cesta jednoduchá, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.points

navzájem různé body [x, y], celá čísla o velikosti nejvýše 100 000 000
