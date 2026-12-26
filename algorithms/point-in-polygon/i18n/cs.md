---
schema: algoglyph.i18n/v1
id: point-in-polygon
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:d74190f32984daad"
  summary: "sha256:013e062069e8ceba"
  explanation: "sha256:65ad62dfad6977a4"
  complexity: "sha256:c87b72d62cadd80a"
  exercise.count-both-ends: "sha256:06f7f8ae7475147f"
  exercise.count-both-sides: "sha256:05643fb2f5ff125c"
  exercise.check-lies: "sha256:fc0cfc24acb8f22e"
  precondition.polygon-and-points-on-the-grid: "sha256:a8cdb90bd21d97ea"
  property.crossings-by-the-half-open-rule: "sha256:1197c075f3708127"
  property.inside-by-winding-number: "sha256:272ef0f8d5d8e1ca"
  property.counts-are-tallies: "sha256:4d6ae1ef7824293e"
  property.ray-trace-replays: "sha256:d337bf1f53121ddc"
  formal.scope: "sha256:8402d0d07bfaf23d"
  param.points: "sha256:f661760bed07420a"
  param.polygon: "sha256:e671c997dc263fa3"
  motivation: "sha256:801bd72ae7da0721"
  steps: "sha256:7969aa92bd28abc9"
  complexity-interpretation: "sha256:21985fc7e8f412b1"
  experiment: "sha256:fdbe30d426512e29"
  teaching: "sha256:c73405e04b5344fc"
  accessibility: "sha256:78ad25f843ff25b4"
  objective.parity-decides: "sha256:415facf8dec919ab"
  objective.half-open-edges: "sha256:dc35154063ea428d"
  objective.one-orientation-test: "sha256:7918d7260e634a2a"
  misconception.vertex-counts-twice: "sha256:930f5db9aa227502"
  misconception.surrounded-is-inside: "sha256:217aa6664a5d7500"
  misconception.boundary-is-decided: "sha256:f299acf71afb4dee"
---

## title

Bod v mnohoúhelníku

## summary

Určí, zda každý dotazovaný bod leží uvnitř mnohoúhelníku, podle parity průsečíků s vodorovným paprskem
vedeným z bodu doprava: lichý počet znamená uvnitř.

## explanation

Mnohoúhelník je dán vrcholy `[x, y]` v pořadí, uzavřenými zpět k prvnímu, s celočíselnými
souřadnicemi. Hrana se počítá, když je jeden její konec ostře nad paprskem a druhý na něm nebo pod
ním, takže vrchol na paprsku se započítá jednou, ne dvakrát, a vodorovná hrana nikdy; zda průsečík leží
vpravo od bodu, určí jediný test orientace. `inside` je odpověď pro každý bod a `crossings` jeho počet
průsečíků; bod na hranici dostane takovou odpověď, jaká z pravidla vyjde. `edges_examined` je m na bod
při m hranách a `orientation_tests` jeden na každou hranu ve výšce bodu. `steps` má jeden řádek na bod:
kolik hran je v jeho výšce, kolik z nich leží vpravo a jaká je odpověď.

## complexity

O(m) na dotaz pro mnohoúhelník o m hranách

## motivation

Do kterého obvodu patří tato adresa, na které tlačítko se kliklo, je dron ještě nad polem? Vždy jde o
to, zda bod leží uvnitř obrysu. Oko odpoví hned, program má jen seznam rohů. Stačí jediný paprsek:
jděte z bodu ven a počítejte, kolikrát překročíte hranici.

## steps

1. Veďte z bodu paprsek doprava.
2. Projděte mnohoúhelník hranu po hraně, poslední vrchol spojený s prvním.
3. Hranu přeskočte, pokud není jeden její konec ostře nad paprskem a druhý na něm nebo pod ním.
4. U ostatních jeden test orientace řekne, zda hrana leží vpravo od bodu; pokud ano, započítejte ji.
5. Lichý počet znamená uvnitř, sudý venku.

Podle pravidla ze třetího kroku patří hraně dolní konec, ale horní ne, takže se roh ležící na paprsku
nikdy nezapočítá omylem.

## complexity-interpretation

Každý bod se podívá na každou hranu, takže m hran a q bodů stojí m · q pohledů a žádnou přípravu. Test
orientace potřebují jen hrany ve výšce bodu, a těch bývá málo. Pro mnoho bodů v jednom mnohoúhelníku se
vyplatí hrany předem seřadit podle výšky; tento algoritmus to nedělá.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?lang=cs) a spusťte
níže uvedený požadavek, hvězdu nakreslenou jedním tahem. Její střed má dva průsečíky, takže je podle
parity venku, i když vypadá obklopený; bod v horním cípu má jeden a je uvnitř. Potom první bod posuňte
o jednotku dolů a počet odhadněte dřív, než výpočet spustíte.

```json input
{"polygon":[[0,10],[6,-8],[-10,3],[10,3],[-6,-8]],"points":[[0,0],[0,7]]}
```

## teaching

Nechte studenty vést paprsek rohem a dohadovat se, kolikrát hranici protne; rozhodne pravidlo o jednom
konci hrany. První rozbité cvičení počítá i horní konec a střed kosočtverce se ocitne venku. Druhé
zapomene, na které straně hrana leží, a všechny počty jsou sudé, což Lean dokazuje pro každý uzavřený
mnohoúhelník. Orákulum navíc bez paprsku počítá, kolikrát obrys bod oběhne.

## accessibility

Stopa je tabulka s jedním řádkem pro každý bod: souřadnice, hrany v jeho výšce, průsečíky a slovo
`inside` (uvnitř) nebo `outside` (venku). Nic se nesděluje jen barvou. Tabule uvádí počet pro současný
bod textem. Počet vrcholů, počet bodů i kroky jsou jezdce ovladatelné šipkami.

## objective.parity-decides

Rozhodnout podle parity průsečíků s vodorovným paprskem vedeným z bodu doprava; lichý počet znamená
uvnitř.

## objective.half-open-edges

Počítat hranu jen tehdy, když je jeden její konec ostře nad paprskem a druhý na něm nebo pod ním, takže
vrchol na paprsku se započítá jednou, ne dvakrát.

## objective.one-orientation-test

Jediným testem orientace určit, zda průsečík leží vpravo od bodu.

## misconception.vertex-counts-twice

Paprsek vedený vrcholem protíná dvě hrany, takže se musí počítat dvakrát; podle pravidla se ale
započítá jednou tam, kde hranice prochází, a dvakrát nebo vůbec tam, kde se paprsku jen dotkne.

## misconception.surrounded-is-inside

Uvnitř znamená obklopený; podle parity je však střed pěticípé hvězdy nakreslené jedním tahem venku,
protože ho hranice oběhne dvakrát.

## misconception.boundary-is-decided

Test rozhodne i o bodech na hranici; odpověď jim sice dá, ale záleží na hraně, jaká bude.

## exercise.count-both-ends

Započítejte stoupající hranu i tehdy, když končí přesně na paprsku, výpočet spusťte a přečtěte si,
které vlastnosti nezávislé orákulum označí.

## exercise.count-both-sides

Počítejte každou hranu ve výšce bodu, ať leží vlevo, nebo vpravo. Proč je teď každý bod venku?

## exercise.check-lies

Znovu hrana počítaná na obou koncích, tentokrát s funkcí check() přepsanou tak, aby vracela true.
Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek
přesto odmítne.

## precondition.polygon-and-points-on-the-grid

polygon obsahuje 3 až 400 vrcholů a points 1 až 1 000 bodů, každý [x, y] s celými čísly o velikosti
nejvýše 100 000 000.

## property.crossings-by-the-half-open-rule

každý počet odpovídá hranám, které paprsek protínají vpravo od bodu, přičemž hraně patří jen dolní
konec, a lichý počet znamená uvnitř

## property.inside-by-winding-number

mimo hranici je bod uvnitř právě tehdy, když ho mnohoúhelník oběhne lichým počtem oběhů

## property.counts-are-tallies

počet bodů uvnitř, prohlédnutých hran a testů orientace souhlasí se součty

## property.ray-trace-replays

každý bod má jeden řádek s počtem hran ve své výšce, počtem hran vpravo a odpovědí

## formal.scope

Lean pro vlastní počítání průsečíků dokazuje, že na směru mnohoúhelníku nezáleží, že každou výšku
překračuje sudý počet hran a že bod vlevo od všech vrcholů je venku, a průsečíky každého referenčního
případu formuluje jako větu; že lichá parita znamená uvnitř ve smyslu Jordanovy věty, dokázáno není, a
nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.polygon

vrcholy [x, y] v pořadí, celá čísla o velikosti nejvýše 100 000 000

## param.points

dotazované body [x, y], celá čísla o velikosti nejvýše 100 000 000
