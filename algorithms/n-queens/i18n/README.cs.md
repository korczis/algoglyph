---
# Derived by `node scripts/i18n.mjs --write` from algorithms/n-queens (i18n/*.md, algorithm.rhai, contract.json), algorithms/n-queens/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: n-queens
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Osm dam metodou zpětného hledání

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/n-queens?file=algorithms%2Fn-queens%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Rozmísti n dam na šachovnici n × n tak, aby žádná neohrožovala jinou, řádek po řádku: v každém řádku zkus každý sloupec, obsaď pole jen tehdy, když žádná dáma nad ním nesdílí jeho sloupec ani žádnou z jeho diagonál, a když řádku nezbude volné pole, vezmi zpět dámu nad ním a posuň ji dál.

## Proč na tom záleží

Úloha osmi dam je klasická první lekce zpětného hledání: stav řešení po jedné volbě a opusť
rozpracované řešení ve chvíli, kdy ho už nejde dokončit, místo abys vytvořil každé uspořádání a
otestoval ho. Osm dam lze na 64 polí položit 4 426 165 368 způsoby a s jednou dámou na řádek
16 777 216 způsoby; hledání níže vyzkouší 15 720 polí, aby našlo všech 92 řešení. Stejný vzor,
průchod do hloubky stromem rozpracovaných voleb ořezaným omezeními, pohání řešiče sudoku, SAT řešiče
i rozvrhování zkoušek.

## Jak to funguje

Hledání si drží tři sady příznaků, sloupce a obě diagonály, a nezastaví se u prvního řešení: projde strom až do konce a spočítá každé, pro osm dam 92. `tries` počítá vyzkoušená pole, každý sloupec řádku jednou při každé návštěvě řádku; `placed_on` počítá, kolikrát byla dáma položena na každé pole, a `placed_by_row`, kolik dam vzal každý řádek, což vrcholí v řádcích těsně za polovinou, protože nahoře je málo rozpracovaných šachovnic k rozšíření a dole jich málo přežije. Návrat je řádek opuštěný bez volného pole, zatímco nad ním stojí dáma. `board` je první nalezené řešení, 1 pro dámu, a `first` její sloupec v každém řádku.

### Krok za krokem

1. Začni v horním řádku s prázdnou šachovnicí.
2. V aktuálním řádku zkoušej sloupce zleva; pole je volné, když žádná dáma nad ním nesdílí jeho sloupec ani žádnou z jeho diagonál.
3. Polož dámu na první volné pole a sestup do dalšího řádku, který začíná znovu od svého prvního sloupce.
4. Když řádku nezbude volné pole, vezmi zpět dámu řádku nad ním a posuň ji na její další volný sloupec: návrat.
5. Dáma položená do posledního řádku dokončí řešení: započítej ho a hledej dál, dokud horní řádek nevyzkouší všechny své sloupce.

## Předpoklady

- n je celé číslo od 1 do 9, tedy deklarované velikosti šachovnice balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `n` | celé číslo | `8` | od 1, do 9 |  |

## Výstup

| Pole | Typ |
|---|---|
| `backtracks` | celé číslo |
| `board` | [array] |
| `first` | seznam celých čísel |
| `n` | celé číslo |
| `placed_by_row` | seznam celých čísel |
| `placed_on` | [array] |
| `placements` | celé číslo |
| `solutions` | celé číslo |
| `tries` | celé číslo |

## Složitost

**exponenciální v n; šachovnice 8 x 8 má 92 řešení**

Mez je exponenciální v n: strom rozpracovaných šachovnic roste rychleji než jakýkoli polynom a hledání
navštíví každý jeho uzel, který ořezání přežije. Každý vstup do řádku zkusí každý z jeho n sloupců
jednou, takže pokusů je n · (1 + položení − řešení), a každý vstup do řádku pod prvním skončí právě
jedním návratem, takže návratů je položení − řešení. Pro osm dam je to 2 056 položení, 15 720 pokusů a
1 964 návratů; pro devět 8 393 položení a 72 378 pokusů pro 352 řešení. Tři sady příznaků dělají
z testu každého pole konstantní práci.

## Cíle učení

- Klaď dámy po řádcích a vrať se ve chvíli, kdy je některá ohrožena.
- Spočítej každé řešení, nejen první: pro osm dam 92.

## Časté omyly

- Zpětné hledání se zastaví u prvního řešení; toto hledání projde strom až do konce a spočítá každé, takže šachovnice 8 x 8 stojí 15 720 pokusů, ať je první kterékoli řešení.

## Cvičení

- **predict-the-four-board** · Než to spustíš, najdi ručně řešení šachovnice 4 × 4, to první, na které narazí hledání po řádcích zleva doprava, a kolik dam vezme poslední řádek; pak to spusť a přečti počty.
- **forget-a-diagonal** · Pokaz test bezpečnosti tak, aby zapomněl jednu ze dvou diagonál, spusť to na osmi dámách a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **double-the-backtracks** · Počítej každý návrat dvakrát. Řešení i první šachovnice jsou stále správně, špatně je jen počet kroků hledání; spusť to a přečti, kterou identitu orákulum odmítne.
- **check-lies** · Tatáž zapomenutá diagonála, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/n-queens), zvol **Step** a spusť
referenční požadavek níže, pak čti řádek po řádku, kolik dam který řádek vzal: nejrušnější řádky jsou
těsně za polovinou a počet v posledním řádku je počet řešení. Potom zkus n = 2 a 3, které řešení nemají,
a n = 6, které má méně řešení než n = 5.

```json input
{"n":8}
```

## Co kontroluje nezávislé orákulum

- `queens-count-matches-known`: počet řešení je ten publikovaný (OEIS A000170) a ten, který napočítá referenční zpětné hledání
- `queens-first-is-first-solution`: první řešení klade n dam, z nichž se žádné dvě neohrožují, a je to první, na které narazí hledání po řádcích zleva doprava (žádné, když žádné není)
- `queens-board-shows-first`: šachovnice má n řádků po n polích, 1 přesně tam, kam první řešení klade dámu, a 0 jinde
- `queens-placements-replay`: dámy položené na každé pole a v každém řádku se rovnají referenčnímu hledání, řádky dávají v součtu počet položení a poslední řádek vzal právě jednu dámu na každé řešení
- `queens-tries-and-backtracks`: tries = n · (1 + položení − řešení) a backtracks = položení − řešení: každý vstup do řádku zkusí jeho n sloupců jednou a každý vstup pod prvním řádkem skončí jedním návratem

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že každé rozmístění, které vypíše jeho vlastní model hledání, má n dam na šachovnici a žádné dvě se neohrožují, a počet řešení a první řešení každého referenčního případu vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, že model obecně vypíše každé řešení, ani ostatní počty hledání.

## Poznámky pro výuku

Nech žáky vyřešit ručně šachovnici 4 × 4, než ji spustí, a počítat přitom vyzkoušená pole a dámy, které
vezmou zpět, a pak porovnat své počty s `tries` a `backtracks`. Pokažená cvičení staví proti sobě
hlasité a tiché selhání: zapomenutá diagonála připustí ohrožující se šachovnice a orákulum odmítne
počet, první řešení i položení, kdežto dvojí započítání každého návratu nechá řešení správná a
odmítnou ho jen identity hledání, ve vlastním checku balíčku i v nezávislém orákulu. Řekni nahlas, co soubor v Leanu
dokazuje: že každé rozmístění, které jeho vlastní model vypíše, je mírové, ne že model najde všechna, a
ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden pruh na řádek šachovnice, dlouhý podle počtu dam, které do něj hledání položilo,
nejrušnější řádek přes celou šířku. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí
číslo řádku a počet dam, které vzal, slovy a čísly. `placed_by_row` ve výsledku drží tytéž počty jako
data a `first` sloupec prvního řešení v každém řádku, takže čtečka obrazovky může hledání sledovat
řádek po řádku. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"n":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.n-queens) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/n-queens) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/n-queens?file=algorithms%2Fn-queens%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"n":8}' \| just capabilities invoke algoglyph.n-queens -` |
| HTTP | `POST /capabilities/algoglyph.n-queens/invoke` (`just capabilities http`) |
| MCP | `algoglyph_n-queens` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:cf42242f74bcb85e421e3b40ef0e1c7a8345ade9c40023a9ead725c6ec4f562a` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/n-queens/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:d8d052630c2c522c372551eac683c9c80026c63c461a269502a88076ff265432` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
