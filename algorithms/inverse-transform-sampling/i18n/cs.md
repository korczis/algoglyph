---
schema: algoglyph.i18n/v1
id: inverse-transform-sampling
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:cf31afb7952793b4"
  summary: "sha256:aa426909efd59517"
  explanation: "sha256:48d0ea128b63e226"
  complexity: "sha256:46c97f0a58a17d17"
  exercise.whole-forgotten: "sha256:6687bb18e19ac4f2"
  exercise.check-lies: "sha256:7ba8d31da7335d16"
  precondition.edges-and-bar-weights: "sha256:4165e6dd0f79699a"
  precondition.numbers-to-invert: "sha256:0b0add65493e575b"
  property.mass-is-the-number: "sha256:ceefbc0a2165c224"
  property.value-in-a-weighted-bar: "sha256:9aa3f04be2a3f2cf"
  property.sums-before-each-edge: "sha256:a297abefa0444de1"
  formal.scope: "sha256:837ca3c35f91e54f"
  param.edges: "sha256:a8f69b9e5c16f3a5"
  param.uniforms: "sha256:c853754693da3fa9"
  param.weights: "sha256:d57216103dd2d242"
  motivation: "sha256:c02673027cd320ca"
  steps: "sha256:4c8ca4a54c3cbe35"
  complexity-interpretation: "sha256:616628767f2fce7f"
  experiment: "sha256:d7bf43cc8b48db6a"
  teaching: "sha256:3f7ebf4a33689aa1"
  accessibility: "sha256:21f7823b85d48e16"
  objective.steep-catches-many: "sha256:a463e327ca5de636"
  objective.bars-by-hand: "sha256:7031b1bf00da700f"
  objective.exponential-turned-round: "sha256:101a09d11cfbb2ff"
  misconception.density-turned-round: "sha256:bdbdea33031fd453"
  misconception.makes-chance: "sha256:6deb02b2590a3f07"
  misconception.empty-bar: "sha256:9cfb654a84030435"
---

## title

Metoda inverzní transformace

## summary

Rovnoměrná čísla převedená na libovolné rozdělení otázkou, kde leží právě tolik jeho hmoty nalevo.

## explanation

Rozdělení je řada sloupců mezi `edges`, každý s vahou. Průběžné součty vah říkají, kolik hmoty leží před každou hranou; rostou od 0 k celku. Číslo od 0 do 1 se vezme jako díl celku. Půlením se najde sloupec, ve kterém ho průběžný součet přeroste, a místo ve sloupci je tam, kde se spotřebuje jeho zbytek. Kde je hmoty hodně, součty rostou strmě a padne tam hodně čísel; sloupec bez váhy se překročí. `sums` drží hmotu před každou hranou a `steps` pro každé z `uniforms` číslo, jeho sloupec, jak daleko `within` ve sloupci leží a vylosovanou hodnotu.

## complexity

O(n) na sečtení n sloupců, O(log n) na každou hodnotu

## exercise.whole-forgotten

Zapomeň číslo roztáhnout na celek vah, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Všechny hodnoty pak pocházejí z prvního sloupce.

## exercise.check-lies

Tvrď o každé hodnotě, že je z prvního sloupce, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.edges-and-bar-weights

edges je 2 až 1025 čísel v rozsahu ±1e6, každé aspoň o 0,001 nad předchozím, a weights o jedno méně, od 0 do 1e9 a ne všechna 0.

## precondition.numbers-to-invert

uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## property.mass-is-the-number

díl hmoty nalevo od každé hodnoty je číslo, ze kterého vznikla

## property.value-in-a-weighted-bar

každá hodnota leží v uvedeném sloupci, tak daleko, jak se tvrdí, a ten sloupec má váhu

## property.sums-before-each-edge

sums drží váhu nalevo od každé hrany

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že pro každou řadu sloupců a každé číslo pod celou plochou je hmota nalevo od vylosovaného místa právě to číslo, že tato hmota zleva doprava nikdy neklesá, že proto místo nejvýš v x pochází z čísla nejvýš rovného hmotě po x a místo za x z čísla aspoň takového, že sloupce mezi rostoucími hranami drží přesně zadané váhy a že každý referenční případ má uvedené hodnoty. Nic nedokazuje cokoli o zdroji čísel, o zaokrouhlování a hledání ani to, že skript v Rhai počítá tento model.

## param.edges

hrany sloupců zleva doprava, 2 až 1025 čísel v rozsahu ±1e6, každá aspoň o 0,001 nad předchozí

## param.weights

váha každého sloupce, o jednu méně než hran, od 0 do 1e9, ne všechny 0; součet nemusí být 1

## param.uniforms

jedno číslo od 0 těsně pod 1 pro každou hodnotu, nejvýš 4096

## motivation

Simulace potřebují čekací doby, energie, výšky a stroj dává jen rovnoměrná čísla. Kde je distribuční funkce
známá, nebo ji zastoupí naměřená data, je tohle nejprostší cesta od jednoho k druhému a jediná, která zachová
pořadí čísel.

## steps

1. Sečti váhy sloupců zleva doprava.
2. Roztáhni číslo od 0 do 1 na celek vah.
3. Půlením najdi sloupec, ve kterém ho průběžný součet přeroste.
4. Jdi do sloupce tak daleko, jaký díl jeho váhy je zbytek čísla.

```math
x = e_i + \frac{u W - S_i}{w_i}\,(e_{i+1} - e_i)
```

Číslo u se roztáhne na celkovou váhu W. Co z něj zbude po součtu S sloupců před sloupcem i, děleno váhou
toho sloupce, říká, jak daleko mezi oběma hranami e sloupce x leží.

## complexity-interpretation

Součty se udělají jednou. Pak hodnota stojí asi deset pohledů na tisíc sloupců a dvacet na milion, nebo jediný
vzorec tam, kde je inverze známá.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/inverse-transform-sampling) a spusť
požadavek níže, tři sloupce s vahami 1, 5 a 2. Číslo 0,5 jsou 4 z 8. První sloupec spotřebuje 1, zbývají tedy
3 z 5 ve druhém a hodnota je 1,6. Číslo 0,75 první dva sloupce právě spotřebují a dá hranu 2.

```json input
{"edges":[0,1,2,4],"weights":[1,5,2],"uniforms":[0.0625,0.25,0.5,0.75,0.875]}
```

## teaching

Ať se třída postaví podél zdi podle výšky a změří svá místa. Losujte čísla, ukazujte na místa a výšky si
pište. Pak nakreslete křivku dílů a najděte tytéž lidi tak, že ji přečtete ze strany.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na číslo s jeho sloupcem, dílem sloupce a hodnotou, takže nic
nezávisí na barvě. Posuvník kroků prochází čísla šipkami.

## objective.steep-catches-many

Vysvětlit, proč strmá část distribuční funkce zachytí hodně čísel.

## objective.bars-by-hand

Vylosovat ručně hodnoty z několika sloupců.

## objective.exponential-turned-round

Obrátit distribuční funkci exponenciálního rozdělení na papíře.

## misconception.density-turned-round

Obrací se distribuční funkce, ne hustota.

## misconception.makes-chance

Metoda náhodu nevyrábí; táž čísla dají vždy tytéž hodnoty.

## misconception.empty-bar

Sloupec bez váhy nevadí; funkce je tam plochá a hledání ho překročí.
