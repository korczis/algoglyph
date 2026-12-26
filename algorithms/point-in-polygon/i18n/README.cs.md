---
# Derived by `node scripts/i18n.mjs --write` from algorithms/point-in-polygon (i18n/*.md, algorithm.rhai, contract.json), algorithms/point-in-polygon/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: point-in-polygon
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bod v mnohoúhelníku

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?file=algorithms%2Fpoint-in-polygon%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Určí, zda každý dotazovaný bod leží uvnitř mnohoúhelníku, podle parity průsečíků s vodorovným paprskem
vedeným z bodu doprava: lichý počet znamená uvnitř.

## Proč na tom záleží

Do kterého obvodu patří tato adresa, na které tlačítko se kliklo, je dron ještě nad polem? Vždy jde o
to, zda bod leží uvnitř obrysu. Oko odpoví hned, program má jen seznam rohů. Stačí jediný paprsek:
jděte z bodu ven a počítejte, kolikrát překročíte hranici.

## Jak to funguje

Mnohoúhelník je dán vrcholy `[x, y]` v pořadí, uzavřenými zpět k prvnímu, s celočíselnými
souřadnicemi. Hrana se počítá, když je jeden její konec ostře nad paprskem a druhý na něm nebo pod
ním, takže vrchol na paprsku se započítá jednou, ne dvakrát, a vodorovná hrana nikdy; zda průsečík leží
vpravo od bodu, určí jediný test orientace. `inside` je odpověď pro každý bod a `crossings` jeho počet
průsečíků; bod na hranici dostane takovou odpověď, jaká z pravidla vyjde. `edges_examined` je m na bod
při m hranách a `orientation_tests` jeden na každou hranu ve výšce bodu. `steps` má jeden řádek na bod:
kolik hran je v jeho výšce, kolik z nich leží vpravo a jaká je odpověď.

### Krok za krokem

1. Veďte z bodu paprsek doprava.
2. Projděte mnohoúhelník hranu po hraně, poslední vrchol spojený s prvním.
3. Hranu přeskočte, pokud není jeden její konec ostře nad paprskem a druhý na něm nebo pod ním.
4. U ostatních jeden test orientace řekne, zda hrana leží vpravo od bodu; pokud ano, započítejte ji.
5. Lichý počet znamená uvnitř, sudý venku.

Podle pravidla ze třetího kroku patří hraně dolní konec, ale horní ne, takže se roh ležící na paprsku
nikdy nezapočítá omylem.

## Předpoklady

- polygon obsahuje 3 až 400 vrcholů a points 1 až 1 000 bodů, každý [x, y] s celými čísly o velikosti nejvýše 100 000 000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `points` | [array] | `[[1,3], [4,4], [7,5], [4,1], … 7 položek]` | nejvýše 1000 položek | dotazované body [x, y], celá čísla o velikosti nejvýše 100 000 000 |
| `polygon` | [array] | `[[0,0], [8,0], [8,6], [6,6], … 8 položek]` | nejvýše 400 položek | vrcholy [x, y] v pořadí, celá čísla o velikosti nejvýše 100 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `count_inside` | celé číslo |
| `crossings` | seznam celých čísel |
| `edges_examined` | celé číslo |
| `inside` | seznam logických hodnot |
| `orientation_tests` | celé číslo |
| `steps` | seznam záznamů (crossings, outcome, spanning, x, y) |

## Složitost

**O(m) na dotaz pro mnohoúhelník o m hranách**

Každý bod se podívá na každou hranu, takže m hran a q bodů stojí m · q pohledů a žádnou přípravu. Test
orientace potřebují jen hrany ve výšce bodu, a těch bývá málo. Pro mnoho bodů v jednom mnohoúhelníku se
vyplatí hrany předem seřadit podle výšky; tento algoritmus to nedělá.

## Cíle učení

- Rozhodnout podle parity průsečíků s vodorovným paprskem vedeným z bodu doprava; lichý počet znamená uvnitř.
- Počítat hranu jen tehdy, když je jeden její konec ostře nad paprskem a druhý na něm nebo pod ním, takže vrchol na paprsku se započítá jednou, ne dvakrát.
- Jediným testem orientace určit, zda průsečík leží vpravo od bodu.

## Časté omyly

- Paprsek vedený vrcholem protíná dvě hrany, takže se musí počítat dvakrát; podle pravidla se ale započítá jednou tam, kde hranice prochází, a dvakrát nebo vůbec tam, kde se paprsku jen dotkne.
- Uvnitř znamená obklopený; podle parity je však střed pěticípé hvězdy nakreslené jedním tahem venku, protože ho hranice oběhne dvakrát.
- Test rozhodne i o bodech na hranici; odpověď jim sice dá, ale záleží na hraně, jaká bude.

## Cvičení

- **count-both-ends** · Započítejte stoupající hranu i tehdy, když končí přesně na paprsku, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **count-both-sides** · Počítejte každou hranu ve výšce bodu, ať leží vlevo, nebo vpravo. Proč je teď každý bod venku?
- **check-lies** · Znovu hrana počítaná na obou koncích, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?lang=cs) a spusťte
níže uvedený požadavek, hvězdu nakreslenou jedním tahem. Její střed má dva průsečíky, takže je podle
parity venku, i když vypadá obklopený; bod v horním cípu má jeden a je uvnitř. Potom první bod posuňte
o jednotku dolů a počet odhadněte dřív, než výpočet spustíte.

```json input
{"polygon":[[0,10],[6,-8],[-10,3],[10,3],[-6,-8]],"points":[[0,0],[0,7]]}
```

## Co kontroluje nezávislé orákulum

- `crossings-by-the-half-open-rule`: každý počet odpovídá hranám, které paprsek protínají vpravo od bodu, přičemž hraně patří jen dolní konec, a lichý počet znamená uvnitř
- `inside-by-winding-number`: mimo hranici je bod uvnitř právě tehdy, když ho mnohoúhelník oběhne lichým počtem oběhů
- `counts-are-tallies`: počet bodů uvnitř, prohlédnutých hran a testů orientace souhlasí se součty
- `ray-trace-replays`: každý bod má jeden řádek s počtem hran ve své výšce, počtem hran vpravo a odpovědí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro vlastní počítání průsečíků dokazuje, že na směru mnohoúhelníku nezáleží, že každou výšku
překračuje sudý počet hran a že bod vlevo od všech vrcholů je venku, a průsečíky každého referenčního
případu formuluje jako větu; že lichá parita znamená uvnitř ve smyslu Jordanovy věty, dokázáno není, a
nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nechte studenty vést paprsek rohem a dohadovat se, kolikrát hranici protne; rozhodne pravidlo o jednom
konci hrany. První rozbité cvičení počítá i horní konec a střed kosočtverce se ocitne venku. Druhé
zapomene, na které straně hrana leží, a všechny počty jsou sudé, což Lean dokazuje pro každý uzavřený
mnohoúhelník. Orákulum navíc bez paprsku počítá, kolikrát obrys bod oběhne.

## Přístupnost

Stopa je tabulka s jedním řádkem pro každý bod: souřadnice, hrany v jeho výšce, průsečíky a slovo
`inside` (uvnitř) nebo `outside` (venku). Nic se nesděluje jen barvou. Tabule uvádí počet pro současný
bod textem. Počet vrcholů, počet bodů i kroky jsou jezdce ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"points":[[1,3],[4,4],[7,5],[4,1],[9,2],[-1,2],[4,2]],"polygon":[[0,0],[8,0],[8,6],[6,6],[6,2],[2,2],[2,6],[0,6]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.point-in-polygon) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/point-in-polygon) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/point-in-polygon?file=algorithms%2Fpoint-in-polygon%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"points":[[1,3],[4,4],[7,5],[4,1],[9,2],[-1,2],[4,2]],"polygon":[[0,0],[8,0],[8,6],[6,6],[6,2],[2,2],[2,6],[0,6]]}' \| just capabilities invoke algoglyph.point-in-polygon -` |
| HTTP | `POST /capabilities/algoglyph.point-in-polygon/invoke` (`just capabilities http`) |
| MCP | `algoglyph_point-in-polygon` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:ee0f116e72a85f590194e7c28bf49cf00ab0c59085b2e56f5c28a1dbd8f929cd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/point-in-polygon/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:05516c6bba7f3aeb3b92c4a404a5f11c222eb1d08c58f9103fb18b7f918e98ef` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
