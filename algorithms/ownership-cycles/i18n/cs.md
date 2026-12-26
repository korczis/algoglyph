---
schema: algoglyph.i18n/v1
id: ownership-cycles
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:0a6d786c4d32098d"
  summary: "sha256:19b0fb07ed77dacc"
  explanation: "sha256:e0655c6bec54fcf7"
  complexity: "sha256:2f838c97687d0598"
  exercise.cycles-through-the-root-only: "sha256:d60f4aa559704426"
  exercise.first-company-only: "sha256:289ce691865e1a2c"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.holdings-between-companies: "sha256:30654923eee4ccbb"
  property.verdict-by-reachability: "sha256:b188b3f5a1f7dc82"
  property.cycles-are-closed-walks: "sha256:d01a939df6e77d82"
  property.holdings-trace-replays: "sha256:2f894963d00714c9"
  formal.scope: "sha256:b8184906a9a9743b"
  param.edges: "sha256:7fead0bd7c1d5831"
  param.vertices: "sha256:53b1c715ae1de71f"
  motivation: "sha256:4845fc439b0aa54b"
  steps: "sha256:de8e32851dd3b6a1"
  complexity-interpretation: "sha256:ffc93e7e4581182a"
  experiment: "sha256:0d3fd47c85e1d0d9"
  teaching: "sha256:7151e7c7513430f5"
  accessibility: "sha256:a431297a2f79735c"
  objective.three-colours: "sha256:dd8377f3e7aec42b"
  objective.read-off-the-stack: "sha256:157991e528f21f7e"
  objective.compare-inputs: "sha256:d6cc5e93a024c035"
  misconception.lists-every-cycle: "sha256:2066ecdc30329a40"
  misconception.met-twice-is-a-cycle: "sha256:00e20fd763167b12"
  misconception.one-search-is-enough: "sha256:d84984e8c066bd28"
identical:
  - complexity
---

## title

Kruhové vlastnictví obarvením při prohledávání do hloubky

## summary

Najde kruhové vlastnictví v orientovaném grafu podílů, kde každá hrana je podíl společnosti `from` ve
společnosti `to`: prohledávání do hloubky, které každý vrchol barví bíle (neviděný), šedě (na
zásobníku) nebo černě (dokončený), postupně z každého ještě bílého vrcholu.

## explanation

Hrana do šedého vrcholu uzavírá cyklus, který se přečte ze zásobníku, a graf má cyklus právě tehdy, když
taková hrana existuje. Hrany každého vrcholu se zkoušejí v pořadí, v jakém jsou uvedeny. `cycles` uvádí
každý uzavřený cyklus, jeho vrcholy ve směru hran od vrcholu, do kterého uzavírací hrana vstupuje;
`edges` příslušné indexy hran, i-tá vede z i-tého vrcholu do dalšího a poslední zpátky do prvního.
`acyclic` je pravda, když se žádný cyklus neuzavřel; `on_cycle` uvádí vrcholy nalezených cyklů. `steps`
má jeden řádek na podíl v pořadí, v jakém se zkoumají, s barvou, kterou má v tu chvíli společnost, k níž
vede. Třetí číslo hrany, velikost podílu, se přijímá, ale nepoužívá.

## complexity

O(V + E)

## motivation

Společnost A drží podíl v B, B v C a C v A. Na papíře má každá vlastníka; ve skutečnosti vlastní kruh
sám sebe, jeho kapitál se počítá víckrát a zvenčí nikdo nepozná, kdo rozhoduje. Auditoři a vyšetřovatelé
hledají takové kruhy mezi tisíci podílů, kde je na schématu žádné oko nenajde.

## steps

1. Obarvěte všechny společnosti bíle.
2. Začněte u první bílé společnosti a obarvěte ji šedě: leží na právě sledované cestě.
3. Prozkoumejte její další podíl. Do bílé společnosti se vstoupí a také se obarví šedě.
4. Šedá společnost už na cestě leží: podíl uzavírá kruh, který se přečte z cesty zpátky k ní.
5. Společnost, které žádný podíl nezbývá, obarvěte černě a opusťte.
6. Když je cesta prázdná, začněte znovu u další bílé společnosti.

Černá společnost potkaná znovu kruh neznamená: je dokončená, takže zpátky na cestu vést nemůže.

## complexity-interpretation

Do každé společnosti se vstoupí jednou a každý podíl se prozkoumá jednou, takže hledání je lineární:
`scans` je vždy počet podílů. Vypsat všechny kruhy je něco jiného, jejich počet může růst exponenciálně;
toto hledání vypíše jeden na každý uzavírací podíl, což stačí k odpovědi, zda nějaký existuje.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?lang=cs) a spusťte
níže uvedený požadavek. Vypíše se jeden kruh, 1 a 2, a poslední řádek `steps` najde společnost 3 bílou.
Přidejte podíl `[3,1]`: objeví se druhý kruh, který má s prvním společné dvě společnosti.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,1],[2,3]]}
```

## teaching

Dejte každému studentovi kartu se společnostmi, které ta jeho drží, a nechte je projít cestu
s provázkem: provázek je šedá cesta. Obvyklou chybou jsou jen dvě barvy, a společnost se dvěma vlastníky
potom vypadá jako kruh. První rozbité cvičení najde jen kruhy přes výchozí společnost, druhé jen ty,
které jsou dosažitelné ze společnosti 0.

## accessibility

Stopa je tabulka s jedním řádkem na podíl a barvy jsou v ní zapsané slovy white, grey a black. Tabule
navíc šedé společnosti kroužkuje a černé vyplňuje, takže barva není nikdy jediným znakem. Počet
společností i křížových podílů jsou jezdce ovladatelné šipkami.

## objective.three-colours

Barvit vrcholy bíle, šedě a černě podle toho, jak je prohledávání do hloubky potká, vstoupí do nich a
dokončí je; hrana, která dojde do šedého vrcholu, uzavírá cyklus společností, které se navzájem vlastní.

## objective.read-off-the-stack

Přečíst každý cyklus ze zásobníku ve chvíli, kdy se narazí na jeho uzavírací hranu, a na konci vidět
označený každý vrchol na nalezeném cyklu.

## objective.compare-inputs

Porovnat vstup s vlastnictvím, do kterého křížové podíly vkládají cykly, s vrstveným acyklickým grafem,
který žádný nemá a vyjde jako acyklický.

## misconception.lists-every-cycle

Obarvení při prohledávání do hloubky nevypíše všechny cykly grafu; ohlásí jeden cyklus na zpětnou hranu,
takže překrývající se cykly se mohou schovat za jediné hlášení, a jen silné komponenty sdruží všechny
společnosti, které na nějakém cyklu leží.

## misconception.met-twice-is-a-cycle

Společnost potkaná podruhé uzavírá cyklus; platí to jen o šedé, protože černá je dokončená a má prostě
dva vlastníky.

## misconception.one-search-is-enough

Stačí jedno hledání z první společnosti; cyklus, ke kterému od ní žádná cesta nevede, se však najde jen
proto, že hledání začíná z každé bílé společnosti.

## exercise.cycles-through-the-root-only

Nechte šedou společnost uzavřít cyklus jen tehdy, když v ní hledání začalo, výpočet spusťte a přečtěte
si, které vlastnosti nezávislé orákulum označí. Které kruhy se přehlédnou?

## exercise.first-company-only

Hledejte jen z první společnosti a z žádné jiné. Kterou společnost tohoto požadavku hledání nepotká?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.holdings-between-companies

vertices je 1 až 240 a edges obsahuje nejvýše 2 400 dvojic [vlastník, vlastněná] společností od 0 do
vertices − 1, každou s velikostí podílu nebo bez ní.

## property.verdict-by-reachability

acyklický se řekne právě tehdy, když žádná společnost přes podíly nedojde sama k sobě, jinak je nějaký
cyklus uveden

## property.cycles-are-closed-walks

každý cyklus vede po svých podílech přes různé společnosti zpátky do první a on_cycle tyto společnosti
uvádí

## property.holdings-trace-replays

řádky jsou podíly tak, jak je zkoumá prohledávání do hloubky, a každý šedý uzavírá další cyklus

## formal.scope

Lean dokazuje, že pořadí rostoucí podél každého podílu a ohlášený cyklus se vylučují, a pro každý
referenční případ formuluje verdikt vlastního odlupování a to, že uvedené cykly jsou řetězy podílů; že
hledání cyklus najde, kdykoli nějaký existuje, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá
právě tento model.

## param.vertices

společnosti jsou 0 až n − 1

## param.edges

podíly [vlastník, vlastněná] nebo [vlastník, vlastněná, podíl]
