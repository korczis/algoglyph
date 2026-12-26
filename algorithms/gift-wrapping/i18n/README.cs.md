---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gift-wrapping (i18n/*.md, algorithm.rhai, contract.json), algorithms/gift-wrapping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gift-wrapping
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Balení dárku

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?file=algorithms%2Fgift-wrapping%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde konvexní obal množiny bodů jejím obejitím (Jarvisův pochod): z nejnižšího bodu vybere v každém
kroku jako další roh ten bod, který má všechny ostatní po levé ruce.

## Proč na tom záleží

Natáhněte gumičku kolem několika hřebíků a pusťte ji: tvar, který zaujme, je konvexní obal. Ohraničuje
množinu měření, napoví, zda se dvě tělesa mohou srazit, a dá plochu, kterou prošlo stádo nebo flotila.
Nejpřímější způsob, jak ho najít, je balit množinu jako dárek, hranu po hraně.

## Jak to funguje

Každý krok projde všechny body a drží si kandidáta. Nahradí ho každým bodem, který leží ostře vpravo
od něj, nebo na jeho přímce a dál: jeden test orientace na bod, žádné úhly a žádné dělení. Z kandidátů
na jedné přímce vyhrává nejvzdálenější, takže bod uprostřed hrany obalu se nikdy nevezme jako roh.
`hull` uvádí rohy proti směru hodinových ručiček od nejnižšího bodu (z nejnižších toho nejvíc vlevo),
`indices` jejich pořadí na vstupu. Každý krok testuje všechny body kromě svého rohu a prvního
kandidáta, takže `orientation_tests` je h(n − 2) pro h rohů. Body jsou navzájem různá celá čísla
`[x, y]`. `steps` má jeden řádek na hranu obalu: roh, jeho polohu a roh, ke kterému pochod pokračuje.

### Krok za krokem

1. Začněte v nejnižším bodě, z nejnižších v tom nejvíc vlevo. Ten je rohem určitě.
2. Vezměte kterýkoli jiný bod jako kandidáta na další roh.
3. Otestujte všechny zbylé body: leží-li některý vpravo od přímky ke kandidátovi, nebo na ní a dál, stane se kandidátem on.
4. Po posledním bodě má kandidát všechny ostatní po levé ruce. Přejděte k němu.
5. Opakujte, dokud nejste zpátky na začátku.

Nejvzdálenější bod na přímce vyhrává proto, že bližší by ležel uprostřed hrany.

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
| `orientation_tests` | celé číslo |
| `steps` | seznam záznamů (corner, next, x, y) |
| `vertices` | celé číslo |

## Složitost

**O(nh) testů orientace pro h vrcholů obalu; O(n²), když na obalu leží každý bod**

Každý roh stojí n − 2 orientačních testů, takže práce je tento počet krát počet rohů. Při deseti rozích
mezi tisícem bodů je to asi deset průchodů daty, méně, než kolik by stálo jejich seřazení. Je-li rohem
každý bod, jako na kružnici, je průchodů n a vyhrává Grahamovo prohledávání.

## Cíle učení

- Obejít množinu od nejnižšího bodu a v každém kroku držet kandidáta, který má všechny ostatní po levé ruce, s jedním testem orientace na bod a bez úhlů i dělení.
- Vysvětlit, proč z kandidátů na jedné přímce vyhrává nejvzdálenější, takže se body uprostřed hrany obalu nikdy nevezmou jako rohy.
- Dát práci do souvislosti s obalem: n − 2 orientačních testů na každý vrchol obalu, tedy rychle na rovnoměrné množině a kvadraticky na kružnici, kde je rohem každý bod.

## Časté omyly

- Pochod potřebuje úhly; který ze dvou kandidátů leží víc vpravo, však přesně určí jeden test orientace, bez úhlu a bez dělení.
- Bod na hranici je roh; bod uprostřed hrany ale na obalu leží, a rohem není, a nejvzdálenější kandidát na přímce ho vynechá.
- Metoda je pomalá, protože je kvadratická; práce je však n − 2 orientačních testů na roh, takže množina s několika rohy se zabalí rychleji, než by se dala seřadit.

## Cvičení

- **turn-the-other-way** · Držte kandidáta, který má všechny body po pravé ruce místo levé, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Jaký tvar vyjde?
- **nearest-on-the-line** · Z kandidátů na jedné přímce dejte přednost nejbližšímu. Který roh se přehlédne?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?lang=cs) a spusťte
níže uvedený požadavek. Obal má čtyři rohy a `orientation_tests` je 4 · 4 = 16. Posuňte bod `[2,2]`
kamkoli dovnitř: nic se nezmění. Potom ho posuňte ven, na `[6,2]`: přibude pátý roh a testů bude 20.

```json input
{"points":[[0,0],[2,0],[4,0],[4,4],[2,2],[0,4]]}
```

## Co kontroluje nezávislé orákulum

- `hull-by-monotone-chain`: rohy jsou stejné jako u monotónního řetězce, proti směru hodinových ručiček od nejnižšího bodu, každý se svým pořadím na vstupu
- `march-cost-counted`: každý roh stojí jeden test orientace na každý bod kromě sebe a svého prvního kandidáta
- `march-trace-replays`: řádky jsou hrany obalu v pořadí, každá od rohu k dalšímu a poslední zpět na začátek

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že celý konvexní obal leží vlevo od každé hrany, kterou kontrola přijme, a že roh nikdy
neleží uvnitř hrany, a obal každého referenčního případu formuluje jako větu o svém vlastním pochodu;
že pochod vrátí obal pro každý vstup, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě
tento model.

## Poznámky pro výuku

Zahrajte si to s lidmi místo bodů a s provazem. První rozbité cvičení se otáčí na druhou stranu a
najde přesto konvexní tvar, jen po směru hodinových ručiček, takže ukazuje, že k odpovědi patří i
pořadí rohů. Druhé bere na přímce nejbližší bod a jeden roh uřízne. Orákulum hledá obal jinou metodou,
takže chybu pochodu zopakovat nemůže.

## Přístupnost

Stopa je tabulka s jedním řádkem na hranu: roh, jeho souřadnice a další roh. Nic se nesděluje jen
barvou. Tabule současný roh a kandidáta pojmenuje textem a uvádí počet rohů i testů. Počet bodů i kroky
jsou jezdce ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gift-wrapping) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/gift-wrapping) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/gift-wrapping?file=algorithms%2Fgift-wrapping%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"points":[[3,1],[0,0],[4,0],[8,0],[10,4],[8,4],[8,8],[4,8],[0,8],[0,4],[4,4],[2,6],[6,2]]}' \| just capabilities invoke algoglyph.gift-wrapping -` |
| HTTP | `POST /capabilities/algoglyph.gift-wrapping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gift-wrapping` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:8ae61dafc0f85c27ba00b7d7c70dc340ab6ac26b06ac65dee1ffadfe269fb086` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/gift-wrapping/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a2baf41baee6c259ac7f56311a79bf629c75d5ebef1b6960be71a6773b6d613d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
