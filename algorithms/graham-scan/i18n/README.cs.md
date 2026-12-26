---
# Derived by `node scripts/i18n.mjs --write` from algorithms/graham-scan (i18n/*.md, algorithm.rhai, contract.json), algorithms/graham-scan/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: graham-scan
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Grahamovo prohledávání

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/graham-scan?file=algorithms%2Fgraham-scan%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde konvexní obal množiny bodů: seřadí je podle úhlu kolem nejnižšího bodu a potom je projde se
zásobníkem, ze kterého odebere každý bod, u něhož by cesta zahnula doprava nebo šla rovně.

## Proč na tom záleží

Hledat obal hranu po hraně je pomalé, když na něm leží mnoho bodů. Ronald Graham v roce 1972 navrhl
body nejdřív dobře seřadit: při pohledu z nejnižšího bodu podle úhlu přicházejí rohy jeden za druhým a
každé špatné zahnutí se hned pozná. Cenou je jedno řazení, ať má množina jakýkoli tvar.

## Jak to funguje

Kotvou je nejnižší bod, z nejnižších ten nejvíc vlevo. Každý jiný bod leží od ní pod úhlem z [0, π),
takže dva z nich přesně seřadí jediný test orientace, na společném paprsku bližší dřív. Průchod vkládá
body v tomto pořadí a odebírá vrchol zásobníku, dokud poslední tři body nezahýbají ostře doleva;
zásobník je proto v každém kroku konvexním řetězcem a zůstávají v něm jen rohy. `hull` uvádí rohy
proti směru hodinových ručiček od kotvy, `indices` jejich pořadí na vstupu. Každý bod se jednou vloží a
nejvýše jednou odebere: `pops` je n − h pro h rohů a `scan_tests`, tedy testy orientace při průchodu
bez řazení, nejvýše 2(n − 2). Body jsou navzájem různá celá čísla `[x, y]`. `steps` má jeden řádek na
bod v úhlovém pořadí: kolik bodů odebral a kolik jich je potom na zásobníku.

### Krok za krokem

1. Vezměte nejnižší bod, z nejnižších ten nejvíc vlevo, jako kotvu a vložte ho na zásobník.
2. Ostatní seřaďte podle úhlu kolem kotvy, na společném paprsku bližší dřív.
3. Vezměte další bod. Dokud poslední dva body zásobníku a tento bod nezahýbají ostře doleva, odebírejte vrchol zásobníku.
4. Bod vložte.
5. Po posledním bodě jsou na zásobníku rohy, proti směru hodinových ručiček od kotvy.

Odebraný bod leží uvnitř trojúhelníku bodů, které zůstávají, nebo mezi dvěma z nich, takže rohem být
nemůže.

## Předpoklady

- points obsahuje 3 až 1 000 různých bodů [x, y] s celými čísly o velikosti nejvýše 100 000 000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `points` | [array] | `[[3,1], [0,0], [4,0], [8,0], … 13 položek]` | nejvýše 1000 položek | navzájem různé body [x, y], celá čísla o velikosti nejvýše 100 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `hull` | [array] |
| `indices` | seznam celých čísel |
| `pops` | celé číslo |
| `scan_tests` | celé číslo |
| `steps` | seznam záznamů (depth, point, popped, x, y) |
| `vertices` | celé číslo |

## Složitost

**O(n log n), rozhoduje řazení podle úhlu**

Řazení stojí přibližně n log n porovnání a určuje cenu. Následný průchod je lineární, i když má smyčku
ve smyčce: každý bod se jednou vloží a nejvýše jednou odebere, takže odebrání je n − h pro h rohů a
testů nejvýše 2(n − 2). Na rozdíl od balení dárku na tvaru množiny téměř nezáleží.

## Cíle učení

- Seřadit body podle úhlu kolem nejnižšího bodu pomocí testů orientace: jeden vektorový součin přesně seřadí dva body s celočíselnými souřadnicemi, na společném paprsku bližší dřív.
- Držet zásobník a odebírat jeho vrchol, dokud poslední tři body zahýbají doprava nebo nezahýbají vůbec, takže zásobník je v každém kroku konvexním řetězcem.
- Vysvětlit, proč je průchod lineární: každý bod se jednou vloží a nejvýše jednou odebere, takže cenu určuje řazení podle úhlu.

## Časté omyly

- Řazení podle úhlu potřebuje úhly; dva body kolem nejnižšího však na celých číslech přesně seřadí jeden test orientace.
- Odebraný bod může být ještě potřeba; leží ale uvnitř trojúhelníku bodů, které zůstávají, takže z něj žádný další bod roh neudělá.
- Průchod je kvadratický, protože odebírá ve smyčce; bod se však jednou vloží a nejvýše jednou odebere, takže všech odebrání dohromady je méně než bodů.

## Cvičení

- **keep-straight-points** · Přestaňte odebírat, když poslední tři body leží na přímce, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **farthest-first** · Seřaďte body na jednom paprsku od nejvzdálenějšího k nejbližšímu. Který roh průchod zahodí?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/graham-scan?lang=cs) a spusťte níže
uvedený požadavek. Sledujte v `steps` hloubku `depth`: klesá tam, kde se body odebírají, a skončí na 4,
tedy na počtu rohů. Odeberou se dva body, jeden uprostřed strany a jeden uvnitř, takže `pops` je 6 − 4.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## Co kontroluje nezávislé orákulum

- `hull-by-monotone-chain`: rohy jsou stejné jako u monotónního řetězce, proti směru hodinových ručiček od nejnižšího bodu, každý se svým pořadím na vstupu
- `scan-cost-counted`: každý bod, který není rohem, se jednou odebere a testů orientace je tolik jako při přehraném průchodu
- `scan-trace-replays`: řádky berou body v úhlovém pořadí, každý s počtem odebraných bodů a hloubkou zásobníku

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že zásobník zahýbá v každém kroku ostře doleva při jakémkoli pořadí bodů a že obsahuje
jen body ze vstupu, a obal každého referenčního případu formuluje jako větu o svém vlastním řazení a
průchodu; že žádný bod nezůstane venku, obecně dokázáno není, a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## Poznámky pro výuku

Nechte studenty seřadit několik bodů kolem nejnižšího od oka a potom každé porovnání zdůvodnit testem
orientace. První rozbité cvičení ponechá body uprostřed strany jako rohy. Druhé změní jen rozhodování
při shodě na paprsku a ztratí skutečný roh, což se u náhodných bodů projeví málokdy. Lean dokazuje, že
zásobník zahýbá v každém kroku doleva při jakémkoli pořadí.

## Přístupnost

Stopa je tabulka s jedním řádkem na bod: jeho číslo a souřadnice, kolik bodů odebral a hloubka
zásobníku. Nic se nesděluje jen barvou. Tabule textem říká, který bod se vkládá a které se odebírají, a
uvádí počet rohů i testů. Počet bodů i kroky jsou jezdce ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.graham-scan) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/graham-scan) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/graham-scan?file=algorithms%2Fgraham-scan%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.graham-scan -` |
| HTTP | `POST /capabilities/algoglyph.graham-scan/invoke` (`just capabilities http`) |
| MCP | `algoglyph_graham-scan` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:1e2714f639acea25950ca64248aab1f547f6de0a64985ba4f750716e9ce625f4` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/graham-scan/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:0b428a1ce3c4f9705e267c86b8d352332081eca9d32b490e5240a695aa755194` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
