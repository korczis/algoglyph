---
schema: algoglyph.i18n/v1
id: halfband-decimation
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:b2922698aab5d030"
  summary: "sha256:1416189bba090ae0"
  explanation: "sha256:92ba5c217133dd46"
  complexity: "sha256:e781bc8ec3b112a6"
  exercise.distance-of-two: "sha256:1bdbf9f388129d45"
  exercise.check-lies: "sha256:293a2d47d205617d"
  precondition.a-signal-to-halve: "sha256:67398e873c9695bb"
  precondition.one-side-of-the-filter: "sha256:9f8dd6b7a9c4419b"
  property.one-output-a-pair: "sha256:8c5a30d9a19c5b5d"
  property.values-are-the-whole-filter: "sha256:5c6ac4ba5984e204"
  property.gains-add-up-to-one: "sha256:ab14e1736dafe353"
  property.half-the-products-and-half-again: "sha256:d835abb97f2b9d8b"
  formal.scope: "sha256:b9af92c589ddfa03"
  param.samples: "sha256:640aec9c6ae7bd69"
  param.side: "sha256:e6993061ff95954f"
  motivation: "sha256:6ea167a7373ce58a"
  steps: "sha256:19c969c49483aa23"
  complexity-interpretation: "sha256:91bc82cf48637e8d"
  experiment: "sha256:41bb42b1ca0d9dd4"
  teaching: "sha256:6236fedc22336279"
  accessibility: "sha256:37bda933c68c6598"
  objective.why-zeros: "sha256:b552228f87f2187d"
  objective.gain-of-the-fold: "sha256:e23af4edb2007368"
  objective.count-the-savings: "sha256:de04550a597bd1c2"
  misconception.stops-at-once: "sha256:c354715ae11da00f"
  misconception.ripples-apart: "sha256:14c9ed236bb9bbea"
  misconception.about-a-half: "sha256:abd4a6579e31a859"
---

## title

Půlpásmový decimační filtr

## summary

Vzorkovací frekvence snížená na polovinu filtrem, který má každý druhý koeficient nulový a prostřední rovný jedné polovině.

## explanation

`side` drží koeficienty jedné strany ve vzdálenostech 1, 3, 5 a tak dál od středu; ty v sudých vzdálenostech jsou nulové a druhá strana je zrcadlový obraz. Výstup tedy vezme polovinu prostředního vzorku a pro každý koeficient dva vzorky, které leží v jeho vzdálenosti před středem a za ním, sečtené dřív, než se násobí. S K koeficienty v `side` je filtr dlouhý 4K − 1 a stojí K + 1 násobení (`multiplications`) na výstup; `whole` je, kolik by stály všechny jeho koeficienty. Výstup vzniká po každém druhém vzorku a jeho střed leží 2K − 1 vzorků zpátky. Zesílení na frekvenci f staré vzorkovací frekvence a zesílení na 1/2 − f, která se na ni složí, dají dohromady jedničku: `passes` je zesílení konstanty, `stops` nejrychlejšího střídání, 1 − `passes`. `steps` drží pro každý výstup prostřední vzorek, co přidají dvojice, a hodnotu.

## complexity

K + 1 násobení a 2K sčítání na výstup pro filtr o 4K − 1 koeficientech

## exercise.distance-of-two

Sáhni v každé dvojici o místo vedle, jako by nuly ležely v lichých vzdálenostech, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Konstanta tu chybu skryje.

## exercise.check-lies

Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.a-signal-to-halve

samples drží 1 až 1024 čísel v mezích ±1e6.

## precondition.one-side-of-the-filter

side drží 1 až 64 čísel v mezích ±1e6.

## property.one-output-a-pair

na každé dva vzorky připadá jeden krok, v pořadí, se vzorkem uprostřed filtru

## property.values-are-the-whole-filter

každá hodnota je ta, kterou dá celý filtr i s nulami, a je polovinou prostředního vzorku s dvojicemi

## property.gains-add-up-to-one

passes je součet celého filtru, stops jeho střídavý součet a dohromady dají jedničku

## property.half-the-products-and-half-again

násobení je jedno za každý zadaný koeficient a jedno za prostřední, whole je délka filtru

## formal.scope

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že prostřední vzorek a dvojice dají celou konvoluci se všemi koeficienty včetně nulových, že výstupy pro signál a pro tentýž signál s každým druhým vzorkem obráceným dají dohromady dvojnásobek prostředního koeficientu krát prostřední vzorek, že konstanta vyjde vynásobená součtem filtru a že každý referenční případ má hodnoty uvedené o celé konvoluci. Nic nedokazuje, jak dobře filtr zadržuje, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v mezích ±1e6

## param.side

koeficienty ve vzdálenostech 1, 3, 5 ... od středu, 1 až 64 hodnot; jejich součet je asi čtvrtina

## motivation

Sejít ze dvou milionů vzorků na padesát tisíc jedním krokem znamená filtr o stovkách koeficientů na
nejvyšší frekvenci. Po krocích dvou je každý filtr krátký, každý běží na poloviční frekvenci než předchozí
a polovina jeho koeficientů je nulová. Proto přijímače, zvukové převodníky i obrazové pyramidy scházejí po
dvou.

## steps

1. Počkej na dva vzorky; prostřední (`centre`) je ten, který leží 2K − 1 míst před nejnovějším.
2. Vezmi z něj polovinu.
3. Pro každý koeficient ze `side` sečti dva vzorky v jeho vzdálenosti a pak jednou násob.
4. Polovina a dvojice (`pairs`) dají hodnotu; vzorky v sudých vzdálenostech se nikdy nečtou.
5. Přečti `passes` a `stops`: konstanta má dát jedničku a nejrychlejší střídání nic.

```math
y = \frac{x_c}{2} + \sum_{k=0}^{K-1} h_k \bigl( x_{c-d_k} + x_{c+d_k} \bigr), \qquad d_k = 2k + 1
```

Hodnota je polovina prostředního vzorku a k tomu každý z K koeficientů v `side` krát dva vzorky v jeho
liché vzdálenosti d.

## complexity-interpretation

Obecný filtr stejné délky by násobil skoro čtyřikrát častěji. V řetězu po dvou stojí první stupeň tolik co
všechny pozdější dohromady, protože každý běží poloviční dobu než ten před ním; první se proto dělají
krátké a strmý je až poslední.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/halfband-decimation) a spusť požadavek
níže: konstantu dva, přes kterou jde nejrychlejší střídání o velikosti jedna. Po prvních výstupech je každá
hodnota 2 a střídání je pryč. Pak nastav `side` na jediný koeficient 0.25: pořád 2. Změň ho na 0.2 a přečti
v `passes` a `stops`, kolik se ztratí a kolik projde.

```json input
{"samples":[3,1,3,1,3,1,3,1,3,1,3,1],"side":[0.28125,-0.03125]}
```

## teaching

Nech studenty na papíře obrátit každý druhý vzorek a přefiltrovat obě řady; výstupy dají dohromady
prostřední vzorek a stranu filtru jde škrtnout, protože se vyruší. Zbytek je důsledek. Rozbité cvičení
sahá do sudých vzdáleností; zeptej se, který signál by to neukázal. Řekni nahlas, že soubor v Leanu
dokazuje zákon dvou zesílení pro každou stranu, takže mu žádný návrh neuteče.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s prostředním vzorkem, součtem dvojic a hodnotou,
takže každý výstup jde ověřit jedním sečtením. `passes`, `stops` a `multiplications` jsou jednotlivé
hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází výstupy šipkami.

## objective.why-zeros

Vysvětlit, proč je polovina koeficientů nulová, když filtr řeže ve čtvrtině vzorkovací frekvence.

## objective.gain-of-the-fold

Předpovědět zesílení tónu, který se složí, ze zesílení toho žádaného.

## objective.count-the-savings

Spočítat násobení, která ušetří nuly a zrcadlový obraz.

## misconception.stops-at-once

Filtr nezadrží, co leží těsně nad novou poloviční frekvencí; tam ještě propouští skoro polovinu.

## misconception.ripples-apart

Zvlnění v pásmu nejde zvolit nezávisle na zvlnění v nepropustné části; jedno je zrcadlový obraz druhého.

## misconception.about-a-half

Prostřední koeficient je přesně polovina, ne asi polovina, ať je návrh jakýkoli.
