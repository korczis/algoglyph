---
# Derived by `node scripts/i18n.mjs --write` from algorithms/halfband-decimation (i18n/*.md, algorithm.rhai, contract.json), algorithms/halfband-decimation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: halfband-decimation
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Půlpásmový decimační filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/halfband-decimation?file=algorithms%2Fhalfband-decimation%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Vzorkovací frekvence snížená na polovinu filtrem, který má každý druhý koeficient nulový a prostřední rovný jedné polovině.

## Proč na tom záleží

Sejít ze dvou milionů vzorků na padesát tisíc jedním krokem znamená filtr o stovkách koeficientů na
nejvyšší frekvenci. Po krocích dvou je každý filtr krátký, každý běží na poloviční frekvenci než předchozí
a polovina jeho koeficientů je nulová. Proto přijímače, zvukové převodníky i obrazové pyramidy scházejí po
dvou.

## Jak to funguje

`side` drží koeficienty jedné strany ve vzdálenostech 1, 3, 5 a tak dál od středu; ty v sudých vzdálenostech jsou nulové a druhá strana je zrcadlový obraz. Výstup tedy vezme polovinu prostředního vzorku a pro každý koeficient dva vzorky, které leží v jeho vzdálenosti před středem a za ním, sečtené dřív, než se násobí. S K koeficienty v `side` je filtr dlouhý 4K − 1 a stojí K + 1 násobení (`multiplications`) na výstup; `whole` je, kolik by stály všechny jeho koeficienty. Výstup vzniká po každém druhém vzorku a jeho střed leží 2K − 1 vzorků zpátky. Zesílení na frekvenci f staré vzorkovací frekvence a zesílení na 1/2 − f, která se na ni složí, dají dohromady jedničku: `passes` je zesílení konstanty, `stops` nejrychlejšího střídání, 1 − `passes`. `steps` drží pro každý výstup prostřední vzorek, co přidají dvojice, a hodnotu.

### Krok za krokem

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

## Předpoklady

- samples drží 1 až 1024 čísel v mezích ±1e6.
- side drží 1 až 64 čísel v mezích ±1e6.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `samples` | seznam čísel | `[0, 1, 2, 3, … 12 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v mezích ±1e6 |
| `side` | seznam čísel | `[0.28125, -0.03125]` | nejvýše 64 položek | koeficienty ve vzdálenostech 1, 3, 5 ... od středu, 1 až 64 hodnot; jejich součet je asi čtvrtina |

## Výstup

| Pole | Typ |
|---|---|
| `multiplications` | celé číslo |
| `passes` | číslo |
| `steps` | seznam záznamů (centre, m, pairs, value) |
| `stops` | číslo |
| `whole` | celé číslo |

## Složitost

**K + 1 násobení a 2K sčítání na výstup pro filtr o 4K − 1 koeficientech**

Obecný filtr stejné délky by násobil skoro čtyřikrát častěji. V řetězu po dvou stojí první stupeň tolik co
všechny pozdější dohromady, protože každý běží poloviční dobu než ten před ním; první se proto dělají
krátké a strmý je až poslední.

## Cíle učení

- Vysvětlit, proč je polovina koeficientů nulová, když filtr řeže ve čtvrtině vzorkovací frekvence.
- Předpovědět zesílení tónu, který se složí, ze zesílení toho žádaného.
- Spočítat násobení, která ušetří nuly a zrcadlový obraz.

## Časté omyly

- Filtr nezadrží, co leží těsně nad novou poloviční frekvencí; tam ještě propouští skoro polovinu.
- Zvlnění v pásmu nejde zvolit nezávisle na zvlnění v nepropustné části; jedno je zrcadlový obraz druhého.
- Prostřední koeficient je přesně polovina, ne asi polovina, ať je návrh jakýkoli.

## Cvičení

- **distance-of-two** · Sáhni v každé dvojici o místo vedle, jako by nuly ležely v lichých vzdálenostech, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Konstanta tu chybu skryje.
- **check-lies** · Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/halfband-decimation) a spusť požadavek
níže: konstantu dva, přes kterou jde nejrychlejší střídání o velikosti jedna. Po prvních výstupech je každá
hodnota 2 a střídání je pryč. Pak nastav `side` na jediný koeficient 0.25: pořád 2. Změň ho na 0.2 a přečti
v `passes` a `stops`, kolik se ztratí a kolik projde.

```json input
{"samples":[3,1,3,1,3,1,3,1,3,1,3,1],"side":[0.28125,-0.03125]}
```

## Co kontroluje nezávislé orákulum

- `one-output-a-pair`: na každé dva vzorky připadá jeden krok, v pořadí, se vzorkem uprostřed filtru
- `values-are-the-whole-filter`: každá hodnota je ta, kterou dá celý filtr i s nulami, a je polovinou prostředního vzorku s dvojicemi
- `gains-add-up-to-one`: passes je součet celého filtru, stops jeho střídavý součet a dohromady dají jedničku
- `half-the-products-and-half-again`: násobení je jedno za každý zadaný koeficient a jedno za prostřední, whole je délka filtru

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že prostřední vzorek a dvojice dají celou konvoluci se všemi koeficienty včetně nulových, že výstupy pro signál a pro tentýž signál s každým druhým vzorkem obráceným dají dohromady dvojnásobek prostředního koeficientu krát prostřední vzorek, že konstanta vyjde vynásobená součtem filtru a že každý referenční případ má hodnoty uvedené o celé konvoluci. Nic nedokazuje, jak dobře filtr zadržuje, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nech studenty na papíře obrátit každý druhý vzorek a přefiltrovat obě řady; výstupy dají dohromady
prostřední vzorek a stranu filtru jde škrtnout, protože se vyruší. Zbytek je důsledek. Rozbité cvičení
sahá do sudých vzdáleností; zeptej se, který signál by to neukázal. Řekni nahlas, že soubor v Leanu
dokazuje zákon dvou zesílení pro každou stranu, takže mu žádný návrh neuteče.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s prostředním vzorkem, součtem dvojic a hodnotou,
takže každý výstup jde ověřit jedním sečtením. `passes`, `stops` a `multiplications` jsou jednotlivé
hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází výstupy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"samples":[0,1,2,3,4,5,6,7,8,7,6,5],"side":[0.28125,-0.03125]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.halfband-decimation) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/halfband-decimation) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/halfband-decimation?file=algorithms%2Fhalfband-decimation%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"samples":[0,1,2,3,4,5,6,7,8,7,6,5],"side":[0.28125,-0.03125]}' \| just capabilities invoke algoglyph.halfband-decimation -` |
| HTTP | `POST /capabilities/algoglyph.halfband-decimation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_halfband-decimation` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:d541fc763a15ff92d6387eaa015ee32d87942278ef602b08a5a730246bb709fd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/halfband-decimation/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:826dafed18e2b3ec3019ab034978a031e518e0b9987d9e77a03368ef49e5a47b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
