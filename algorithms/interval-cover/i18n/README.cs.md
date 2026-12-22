---
# Derived by `node scripts/i18n.mjs --write` from algorithms/interval-cover (i18n/*.md, algorithm.rhai, contract.json), algorithms/interval-cover/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: interval-cover
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Pokrývá sjednocení intervalů okno

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/interval-cover?file=algorithms%2Finterval-cover%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Uzavřené intervaly [a, b] s celočíselnými konci přicházejí jeden po druhém, v libovolném pořadí; po každém odpověď říká, zda jejich sjednocení pokrývá okno [lo, hi]. Pokrytý prefix [lo, reach] roste od lo: interval, který v něm začíná, ho prodlouží na svůj konec, a ten, který začíná za ním, čeká v seznamu seřazeném podle začátku. Kdykoli prefix vyroste, pohltí každý čekající interval, na který teď dosáhne, takže každý interval je pohlcen jednou, a okno je pokryté, když dosah dojde k hi.

## Proč na tom záleží

Systém, který jedná na základě ticha, smí počítat jen ticho, které hlídal: když zprávy o hlídání
přicházejí pozdě, v libovolném pořadí a překrývají se, musí po každé z nich říct, zda bylo vidět
celé okno. Znovu všechno seřadit při každém příchodu by odpovědělo, ale stálo by to řazení na
každou zprávu; držet jen konec toho, o čem už víme, že je pokryté, a odkládat zprávy, které začínají
za ním, odpoví na každý příchod několika kroky. Přesně na to se ptá vyhodnocovač projektu Grand
Finale u zpráv o zdraví kanálu, než smí ticho počítat.

## Jak to funguje

Jeden řádek `steps` na interval: co udělal (behind, extends nebo waits), dosah před a po, čekající intervaly, které prefix pohltil, a odpověď.

### Krok za krokem

1. Začni s dosahem v `lo`: o žádné části okna se ještě neví, že je pokrytá.
2. Přijde interval `[a, b]`. Je-li `b ≤ reach`, leží za prefixem a nic nemění.
3. Je-li `a ≤ reach < b`, prodlouží prefix: dosah se posune na `b`.
4. Jinak začíná za dosahem a čeká v seznamu seřazeném podle začátku; pro jeden začátek se drží jen delší konec.
5. Kdykoli se dosah posune, pohlť každý čekající interval, jehož začátek je na dosahu nebo před ním, od nejmenšího začátku, a posuň dosah na jeho konec, je-li dál.
6. Okno je pokryté, když dosah dojde k `hi`. Dosah se nikdy nevrací, takže odpověď se jednou změní na pravdivou a už jí zůstane.

## Předpoklady

- lo a hi jsou celá čísla v mezích ±10^12 a lo < hi: okno [lo, hi] není prázdné.
- intervals je seznam nejvýše 2000 dvojic [a, b] celých čísel v mezích ±10^12 s a ≤ b.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `hi` | celé číslo | `10` | od -1000000000000, do 1000000000000 | konec okna |
| `intervals` | [array] | `[[6, 9], [0, 3], [2, 6], [8, 10]]` | nejvýše 2000 položek | uzavřené intervaly [a, b] v pořadí příchodu, a ≤ b, konce v mezích ±10^12 |
| `lo` | celé číslo | `0` | od -1000000000000, do 1000000000000 | začátek okna; okno je [lo, hi] s lo < hi |

## Výstup

| Pole | Typ |
|---|---|
| `answers` | seznam logických hodnot |
| `covered` | ano, nebo ne |
| `first_covered` | celé číslo |
| `reach` | celé číslo |
| `steps` | seznam záznamů (a, absorbed, action, b, covered, index, reach, reach_before, waiting) |

## Složitost

**O(n log n) porovnání pro n příchodů, každý interval umístěný binárním vyhledáváním a pohlcený jednou; seřazené pole přesune v nejhorším případě O(n²) položek, uspořádaná mapa (ta v jádru v Rustu) žádnou**

Každý interval se jednou umístí binárním vyhledáváním a jednou pohltí, takže porovnání zůstávají
O(n log n) pro n příchodů, ať je jejich pořadí jakékoli. Seznam, který skript drží, je pole a
vložení posune položky za sebou; to je v nejhorším případě O(n²) přesunů, kterým se vyhne vyvážená
uspořádaná mapa, třeba ta v jádru v Rustu. Řádky stopy jsou příchody, každý jeden.

## Cíle učení

- Drž pokrytý prefix [lo, reach] a každý příchod posuď jen proti němu: leží za ním, prodlužuje ho, nebo čeká za ním.
- Pohlť každý čekající interval, na který prefix dosáhne, v pořadí začátků, takže každý interval je pohlcen jednou, ať je pořadí příchodů jakékoli.
- Čti pokrytí okna uzavřenými intervaly jako pokrytí každého jeho bodu, takže dva intervaly, které se jen dotýkají, okno pokryjí.

## Časté omyly

- Interval, který začíná za dosahem, lze zapomenout; je potřeba ve chvíli, kdy k němu dosah dojde.
- Stačí pokrýt každé celé číslo okna; [0, 4] a [5, 10] obsahují každé celé číslo z [0, 10], a přesto nechávají mezeru mezi 4 a 5.
- Odpověď je třeba při každém příchodu přepočítat ze všech intervalů; prefix jen roste, takže se odpověď jednou změní na pravdivou a zůstane jí.

## Cvičení

- **strict-absorb** · Pohlcuj čekající interval jen tehdy, když začíná ostře před dosahem, pak spusť dva intervaly, které se dotýkají v 5, a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **touching-waits** · Nech interval, který začíná přesně na dosahu, čekat místo prodloužení. Každá odpověď zůstane správná; která vlastnost běh přesto odmítne a proč správná odpověď nedokazuje správnou stopu?
- **check-lies** · Znovu ostré pohlcování, s check() přepsaným tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/interval-cover), zvol **Step** a
spusť referenční požadavek níže: první interval čeká, další dva prodlouží prefix a třetí ho
pohltí, a poslední pokryje okno. Pak zkus tytéž čtyři intervaly v opačném pořadí a požadavek s
mezerou mezi 4 a 5.

```json input
{"lo":0,"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]]}
```

## Co kontroluje nezávislé orákulum

- `answers-by-segments`: odpověď po každém intervalu říká, zda jsou všechny elementární úseky okna překryté dosavadními intervaly
- `first-covered`: first_covered je index první pravdivé odpovědi, -1 když žádná není, a každá pozdější odpověď je pravdivá
- `reach-by-sorted-sweep`: reach je to, kam intervaly pokrývají od lo, nalezené seřazením všech podle začátku a jedním průchodem
- `absorbed-once`: každý čekající začátek je pohlcen nejvýše jednou, až poté, co čekal, a až když k němu dosah dojde
- `cover-steps-replay`: řádky se dají přehrát: každý interval leží za dosahem, prodlužuje ho nebo čeká proti dosahu před ním, a pak pohlcené čekající intervaly v pořadí začátků

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro svůj model online prefixu se seznamem čekajících, který prohledává místo řazení, dokazuje, že po libovolné posloupnosti intervalů je odpověď pravdivá právě tehdy, když každý poloceločíselný bod [lo, hi] leží v některém z nich, a že dosah nikdy neklesne, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai se seřazeným seznamem a binárním vyhledáváním počítá tento model.

## Poznámky pro výuku

Nech žáky před každým během odhadnout, které příchody budou čekat, a zdůvodnit, proč se odpověď
nemůže vrátit na nepravdivou. První pokažené cvičení pohlcuje čekající interval jen tehdy, když
začíná ostře před dosahem: dva intervaly, které se jen dotýkají, pak nepokryjí okno a počítání
úseků v orákulu to jmenuje. Druhé nechá dotýkající se interval čekat místo prodloužení: každá
odpověď zůstane správná a odmítne ho jen přehrání stopy, což ukazuje, že správná odpověď nedokazuje
správnou stopu. Lean dokazuje model prefixu správný proti každému poloceločíselnému bodu okna;
samotný skript kontrolují testy a orákulum.

## Přístupnost

Každý řádek stopy je text: interval, co udělal (behind, extends nebo waits), dosah před a po,
pohlcené intervaly a kolik jich ještě čeká. Nic není řečeno jen barvou: čekající interval je
nakreslený světleji a v textu kroku pod obrázkem je také pojmenovaný jako čekající, a pokrytý
prefix nese svůj dosah jako popisek. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]],"lo":0}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.interval-cover) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/interval-cover) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/interval-cover?file=algorithms%2Finterval-cover%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]],"lo":0}' \| just capabilities invoke algoglyph.interval-cover -` |
| HTTP | `POST /capabilities/algoglyph.interval-cover/invoke` (`just capabilities http`) |
| MCP | `algoglyph_interval-cover` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:5c03c75356c2ba5cd26812a8828b73ecbf939d1aa3d1edbe3ed646a89f95446b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/interval-cover/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:17a5d072f3c9852619af0d50e167d5c11d25ece0c6b56484da6514facb0fa9f0` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
