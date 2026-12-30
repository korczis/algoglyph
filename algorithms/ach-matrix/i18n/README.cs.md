---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ach-matrix (i18n/*.md, algorithm.rhai, contract.json), algorithms/ach-matrix/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ach-matrix
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Analýza konkurenčních hypotéz

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ach-matrix?file=algorithms%2Fach-matrix%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Seřadí soupeřící hypotézy podle váženého množství důkazů, které každé z nich odporují: každá buňka
hodnotí jeden důkaz vůči jedné hypotéze, hodnocení „neslučitelné“ se počítá proti ní a vede hypotéza,
proti které toho mluví nejméně.

## Proč na tom záleží

Chybí platba: krádež, omyl, nebo zdržení v bance? Kdo má jedno vysvětlení rád, najde pro ně důkazy, a
většina z nich sedí i na ostatní. Richards Heuer, který v CIA učil analytiky, otázku obrátil: zapište
všechna vysvětlení, ohodnoťte vůči každému všechny důkazy a ponechte si to, proti kterému mluví nejméně.

## Jak to funguje

`cells[e][h]` je −2 (II, velmi neslučitelné), −1 (I), 0 (N, neutrální), 1 (C) nebo 2 (CC, velmi
slučitelné) a `weights[e]` věrohodnost a závažnost důkazu. I přičte jeho váhu k `inconsistency` dané
hypotézy, II dvojnásobek a N, C ani CC nepřičtou nic, takže důkaz, který sedí, se nikdy nepočítá ve
prospěch. Váhy jdou po 0,5, díky čemuž je každé skóre přesné a shoda zůstává shodou.

Hypotézy se číslují od 0 v pořadí sloupců. `ranking` je uvádí od nejméně po nejvíc zpochybněnou, stejná
skóre v pořadí sloupců; `place` je 1 plus počet hypotéz, kterým odporuje ostře méně, takže shodné
hypotézy sdílejí místo, a `least_contradicted` uvádí všechny, které sdílejí první. `lead` je skóre druhé
hypotézy minus skóre vedoucí. `diagnosticity` je nejvyšší hodnocení důkazu minus nejnižší: důkaz s nulou
hodnotí všechny hypotézy stejně, nedokáže je rozlišit a započítá se do `rated_alike`. Řádek r pole
`running` obsahuje skóre po prvních r důkazech. `steps` má jeden řádek na důkaz: jeho rozlišovací
hodnotu a to, kdo po něm vede a o kolik, z rovných vedoucích ten první.

### Krok za krokem

1. Napište soupeřící hypotézy do záhlaví sloupců a důkazy do řádků.
2. Dejte každému důkazu váhu podle toho, jak je věrohodný a závažný.
3. Ohodnoťte každý důkaz vůči každé hypotéze, od velmi neslučitelného (II) po velmi slučitelný (CC).
4. U každé hypotézy sečtěte váhu každého I a dvojnásobek váhy každého II. Za ostatní nepřičítejte nic.
5. Seřaďte hypotézy od nejnižšího skóre. Stejná skóre sdílejí místo.
6. Hledejte důkazy, na kterých pořadí visí, a takové, které by vedoucí hypotézu vyvrátily.

```math
S_h = \sum_{e:\,\mathrm{I}} w_e + 2 \sum_{e:\,\mathrm{II}} w_e
```

Skóre S hypotézy h je součet vah w důkazů, které jsou vůči ní hodnoceny I, a dvojnásobek vah důkazů
hodnocených II.

## Předpoklady

- cells obsahuje 1 až 100 řádků stejné délky, 2 až 12, s celými čísly od −2 do 2 a weights jedno číslo na řádek, 0,5 až 100 po 0,5.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cells` | [array] | `[[0,1,0,-1], [1,1,2,-1], [-1,0,-1,-1], [-2,-1,1,0], … 12 položek]` | nejvýše 100 položek | jeden řádek na důkaz, jedno hodnocení na hypotézu (2 až 12): −2 II, −1 I, 0 N, 1 C, 2 CC |
| `weights` | seznam čísel | `[0.5, 1, 1.5, 0.5, … 12 položek]` | nejvýše 100 položek | jedna váha na důkaz, věrohodnost × závažnost: 0,5 až 100 po 0,5 |

## Výstup

| Pole | Typ |
|---|---|
| `diagnosticity` | seznam celých čísel |
| `hypotheses` | celé číslo |
| `inconsistency` | seznam čísel |
| `items` | celé číslo |
| `lead` | číslo |
| `least_contradicted` | seznam celých čísel |
| `place` | seznam celých čísel |
| `ranking` | seznam celých čísel |
| `rated_alike` | celé číslo |
| `running` | [array] |
| `steps` | seznam záznamů (diagnosticity, item, lead, leader) |

## Složitost

**O(důkazy × hypotézy) na ohodnocení a seřazení**

Každá buňka se přečte jednou, takže práce odpovídá velikosti matice a seřadit tucet hypotéz proti tomu
nestojí nic. Drahá je lidská část: matice deseti důkazů a čtyř hypotéz žádá čtyřicet poctivých úsudků.

## Cíle učení

- Řadit soupeřící hypotézy podle váženého množství důkazů, které každé odporují, ne podle těch, které na ni sedí.
- Poznat v důkazu, který hodnotí všechny hypotézy stejně, důkaz bez rozlišovací hodnoty.
- Číst nejméně zpochybněnou hypotézu jako kandidáta k dalšímu ověření a stejná skóre hlásit jako shodu.

## Časté omyly

- Vyhrává hypotéza, pro kterou mluví nejvíc důkazů; ty ale mohou sedět i na její soupeřky, takže se počítá jen to, co hypotéze odporuje.
- Každý důkaz pomůže; ten, který hodnotí všechny hypotézy stejně, však žádné místo nezmění, ať je sebevíc věrohodný.
- Vedoucí hypotéza je pravda; je to však jen ta, které se zatím odporuje nejméně, a jediný chybějící nebo zavádějící důkaz ji může vystřídat.

## Cvičení

- **count-what-fits** · Nechte důkazy, které na hypotézu sedí, její skóre snižovat, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která hypotéza teď vede a co jí odporuje?
- **ties-backwards** · Nechte hypotézu předběhnout jiné se stejným skóre. Žádné skóre se nezmění; co teď pořadí tvrdí o hypotézách, které nic nerozlišuje?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/ach-matrix?lang=cs) a spusťte níže
uvedený požadavek. Hypotéza 1 má tři důkazy silně pro sebe a jeden proti a skončí poslední. Teď změňte
poslední řádek na `[-2,-2,-2]`: každé skóre stoupne o 2 a vedoucí zůstane, ale hypotéza 1 už své místo
sdílí, protože tento důkaz přestal kohokoli rozlišovat.

```json input
{"weights":[1,1,1,1],"cells":[[0,2,0],[0,2,0],[0,2,-1],[0,-2,0]]}
```

## Co kontroluje nezávislé orákulum

- `scores-rebuilt-by-column`: skóre hypotézy je váha toho, co je proti ní hodnoceno I, a dvojnásobek váhy toho, co je hodnoceno II
- `ranked-by-least-against`: pořadí jde od nejméně zpochybněné, stejná skóre sdílejí místo a náskok je rozdíl k druhé hypotéze
- `evidence-spread-measured`: rozlišovací hodnota důkazu je rozpětí jeho hodnocení a důkazy s nulovou se počítají
- `running-trace-replays`: průběžná skóre odpovídají každému začátku řady důkazů a každý řádek uvádí, kdo podle nich vede a o kolik

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že pořadí důkazů ani důkaz, který hodnotí všechny hypotézy stejně, žádné místo nezmění a
že důkaz, který hypotéze odporuje nejvíc, jí nikdy nepomůže, a pro každý referenční případ formuluje
skóre a pořadí; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Dejte třídě krátký případ, nechte každou skupinu hájit jedno vysvětlení a potom vyplňte společně jednu
matici. Poučné jsou řádky, kde se všechna hodnocení shodují: působí jako důkaz a nerozhodnou nic. První
rozbité cvičení počítá i důkazy ve prospěch a pořadí obrátí; druhé jen převrátí shody, na čemž záleží,
jakmile někdo čte první ze dvou rovných hypotéz jako vítěze.

## Přístupnost

Stopa je tabulka s jedním řádkem na důkaz: jeho rozlišovací hodnota, kdo po něm vede a s jakým náskokem.
Každá buňka tabule je tlačítko s hodnocením zapsaným jako II, I, N, C nebo CC, takže barva není nikdy
jediným znakem, a na všechny se dostanete klávesnicí.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cells":[[0,1,0,-1],[1,1,2,-1],[-1,0,-1,-1],[-2,-1,1,0],[-1,-2,0,0],[1,-2,0,-1],[-1,1,2,-1],[-2,-1,0,1],[-1,1,2,1],[1,-1,2,-1],[1,1,1,1],[1,1,1,0]],"weights":[0.5,1,1.5,0.5,1,1.5,1,1.5,1.5,0.5,1.5,0.5]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ach-matrix) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ach-matrix) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ach-matrix?file=algorithms%2Fach-matrix%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cells":[[0,1,0,-1],[1,1,2,-1],[-1,0,-1,-1],[-2,-1,1,0],[-1,-2,0,0],[1,-2,0,-1],[-1,1,2,-1],[-2,-1,0,1],[-1,1,2,1],[1,-1,2,-1],[1,1,1,1],[1,1,1,0]],"weights":[0.5,1,1.5,0.5,1,1.5,1,1.5,1.5,0.5,1.5,0.5]}' \| just capabilities invoke algoglyph.ach-matrix -` |
| HTTP | `POST /capabilities/algoglyph.ach-matrix/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ach-matrix` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:42577f548a0704bcf9658e975653b946777be2286dbfc62a541dd18a8e4eb18f` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ach-matrix/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a9d8f728f1057f74a4fa04d9b0ec3d23d432c4cd8f342f888b7f9a3413120ae6` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
