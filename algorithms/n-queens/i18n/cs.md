---
schema: algoglyph.i18n/v1
id: n-queens
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:bca0bef7f78ae793"
  summary: "sha256:1c8a36d3d1ab96ea"
  explanation: "sha256:76f2593347300b23"
  complexity: "sha256:09b71a3609549913"
  exercise.predict-the-four-board: "sha256:0d607bcb69841f80"
  exercise.forget-a-diagonal: "sha256:8185cdcbeea97440"
  exercise.double-the-backtracks: "sha256:96d55b5254931ced"
  exercise.check-lies: "sha256:3704a94a0d6cc21d"
  precondition.queens-n-from-1-to-9: "sha256:b2ca792c286c57c3"
  property.queens-count-matches-known: "sha256:f391c9d7c0cda680"
  property.queens-first-is-first-solution: "sha256:dee5d9eb2f89fede"
  property.queens-board-shows-first: "sha256:0dccb7f09c04bd83"
  property.queens-placements-replay: "sha256:657c28deaac8090b"
  property.queens-tries-and-backtracks: "sha256:4f961e5e8cea0f7d"
  formal.scope: "sha256:6a30c55b6a71e6e7"
  motivation: "sha256:0e7409c6442c3cbd"
  steps: "sha256:31f9fba78e8ff2be"
  complexity-interpretation: "sha256:30a0fa372d35375b"
  experiment: "sha256:13fa9332e0c5a288"
  teaching: "sha256:a20a663ba1f227a6"
  accessibility: "sha256:7efb9cf3ef16236f"
  objective.back-up-early: "sha256:f5dbf55402cee17c"
  objective.count-every-solution: "sha256:f78ecc4f9a829cf6"
  misconception.stops-at-the-first: "sha256:07a0ee0c02b39421"
---

## title

Osm dam metodou zpětného hledání

## summary

Rozmísti n dam na šachovnici n × n tak, aby žádná neohrožovala jinou, řádek po řádku: v každém řádku zkus každý sloupec, obsaď pole jen tehdy, když žádná dáma nad ním nesdílí jeho sloupec ani žádnou z jeho diagonál, a když řádku nezbude volné pole, vezmi zpět dámu nad ním a posuň ji dál.

## explanation

Hledání si drží tři sady příznaků, sloupce a obě diagonály, a nezastaví se u prvního řešení: projde strom až do konce a spočítá každé, pro osm dam 92. `tries` počítá vyzkoušená pole, každý sloupec řádku jednou při každé návštěvě řádku; `placed_on` počítá, kolikrát byla dáma položena na každé pole, a `placed_by_row`, kolik dam vzal každý řádek, což vrcholí v řádcích těsně za polovinou, protože nahoře je málo rozpracovaných šachovnic k rozšíření a dole jich málo přežije. Návrat je řádek opuštěný bez volného pole, zatímco nad ním stojí dáma. `board` je první nalezené řešení, 1 pro dámu, a `first` její sloupec v každém řádku.

## complexity

exponenciální v n; šachovnice 8 x 8 má 92 řešení

## exercise.predict-the-four-board

Než to spustíš, najdi ručně řešení šachovnice 4 × 4, to první, na které narazí hledání po řádcích zleva doprava, a kolik dam vezme poslední řádek; pak to spusť a přečti počty.

## exercise.forget-a-diagonal

Pokaz test bezpečnosti tak, aby zapomněl jednu ze dvou diagonál, spusť to na osmi dámách a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.double-the-backtracks

Počítej každý návrat dvakrát. Řešení i první šachovnice jsou stále správně, špatně je jen počet kroků hledání; spusť to a přečti, kterou identitu orákulum odmítne.

## exercise.check-lies

Tatáž zapomenutá diagonála, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.queens-n-from-1-to-9

n je celé číslo od 1 do 9, tedy deklarované velikosti šachovnice balíčku.

## property.queens-count-matches-known

počet řešení je ten publikovaný (OEIS A000170) a ten, který napočítá referenční zpětné hledání

## property.queens-first-is-first-solution

první řešení klade n dam, z nichž se žádné dvě neohrožují, a je to první, na které narazí hledání po řádcích zleva doprava (žádné, když žádné není)

## property.queens-board-shows-first

šachovnice má n řádků po n polích, 1 přesně tam, kam první řešení klade dámu, a 0 jinde

## property.queens-placements-replay

dámy položené na každé pole a v každém řádku se rovnají referenčnímu hledání, řádky dávají v součtu počet položení a poslední řádek vzal právě jednu dámu na každé řešení

## property.queens-tries-and-backtracks

tries = n · (1 + položení − řešení) a backtracks = položení − řešení: každý vstup do řádku zkusí jeho n sloupců jednou a každý vstup pod prvním řádkem skončí jedním návratem

## formal.scope

Lean dokazuje, že každé rozmístění, které vypíše jeho vlastní model hledání, má n dam na šachovnici a žádné dvě se neohrožují, a počet řešení a první řešení každého referenčního případu vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, že model obecně vypíše každé řešení, ani ostatní počty hledání.

## motivation

Úloha osmi dam je klasická první lekce zpětného hledání: stav řešení po jedné volbě a opusť
rozpracované řešení ve chvíli, kdy ho už nejde dokončit, místo abys vytvořil každé uspořádání a
otestoval ho. Osm dam lze na 64 polí položit 4 426 165 368 způsoby a s jednou dámou na řádek
16 777 216 způsoby; hledání níže vyzkouší 15 720 polí, aby našlo všech 92 řešení. Stejný vzor,
průchod do hloubky stromem rozpracovaných voleb ořezaným omezeními, pohání řešiče sudoku, SAT řešiče
i rozvrhování zkoušek.

## steps

1. Začni v horním řádku s prázdnou šachovnicí.
2. V aktuálním řádku zkoušej sloupce zleva; pole je volné, když žádná dáma nad ním nesdílí jeho sloupec ani žádnou z jeho diagonál.
3. Polož dámu na první volné pole a sestup do dalšího řádku, který začíná znovu od svého prvního sloupce.
4. Když řádku nezbude volné pole, vezmi zpět dámu řádku nad ním a posuň ji na její další volný sloupec: návrat.
5. Dáma položená do posledního řádku dokončí řešení: započítej ho a hledej dál, dokud horní řádek nevyzkouší všechny své sloupce.

## complexity-interpretation

Mez je exponenciální v n: strom rozpracovaných šachovnic roste rychleji než jakýkoli polynom a hledání
navštíví každý jeho uzel, který ořezání přežije. Každý vstup do řádku zkusí každý z jeho n sloupců
jednou, takže pokusů je n · (1 + položení − řešení), a každý vstup do řádku pod prvním skončí právě
jedním návratem, takže návratů je položení − řešení. Pro osm dam je to 2 056 položení, 15 720 pokusů a
1 964 návratů; pro devět 8 393 položení a 72 378 pokusů pro 352 řešení. Tři sady příznaků dělají
z testu každého pole konstantní práci.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/n-queens), zvol **Step** a spusť
referenční požadavek níže, pak čti řádek po řádku, kolik dam který řádek vzal: nejrušnější řádky jsou
těsně za polovinou a počet v posledním řádku je počet řešení. Potom zkus n = 2 a 3, které řešení nemají,
a n = 6, které má méně řešení než n = 5.

```json input
{"n":8}
```

## teaching

Nech žáky vyřešit ručně šachovnici 4 × 4, než ji spustí, a počítat přitom vyzkoušená pole a dámy, které
vezmou zpět, a pak porovnat své počty s `tries` a `backtracks`. Pokažená cvičení staví proti sobě
hlasité a tiché selhání: zapomenutá diagonála připustí ohrožující se šachovnice a orákulum odmítne
počet, první řešení i položení, kdežto dvojí započítání každého návratu nechá řešení správná a
odmítnou ho jen identity hledání, ve vlastním checku balíčku i v nezávislém orákulu. Řekni nahlas, co soubor v Leanu
dokazuje: že každé rozmístění, které jeho vlastní model vypíše, je mírové, ne že model najde všechna, a
ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden pruh na řádek šachovnice, dlouhý podle počtu dam, které do něj hledání položilo,
nejrušnější řádek přes celou šířku. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí
číslo řádku a počet dam, které vzal, slovy a čísly. `placed_by_row` ve výsledku drží tytéž počty jako
data a `first` sloupec prvního řešení v každém řádku, takže čtečka obrazovky může hledání sledovat
řádek po řádku. Posuvník Step se ovládá šipkami.

## objective.back-up-early

Klaď dámy po řádcích a vrať se ve chvíli, kdy je některá ohrožena.

## objective.count-every-solution

Spočítej každé řešení, nejen první: pro osm dam 92.

## misconception.stops-at-the-first

Zpětné hledání se zastaví u prvního řešení; toto hledání projde strom až do konce a spočítá každé, takže šachovnice 8 x 8 stojí 15 720 pokusů, ať je první kterékoli řešení.
