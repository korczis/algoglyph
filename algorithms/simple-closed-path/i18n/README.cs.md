---
# Derived by `node scripts/i18n.mjs --write` from algorithms/simple-closed-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/simple-closed-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: simple-closed-path
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Jednoduchá uzavřená cesta

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?file=algorithms%2Fsimple-closed-path%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Spojí množinu bodů do mnohoúhelníku, který sám sebe nikdy nekříží: seřadí je podle úhlu kolem
nejnižšího bodu a v tomto pořadí je propojí.

## Proč na tom záleží

Zeměměřič obejde pole, zapíše polohu kůlů a chce všemi vést jeden plot. V pořadí, jak je zapsal, se
plot sám kříží. Když se postaví k nejnižšímu kůlu a pomalu se otáčí zprava doleva, potkává ostatní
v pořadí, ve kterém se nekříží nikdy. Ze stejného pořadí vychází Grahamovo prohledávání konvexního
obalu.

## Jak to funguje

Kotvou je nejnižší bod, z nejnižších ten nejvíc vlevo. Každý jiný bod leží od ní pod úhlem z [0, π),
takže dva z nich seřadí jediný test orientace, na společném paprsku bližší dřív. Na posledním paprsku
se body berou od nejvzdálenějšího, jinak by přes ně vedla uzavírací hrana zpátky ke kotvě. `path` je
mnohoúhelník od kotvy a `order` pořadí každého jeho vrcholu na vstupu. `steps` má jeden řádek na vrchol
s číslem jeho paprsku, počítaným od 1 podle úhlu; kotva má 0. Body jsou navzájem různá celá čísla
`[x, y]` a neleží všechny na jedné přímce.

### Krok za krokem

1. Vezměte nejnižší bod, z nejnižších ten nejvíc vlevo, jako kotvu.
2. Ostatní body seřaďte podle úhlu kolem ní, na společném paprsku bližší dřív.
3. Najděte poslední paprsek, tedy body s největším úhlem, a jejich pořadí obraťte: vzdálenější dřív.
4. Body v tomto pořadí spojte a cestu uzavřete zpátky ke kotvě.

Bez kroku 3 by uzavírací hrana vedla zpátky přes body, které právě navštívila.

## Předpoklady

- points obsahuje 3 až 400 různých bodů [x, y] s celými čísly o velikosti nejvýše 100 000 000, které neleží všechny na jedné přímce.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `points` | [array] | `[[6,3], [1,1], [3,4], [7,0], … 9 položek]` | nejvýše 400 položek | navzájem různé body [x, y], celá čísla o velikosti nejvýše 100 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `anchor` | celé číslo |
| `order` | seznam celých čísel |
| `path` | [array] |
| `steps` | seznam záznamů (ray, vertex, x, y) |
| `vertices` | celé číslo |

## Složitost

**O(n log n), řazení podle úhlu**

Řazení stojí přibližně n log n testů orientace a spojení bodů je jeden průchod. Ověřovat výsledek po
dvojicích je mnohem víc práce, n² dvojic hran, takže pořadí se nejen snadno najde, ale také se na něj dá
spolehnout: cesta podle úhlu kontrolu nepotřebuje.

## Cíle učení

- Seřadit body podle úhlu kolem nejnižšího bodu jedním testem orientace na dvojici a při shodě rozhodnout podle vzdálenosti.
- Vysvětlit, proč spojení v tomto pořadí dává mnohoúhelník hvězdicovitý vůči kotvě, který sám sebe křížit nemůže.
- Brát body na posledním paprsku od nejvzdálenějšího, aby přes ně nevedla uzavírací hrana zpátky ke kotvě.

## Časté omyly

- Body se dají spojit v pořadí, v jakém byly zadány; taková cesta se ale kříží, jakmile se potkají dvě její hrany, a brání tomu právě úhel kolem jednoho pevného bodu.
- Cesta je obal; navštíví však každý bod, takže se prohýbá dovnitř, kdežto obal si nechává jen rohy.
- Bližší dřív je správně na každém paprsku; na posledním by ale cesta zpátky ke kotvě vedla přes právě navštívené body.

## Cvičení

- **last-ray-nearest-first** · Nechte body posledního paprsku od nejbližšího, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která hrana vede přes vrchol?
- **sort-clockwise** · Obraťte porovnání úhlů. Cesta se nekříží ani teď; v čem je jiná?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?lang=cs) a
spusťte níže uvedený požadavek. V `steps` leží body `[0,2]` a `[0,1]` na posledním paprsku a
vzdálenější z nich je první. Potom přidejte `[1,1]`: leží na paprsku bodu `[2,2]` a navštíví se před
ním, protože tento paprsek není poslední.

```json input
{"points":[[0,0],[2,0],[2,2],[0,1],[0,2]]}
```

## Co kontroluje nezávislé orákulum

- `path-visits-every-point`: cesta začíná v nejnižším bodě a navštíví každý bod jednou, každý se svým pořadím na vstupu
- `path-never-crosses`: žádné dvě hrany uzavřené cesty nemají společný bod, jen sousední svůj společný vrchol
- `angular-trace-replays`: řádky berou body podle úhlu kolem kotvy, na paprsku bližší dřív a na posledním vzdálenější dřív

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeden test orientace řadí body nad kotvou podle úhlu a že certifikát drží dvě hrany od
sebe, a cestu každého referenčního případu formuluje jako větu o svém vlastním řazení; že je každá
taková cesta jednoduchá, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Dejte studentům sedm teček a chtějte plot bez křížení; většina ho najde, málokdo řekne, proč funguje.
První rozbité cvičení zapomene na poslední paprsek a chybuje jen tehdy, leží-li na něm dva body, takže
ho náhodné testy často přehlédnou. Druhé řadí po směru hodinových ručiček: mnohoúhelník se nekříží ani
tak a liší se jen stopa, což odděluje to, co je slíbeno, od způsobu, jak se toho dosáhne.

## Přístupnost

Stopa je tabulka s jedním řádkem na vrchol: jeho číslo, souřadnice a paprsek. Nic se nesděluje jen
barvou. Tabule kotvu i každý připojený vrchol pojmenuje textem. Počet bodů i kroky jsou jezdce
ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"points":[[6,3],[1,1],[3,4],[7,0],[3,0],[-1,2],[3,2],[5,0],[1,3]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.simple-closed-path) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/simple-closed-path) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/simple-closed-path?file=algorithms%2Fsimple-closed-path%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"points":[[6,3],[1,1],[3,4],[7,0],[3,0],[-1,2],[3,2],[5,0],[1,3]]}' \| just capabilities invoke algoglyph.simple-closed-path -` |
| HTTP | `POST /capabilities/algoglyph.simple-closed-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_simple-closed-path` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:d3bc8a50e5ef04d037157431e0da48308b198afe21a9fb28e63fef469809877e` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/simple-closed-path/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:1cd3030bc033f9abcc2bcbf20b7698de2b71700de4ccbf652aa0fb0f5e780492` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
