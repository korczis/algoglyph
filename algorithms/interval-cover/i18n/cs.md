---
schema: algoglyph.i18n/v1
id: interval-cover
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:8036ab1e089e6466"
  summary: "sha256:c732a1df99522c9a"
  explanation: "sha256:57705910115da961"
  complexity: "sha256:35e7dbc16fe6c6f3"
  exercise.strict-absorb: "sha256:a9e62d93940f4cdd"
  exercise.touching-waits: "sha256:6fb7d4b357469476"
  exercise.check-lies: "sha256:82a6ede744e57572"
  precondition.window-in-range: "sha256:3351d3584a04dafd"
  precondition.intervals-well-formed: "sha256:6c9abfdb58a34068"
  property.answers-by-segments: "sha256:bc74a7df752bb2f6"
  property.first-covered: "sha256:168b6dd27103c5de"
  property.reach-by-sorted-sweep: "sha256:2d4c1a8192c51916"
  property.absorbed-once: "sha256:7397500333b36dee"
  property.cover-steps-replay: "sha256:07889d2a94381a5c"
  formal.scope: "sha256:38510d8b50bab026"
  param.hi: "sha256:2e1671b549939c2d"
  param.intervals: "sha256:e698b0c862604642"
  param.lo: "sha256:7f51a0b4390355dd"
  motivation: "sha256:60b7dbb4d2936a7c"
  steps: "sha256:68954ff4679f63e0"
  complexity-interpretation: "sha256:4ca09a39c5049fa8"
  experiment: "sha256:8b40a26b11b931b2"
  teaching: "sha256:380e326b090e6b94"
  accessibility: "sha256:ce79dadb8a23e568"
  objective.keep-the-reach: "sha256:8e8db14a55dd2ed2"
  objective.absorb-once: "sha256:3e4ea9d088f9fbd6"
  objective.closed-ends: "sha256:006365b71966067b"
  misconception.forget-the-far: "sha256:55660be5a70fd6bc"
  misconception.integers-suffice: "sha256:1f36a576f5abd14d"
  misconception.recompute: "sha256:b875348aa477a6eb"
---

## title

Pokrývá sjednocení intervalů okno

## summary

Uzavřené intervaly [a, b] s celočíselnými konci přicházejí jeden po druhém, v libovolném pořadí; po každém odpověď říká, zda jejich sjednocení pokrývá okno [lo, hi]. Pokrytý prefix [lo, reach] roste od lo: interval, který v něm začíná, ho prodlouží na svůj konec, a ten, který začíná za ním, čeká v seznamu seřazeném podle začátku. Kdykoli prefix vyroste, pohltí každý čekající interval, na který teď dosáhne, takže každý interval je pohlcen jednou, a okno je pokryté, když dosah dojde k hi.

## explanation

Jeden řádek `steps` na interval: co udělal (behind, extends nebo waits), dosah před a po, čekající intervaly, které prefix pohltil, a odpověď.

## complexity

O(n log n) porovnání pro n příchodů, každý interval umístěný binárním vyhledáváním a pohlcený jednou; seřazené pole přesune v nejhorším případě O(n²) položek, uspořádaná mapa (ta v jádru v Rustu) žádnou

## exercise.strict-absorb

Pohlcuj čekající interval jen tehdy, když začíná ostře před dosahem, pak spusť dva intervaly, které se dotýkají v 5, a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.touching-waits

Nech interval, který začíná přesně na dosahu, čekat místo prodloužení. Každá odpověď zůstane správná; která vlastnost běh přesto odmítne a proč správná odpověď nedokazuje správnou stopu?

## exercise.check-lies

Znovu ostré pohlcování, s check() přepsaným tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.window-in-range

lo a hi jsou celá čísla v mezích ±10^12 a lo < hi: okno [lo, hi] není prázdné.

## precondition.intervals-well-formed

intervals je seznam nejvýše 2000 dvojic [a, b] celých čísel v mezích ±10^12 s a ≤ b.

## property.answers-by-segments

odpověď po každém intervalu říká, zda jsou všechny elementární úseky okna překryté dosavadními intervaly

## property.first-covered

first_covered je index první pravdivé odpovědi, -1 když žádná není, a každá pozdější odpověď je pravdivá

## property.reach-by-sorted-sweep

reach je to, kam intervaly pokrývají od lo, nalezené seřazením všech podle začátku a jedním průchodem

## property.absorbed-once

každý čekající začátek je pohlcen nejvýše jednou, až poté, co čekal, a až když k němu dosah dojde

## property.cover-steps-replay

řádky se dají přehrát: každý interval leží za dosahem, prodlužuje ho nebo čeká proti dosahu před ním, a pak pohlcené čekající intervaly v pořadí začátků

## formal.scope

Lean pro svůj model online prefixu se seznamem čekajících, který prohledává místo řazení, dokazuje, že po libovolné posloupnosti intervalů je odpověď pravdivá právě tehdy, když každý poloceločíselný bod [lo, hi] leží v některém z nich, a že dosah nikdy neklesne, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai se seřazeným seznamem a binárním vyhledáváním počítá tento model.

## param.lo

začátek okna; okno je [lo, hi] s lo < hi

## param.hi

konec okna

## param.intervals

uzavřené intervaly [a, b] v pořadí příchodu, a ≤ b, konce v mezích ±10^12

## motivation

Systém, který jedná na základě ticha, smí počítat jen ticho, které hlídal: když zprávy o hlídání
přicházejí pozdě, v libovolném pořadí a překrývají se, musí po každé z nich říct, zda bylo vidět
celé okno. Znovu všechno seřadit při každém příchodu by odpovědělo, ale stálo by to řazení na
každou zprávu; držet jen konec toho, o čem už víme, že je pokryté, a odkládat zprávy, které začínají
za ním, odpoví na každý příchod několika kroky. Přesně na to se ptá vyhodnocovač projektu Grand
Finale u zpráv o zdraví kanálu, než smí ticho počítat.

## steps

1. Začni s dosahem v `lo`: o žádné části okna se ještě neví, že je pokrytá.
2. Přijde interval `[a, b]`. Je-li `b ≤ reach`, leží za prefixem a nic nemění.
3. Je-li `a ≤ reach < b`, prodlouží prefix: dosah se posune na `b`.
4. Jinak začíná za dosahem a čeká v seznamu seřazeném podle začátku; pro jeden začátek se drží jen delší konec.
5. Kdykoli se dosah posune, pohlť každý čekající interval, jehož začátek je na dosahu nebo před ním, od nejmenšího začátku, a posuň dosah na jeho konec, je-li dál.
6. Okno je pokryté, když dosah dojde k `hi`. Dosah se nikdy nevrací, takže odpověď se jednou změní na pravdivou a už jí zůstane.

## complexity-interpretation

Každý interval se jednou umístí binárním vyhledáváním a jednou pohltí, takže porovnání zůstávají
O(n log n) pro n příchodů, ať je jejich pořadí jakékoli. Seznam, který skript drží, je pole a
vložení posune položky za sebou; to je v nejhorším případě O(n²) přesunů, kterým se vyhne vyvážená
uspořádaná mapa, třeba ta v jádru v Rustu. Řádky stopy jsou příchody, každý jeden.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/interval-cover), zvol **Step** a
spusť referenční požadavek níže: první interval čeká, další dva prodlouží prefix a třetí ho
pohltí, a poslední pokryje okno. Pak zkus tytéž čtyři intervaly v opačném pořadí a požadavek s
mezerou mezi 4 a 5.

```json input
{"lo":0,"hi":10,"intervals":[[6,9],[0,3],[2,6],[8,10]]}
```

## teaching

Nech žáky před každým během odhadnout, které příchody budou čekat, a zdůvodnit, proč se odpověď
nemůže vrátit na nepravdivou. První pokažené cvičení pohlcuje čekající interval jen tehdy, když
začíná ostře před dosahem: dva intervaly, které se jen dotýkají, pak nepokryjí okno a počítání
úseků v orákulu to jmenuje. Druhé nechá dotýkající se interval čekat místo prodloužení: každá
odpověď zůstane správná a odmítne ho jen přehrání stopy, což ukazuje, že správná odpověď nedokazuje
správnou stopu. Lean dokazuje model prefixu správný proti každému poloceločíselnému bodu okna;
samotný skript kontrolují testy a orákulum.

## accessibility

Každý řádek stopy je text: interval, co udělal (behind, extends nebo waits), dosah před a po,
pohlcené intervaly a kolik jich ještě čeká. Nic není řečeno jen barvou: čekající interval je
nakreslený světleji a v textu kroku pod obrázkem je také pojmenovaný jako čekající, a pokrytý
prefix nese svůj dosah jako popisek. Posuvník Step se ovládá šipkami.

## objective.keep-the-reach

Drž pokrytý prefix [lo, reach] a každý příchod posuď jen proti němu: leží za ním, prodlužuje ho, nebo čeká za ním.

## objective.absorb-once

Pohlť každý čekající interval, na který prefix dosáhne, v pořadí začátků, takže každý interval je pohlcen jednou, ať je pořadí příchodů jakékoli.

## objective.closed-ends

Čti pokrytí okna uzavřenými intervaly jako pokrytí každého jeho bodu, takže dva intervaly, které se jen dotýkají, okno pokryjí.

## misconception.forget-the-far

Interval, který začíná za dosahem, lze zapomenout; je potřeba ve chvíli, kdy k němu dosah dojde.

## misconception.integers-suffice

Stačí pokrýt každé celé číslo okna; [0, 4] a [5, 10] obsahují každé celé číslo z [0, 10], a přesto nechávají mezeru mezi 4 a 5.

## misconception.recompute

Odpověď je třeba při každém příchodu přepočítat ze všech intervalů; prefix jen roste, takže se odpověď jednou změní na pravdivou a zůstane jí.
