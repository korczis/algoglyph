---
schema: algoglyph.i18n/v1
id: euler-tour
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:c776701d8874734d"
  summary: "sha256:7dcce7a46e45e095"
  explanation: "sha256:e903ee2677541fdd"
  complexity: "sha256:2f838c97687d0598"
  exercise.forget-the-used-mark: "sha256:a8328981fe710d1b"
  exercise.emit-in-list-order: "sha256:d8e494036ad341c9"
  exercise.check-lies: "sha256:7cb6c498e524cbf5"
  precondition.tour-graph-with-a-start: "sha256:446518e4e1416bcd"
  property.each-edge-of-the-piece-once: "sha256:b1e2906aab5962ff"
  property.trail-exactly-when-possible: "sha256:ad62405ccff4bf64"
  property.tour-ends-described: "sha256:232eeeaee71c9b17"
  property.degrees-and-scans-counted: "sha256:4dd2e3b48bd8b64b"
  property.tour-trace-replays: "sha256:d86ac6c0ea291d58"
  formal.scope: "sha256:0676c894e3966aed"
  param.edges: "sha256:ce6b23c881666e84"
  param.start: "sha256:be0be7de719af523"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:801cd303778110ce"
  steps: "sha256:3b1a58c1896f7994"
  complexity-interpretation: "sha256:6fa0178778f4455b"
  experiment: "sha256:64e6f21df8d663b0"
  teaching: "sha256:4068f79d6f5a0af0"
  accessibility: "sha256:7aa3ee33ca085624"
  objective.splice-cycles: "sha256:67874e4e57e1c8e4"
  objective.even-degrees: "sha256:1d72e59d805947e5"
  objective.stuck-at-the-start: "sha256:60c741251300db74"
  misconception.stuck-is-failure: "sha256:712c4bdb040c706c"
identical:
  - complexity
---

## title

Eulerovský tah

## summary

Projde každou hranu neorientovaného grafu právě jednou, a to Hierholzerovým algoritmem se zásobníkem:
ze `start` jde po nepoužitých hranách, dokud může. Jsou-li všechny stupně sudé, uvázne jen tam, kde
začal současný cyklus. Potom couvá a vydává vrcholy a při každém couvnutí vloží do tahu další cyklus.

## explanation

Hrany každého vrcholu se zkoušejí v pořadí, v jakém jsou zapsány, a každá hrana se jednou projde a
jednou vydá. `tour` uvádí vrcholy a `edges` čísla hran mezi nimi, od začátku. Jsou-li všechny stupně
sudé a všechny hrany leží v komponentě začátku, je tah uzavřený a obsahuje každou hranu. S lichými
stupni uzavřený tah neexistuje: průchod je jedním otevřeným tahem jen z jednoho z právě dvou lichých
vrcholů a `trail` říká, zda každá hrana spojuje oba vrcholy kolem sebe. `odd` je počet vrcholů lichého
stupně, `scans` počet prohlédnutých hran. `steps` průchod vypráví: každou projitou hranu s vrcholem,
do kterého vede, každý vydaný vrchol s hranou, která do něj přivedla (−1 u začátku), a kolik vrcholů
je potom na zásobníku.

## complexity

O(V + E)

## motivation

Dá se jedinou procházkou přejít každý most v Královci právě jednou? Leonhard Euler odpověděl v roce
1736 počítáním: průchod místem spotřebuje dva jeho mosty, takže lichý počet mostů smějí mít nejvýše
dvě místa. Carl Hierholzer později ukázal, jak takovou procházku najít, pokud existuje. Stejnou otázku
dnes řeší trasy zametacích vozů, kreslicí stroje i skládání genomu.

## steps

1. Vložte začátek na zásobník.
2. Podívejte se na vrchol nahoře. Má-li nepoužitou hranu, projděte ji, označte ji za použitou a vrchol na jejím druhém konci vložte na zásobník.
3. Nemá-li žádnou, vezměte ho ze zásobníku a vydejte ho i s hranou, která do něj přivedla.
4. Opakujte, dokud zásobník není prázdný, a vydané vrcholy čtěte od konce.

Cykly spojuje právě couvání: vrchol, kterému zbyly hrany, zahájí nový cyklus a ten se vydá dřív než
cesta, která do vrcholu vedla.

## complexity-interpretation

Každý vrchol přečte svůj seznam hran jednou, ukazatelem, který se nikdy nevrací, a hrana je v
seznamech obou svých konců. Prohlédne se tedy dvakrát, smyčka jednou, a práce roste s počtem hran, ne
s počtem možných tahů. Na zásobníku je nejvýš o jeden vrchol víc, než kolik je hran.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/euler-tour?lang=cs) a spusťte níže
uvedený požadavek, dva trojúhelníky se společným vrcholem 2. Najděte v `steps` první `emit`: průchod je
zpátky na začátku, ale hrany ještě zbývají; druhý trojúhelník se projde až potom. Pak odeberte
poslední hranu: dva stupně budou liché, ani jeden u začátku, a `trail` se změní na false.

```json input
{"vertices":5,"start":0,"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2]]}
```

## teaching

Začněte počtem lichých vrcholů, ještě před algoritmem: studenti dokážou ručně rozhodnout, zda lze
obrázek nakreslit jedním tahem. První rozbité cvičení prochází hrany dvakrát, druhé vydá každou hranu
jednou, ale ve špatném pořadí, takže chybu prozradí jen napojení tahu. Správných tahů má graf mnoho,
proto orákulum žádný neporovnává; ověřuje to, co musí splnit každý z nich.

## accessibility

Stopa je tabulka s jedním řádkem pro každý krok: slovo `walk` (projít) nebo `emit` (vydat), vrchol,
hrana a počet vrcholů na zásobníku. Nic se nesděluje jen barvou. Tabule uvádí tah, liché vrcholy i
počet prohlédnutých hran textem a začátek lze zvolit výběrem vrcholu. Jezdcem kroků lze pohybovat
šipkami.

## objective.splice-cycles

Sestavit vkládáním cyklů průchod, který použije každou hranu právě jednou, se zásobníkem prošlých
vrcholů.

## objective.even-degrees

Ověřit podmínku na vstup, tedy souvislý graf se samými sudými stupni; právě tehdy existuje uzavřený
eulerovský tah. Kvůli vloženým středům hran může údaj Graph ukazovat víc vrcholů, než kolik se zadalo.

## objective.stuck-at-the-start

Sledovat, že průchod uvázne jen tam, kde začal současný cyklus, při couvání vydává vrcholy a u každého
vrcholu, kterému zbyly nepoužité hrany, projde a vloží nový cyklus.

## misconception.stuck-is-failure

Průchod, který uvázl, neselhal; jsou-li všechny stupně sudé, uvázne jen tam, kde začal současný
cyklus, a nepoužité hrany se při couvání vloží jako další cykly.

## exercise.forget-the-used-mark

Přestaňte označovat hrany za použité, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí.

## exercise.emit-in-list-order

Vydané hrany místo obrácení seřaďte. Každá je tam pořád jednou; které vlastnosti tah odmítnou?

## exercise.check-lies

Znovu zapomenuté označení, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.tour-graph-with-a-start

vertices je celé číslo od 1 do 200, start jeden z vrcholů 0 až vertices − 1 a edges obsahuje nejvýše
2 000 neorientovaných hran [odkud, kam] mezi nimi; třetí číslo v hraně se nepoužije.

## property.each-edge-of-the-piece-once

každá hrana dosažitelná ze začátku se projde jednou a žádná jiná

## property.trail-exactly-when-possible

výsledek je jedním nepřerušeným tahem právě tehdy, když to stupně ze začátku dovolují, a je uzavřený,
když žádný stupeň není lichý

## property.tour-ends-described

closed říká, zda tah končí tam, kde začal, a covers, zda obsahuje každou hranu grafu

## property.degrees-and-scans-counted

odd je počet vrcholů lichého stupně a scans dvě prohlédnutí každé hrany komponenty, u smyčky jedno

## property.tour-trace-replays

stopa prochází nepoužité hrany z vrcholu zásobníku, couvá, až když žádná nezbývá, a vydává tah od konce

## formal.scope

Lean dokazuje, že součet stupňů grafu je dvojnásobek počtu hran a že počet lichých vrcholů je sudý, a
počet lichých vrcholů každého referenčního případu formuluje jako větu; žádná věta neříká, že se
průchod uzavře nebo že projde celou komponentu začátku, a nic nedokazuje, že algorithm.rhai počítá
právě tento model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.start

vrchol, ze kterého tah začíná

## param.edges

neorientované hrany [odkud, kam]
