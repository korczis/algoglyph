---
# Derived by `node scripts/i18n.mjs --write` from algorithms/euler-tour (i18n/*.md, algorithm.rhai, contract.json), algorithms/euler-tour/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: euler-tour
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Eulerovský tah

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/euler-tour?file=algorithms%2Feuler-tour%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Projde každou hranu neorientovaného grafu právě jednou, a to Hierholzerovým algoritmem se zásobníkem:
ze `start` jde po nepoužitých hranách, dokud může. Jsou-li všechny stupně sudé, uvázne jen tam, kde
začal současný cyklus. Potom couvá a vydává vrcholy a při každém couvnutí vloží do tahu další cyklus.

## Proč na tom záleží

Dá se jedinou procházkou přejít každý most v Královci právě jednou? Leonhard Euler odpověděl v roce
1736 počítáním: průchod místem spotřebuje dva jeho mosty, takže lichý počet mostů smějí mít nejvýše
dvě místa. Carl Hierholzer později ukázal, jak takovou procházku najít, pokud existuje. Stejnou otázku
dnes řeší trasy zametacích vozů, kreslicí stroje i skládání genomu.

## Jak to funguje

Hrany každého vrcholu se zkoušejí v pořadí, v jakém jsou zapsány, a každá hrana se jednou projde a
jednou vydá. `tour` uvádí vrcholy a `edges` čísla hran mezi nimi, od začátku. Jsou-li všechny stupně
sudé a všechny hrany leží v komponentě začátku, je tah uzavřený a obsahuje každou hranu. S lichými
stupni uzavřený tah neexistuje: průchod je jedním otevřeným tahem jen z jednoho z právě dvou lichých
vrcholů a `trail` říká, zda každá hrana spojuje oba vrcholy kolem sebe. `odd` je počet vrcholů lichého
stupně, `scans` počet prohlédnutých hran. `steps` průchod vypráví: každou projitou hranu s vrcholem,
do kterého vede, každý vydaný vrchol s hranou, která do něj přivedla (−1 u začátku), a kolik vrcholů
je potom na zásobníku.

### Krok za krokem

1. Vložte začátek na zásobník.
2. Podívejte se na vrchol nahoře. Má-li nepoužitou hranu, projděte ji, označte ji za použitou a vrchol na jejím druhém konci vložte na zásobník.
3. Nemá-li žádnou, vezměte ho ze zásobníku a vydejte ho i s hranou, která do něj přivedla.
4. Opakujte, dokud zásobník není prázdný, a vydané vrcholy čtěte od konce.

Cykly spojuje právě couvání: vrchol, kterému zbyly hrany, zahájí nový cyklus a ten se vydá dřív než
cesta, která do vrcholu vedla.

## Předpoklady

- vertices je celé číslo od 1 do 200, start jeden z vrcholů 0 až vertices − 1 a edges obsahuje nejvýše 2 000 neorientovaných hran [odkud, kam] mezi nimi; třetí číslo v hraně se nepoužije.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 položek]` | nejvýše 2000 položek | neorientované hrany [odkud, kam] |
| `start` | celé číslo | `0` | od 0, do 199 | vrchol, ze kterého tah začíná |
| `vertices` | celé číslo | `7` | od 1, do 200 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `closed` | ano, nebo ne |
| `covers` | ano, nebo ne |
| `edges` | seznam celých čísel |
| `odd` | celé číslo |
| `scans` | celé číslo |
| `steps` | seznam záznamů (depth, edge, event, vertex) |
| `tour` | seznam celých čísel |
| `trail` | ano, nebo ne |

## Složitost

**O(V + E)**

Každý vrchol přečte svůj seznam hran jednou, ukazatelem, který se nikdy nevrací, a hrana je v
seznamech obou svých konců. Prohlédne se tedy dvakrát, smyčka jednou, a práce roste s počtem hran, ne
s počtem možných tahů. Na zásobníku je nejvýš o jeden vrchol víc, než kolik je hran.

## Cíle učení

- Sestavit vkládáním cyklů průchod, který použije každou hranu právě jednou, se zásobníkem prošlých vrcholů.
- Ověřit podmínku na vstup, tedy souvislý graf se samými sudými stupni; právě tehdy existuje uzavřený eulerovský tah. Kvůli vloženým středům hran může údaj Graph ukazovat víc vrcholů, než kolik se zadalo.
- Sledovat, že průchod uvázne jen tam, kde začal současný cyklus, při couvání vydává vrcholy a u každého vrcholu, kterému zbyly nepoužité hrany, projde a vloží nový cyklus.

## Časté omyly

- Průchod, který uvázl, neselhal; jsou-li všechny stupně sudé, uvázne jen tam, kde začal současný cyklus, a nepoužité hrany se při couvání vloží jako další cykly.

## Cvičení

- **forget-the-used-mark** · Přestaňte označovat hrany za použité, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **emit-in-list-order** · Vydané hrany místo obrácení seřaďte. Každá je tam pořád jednou; které vlastnosti tah odmítnou?
- **check-lies** · Znovu zapomenuté označení, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/euler-tour?lang=cs) a spusťte níže
uvedený požadavek, dva trojúhelníky se společným vrcholem 2. Najděte v `steps` první `emit`: průchod je
zpátky na začátku, ale hrany ještě zbývají; druhý trojúhelník se projde až potom. Pak odeberte
poslední hranu: dva stupně budou liché, ani jeden u začátku, a `trail` se změní na false.

```json input
{"vertices":5,"start":0,"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2]]}
```

## Co kontroluje nezávislé orákulum

- `each-edge-of-the-piece-once`: každá hrana dosažitelná ze začátku se projde jednou a žádná jiná
- `trail-exactly-when-possible`: výsledek je jedním nepřerušeným tahem právě tehdy, když to stupně ze začátku dovolují, a je uzavřený, když žádný stupeň není lichý
- `tour-ends-described`: closed říká, zda tah končí tam, kde začal, a covers, zda obsahuje každou hranu grafu
- `degrees-and-scans-counted`: odd je počet vrcholů lichého stupně a scans dvě prohlédnutí každé hrany komponenty, u smyčky jedno
- `tour-trace-replays`: stopa prochází nepoužité hrany z vrcholu zásobníku, couvá, až když žádná nezbývá, a vydává tah od konce

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že součet stupňů grafu je dvojnásobek počtu hran a že počet lichých vrcholů je sudý, a
počet lichých vrcholů každého referenčního případu formuluje jako větu; žádná věta neříká, že se
průchod uzavře nebo že projde celou komponentu začátku, a nic nedokazuje, že algorithm.rhai počítá
právě tento model.

## Poznámky pro výuku

Začněte počtem lichých vrcholů, ještě před algoritmem: studenti dokážou ručně rozhodnout, zda lze
obrázek nakreslit jedním tahem. První rozbité cvičení prochází hrany dvakrát, druhé vydá každou hranu
jednou, ale ve špatném pořadí, takže chybu prozradí jen napojení tahu. Správných tahů má graf mnoho,
proto orákulum žádný neporovnává; ověřuje to, co musí splnit každý z nich.

## Přístupnost

Stopa je tabulka s jedním řádkem pro každý krok: slovo `walk` (projít) nebo `emit` (vydat), vrchol,
hrana a počet vrcholů na zásobníku. Nic se nesděluje jen barvou. Tabule uvádí tah, liché vrcholy i
počet prohlédnutých hran textem a začátek lze zvolit výběrem vrcholu. Jezdcem kroků lze pohybovat
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2],[4,5],[5,6],[6,4]],"start":0,"vertices":7}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.euler-tour) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/euler-tour) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/euler-tour?file=algorithms%2Feuler-tour%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,2],[4,5],[5,6],[6,4]],"start":0,"vertices":7}' \| just capabilities invoke algoglyph.euler-tour -` |
| HTTP | `POST /capabilities/algoglyph.euler-tour/invoke` (`just capabilities http`) |
| MCP | `algoglyph_euler-tour` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:6ee461be3ebcfdead5b757ac048620c22f14fa4d1f4dab7015f88e3157bc86c3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/euler-tour/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:e6f994d53520737befa56d0d508ccda4e8a7b0919fa3284e55a45699ad3899ce` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
