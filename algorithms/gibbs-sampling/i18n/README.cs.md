---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gibbs-sampling (i18n/*.md, algorithm.rhai, contract.json), algorithms/gibbs-sampling/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gibbs-sampling
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Gibbsovo vzorkování

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling?file=algorithms%2Fgibbs-sampling%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Losuj vždy jednu souřadnici z toho, co ostatní nechávají otevřené, a procházka navštíví celou tabulku podle vah.

## Proč na tom záleží

Model se stovkou neznámých dává jedno velké společné rozdělení a to, co chceme vědět, je po něm rozeseté. Zeptat se
na jednu neznámou, když ostatní stojí, je malá otázka s malou odpovědí. Dlouhá řada malých odpovědí nahradí tu
velkou.

## Jak to funguje

`table` drží váhu pro každý řádek a sloupec; součet vah nemusí být 1. Procházka začíná na buňce v `row` a `col`. První z `uniforms` vylosuje nový sloupec: dívá se jen na řádek, ve kterém stojí, a buňku z něj vezme s jejím podílem na tom řádku. Druhé vylosuje ze sloupce nový řádek, třetí zase sloupec a tak dál střídavě. Žádný los se neodmítá a součet celé tabulky není nikdy potřeba. `steps` drží pro každý los, kdo byl na řadě, buňku, ke které vedl, a podíl `share`, který ta buňka měla na své řadě; `visits` počítá pro každou buňku, kolikrát v ní los skončil.

### Krok za krokem

1. Vezmi řádek, ve kterém procházka stojí, a sečti jeho váhy.
2. Vylosuj z něj sloupec, každý podle jeho podílu na řádku.
3. Vezmi ten sloupec, sečti jeho váhy a stejně z něj vylosuj řádek.
4. Po každém losu započítej buňku a začni znovu.

```math
P(j \mid i) = \frac{w_{ij}}{\sum_k w_{ik}}
```

V řádku i se sloupec j losuje podle svého podílu: jeho váha w lomeno součet vah řádku. Ve sloupci se
stejně losuje řádek.

## Předpoklady

- table má 1 až 64 řádků po stejných 1 až 64 sloupcích, každá váha je 0 nebo od 1e-6 do 1e6.
- row a col určují buňku tabulky s vahou nad 0.
- uniforms je nejvýš 1024 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `col` | celé číslo | `0` | od 0, do 63 | sloupec, ve kterém začíná, počítáno od 0; buňka má váhu nad 0 |
| `row` | celé číslo | `0` | od 0, do 63 | řádek, ve kterém procházka začíná, počítáno od 0 |
| `table` | [array] | `[[4, 1, 0], [1, 2, 2], [0, 1, 5]]` | nejvýše 64 položek | řádky vah, 1 až 64 řádků po 1 až 64 číslech, každé 0 nebo od 1e-6 do 1e6 |
| `uniforms` | seznam čísel | `[0.875, 0.5, 0.75, 0.625, 0.25, 0.125]` | nejvýše 1024 položek | jedno číslo od 0 těsně pod 1 na každý los, první pro sloupec; nejvýš 1024 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (col, row, share, turn) |
| `visits` | [array] |

## Složitost

**O(k) na los z řady k buněk; kolik losů stačí, záleží na tabulce a předem se to neví**

Los se podívá jednou na každou buňku jedné řady. Tabulka s tisícem řádků a sloupců má milion buněk, ale los jich
potřebuje jen tisíc. Kolik losů trvá, než se zapomene začátek, je jiná věc: záleží na tom, jak těsně jsou souřadnice
svázané.

## Cíle učení

- Vylosovat jednu souřadnici z řady tabulky, zatímco druhá stojí.
- Vysvětlit, proč takový los nechá tabulku, jak je, když jsou chodci rozestavení podle vah.
- Říct z vazby mezi dvěma hodnotami, jak pomalu se procházka hýbe.

## Časté omyly

- Žádný los se neodmítá, ale losy proto nejsou nezávislé; při silné vazbě se každý podobá minulému.
- Součet celé tabulky není potřeba, jen součet řady, která je na řadě.
- Ne každou tabulku lze projít; buňka, ke které nevede řetěz společných řádků a sloupců, zůstane nedosažená.

## Cvičení

- **always-a-column** · Losuj jen sloupce, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Procházka pak nikdy neopustí svůj řádek.
- **check-lies** · Losuj všechny buňky řady stejně, ať váží cokoli, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling) a spusť požadavek níže, tabulku s
váhou podél úhlopříčky. První číslo, 0,875, padne do druhé buňky řádku 4, 1, 0 a má podíl 0,2. Další losy jdou po
úhlopříčce dolů, vždy jednou souřadnicí. Dej do pravého horního rohu 9 a sleduj, jak teď procházka umí skočit.

```json input
{"table":[[4,1,0],[1,2,2],[0,1,5]],"row":0,"col":0,"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

## Co kontroluje nezávislé orákulum

- `coordinates-in-turn`: losy mění střídavě sloupec a řádek a druhou souřadnici nechávají, jak byla
- `drawn-from-its-line`: každé číslo padne na vylosovanou buňku a share je to, co buňka má ze své řady
- `visits-count-the-draws`: visits počítá pro každou buňku losy, které v ní skončily

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, který losuje, střídá tahy a prochází tabulku stejně jako skript, a pro každou tabulku bez záporných vah: že tah vybere buňku právě pro čísla z jednoho úseku, který je tak dlouhý, jaký má buňka podíl na své řadě; že tah pro sloupce, tah pro řádky i libovolný počet střídavých tahů nechají váhy celé tabulky, jak byly, včetně řad bez váhy; že z buňky s váhou udělá procházka za každé číslo jeden krok a stojí jen na buňkách tabulky, které váhu mají; že visits počítá kroky; a že každý referenční případ projde uvedenými buňkami s uvedenými podíly. Nic nedokazuje, že procházka z jednoho pevného začátku k tabulce dojde nebo jak dlouho jí to potrvá, že jsou čísla rovnoměrná a nezávislá, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Rozložte na podlahu tabulku z bonbonů a postavte na jednu buňku žáka. Podle lístku se posune po řádku, pak po
sloupci. Třída zapisuje. Pak vyprázdněte všechny buňky kromě dvou v protějších rozích a zeptejte se, proč se žák
už nedostane pryč.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na los s tím, kdo byl na řadě, s buňkou a jejím podílem, a `visits` jako
tabulku čísel, takže nic nezávisí na barvě. Posuvník kroků prochází losy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"col":0,"row":0,"table":[[4,1,0],[1,2,2],[0,1,5]],"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gibbs-sampling) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/gibbs-sampling) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling?file=algorithms%2Fgibbs-sampling%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"col":0,"row":0,"table":[[4,1,0],[1,2,2],[0,1,5]],"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}' \| just capabilities invoke algoglyph.gibbs-sampling -` |
| HTTP | `POST /capabilities/algoglyph.gibbs-sampling/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gibbs-sampling` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:ced1c0648f315f73e5b9de4e429987f34fd3c2349756e46852f882ec9376d3d3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/gibbs-sampling/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3549b4f6254990d145b74eaa544b3f63a2d99a6a2ef0515552221b5024b59728` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
