---
schema: algoglyph.i18n/v1
id: overlap-add-convolution
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:898863f5c3ea1fac"
  summary: "sha256:57ce409df0530c3a"
  explanation: "sha256:86604cb1189af63b"
  complexity: "sha256:e2b432f42d8fa207"
  exercise.tail-thrown-away: "sha256:8dc519c41ffdd89e"
  exercise.check-lies: "sha256:750b32ab5030e9dc"
  precondition.samples-to-convolve: "sha256:c8241712082e2afd"
  precondition.taps-with-room-in-the-transform: "sha256:b6a2c6136f053257"
  property.values-of-the-whole-convolution: "sha256:d77935eab97b9133"
  property.blocks-with-their-tails: "sha256:4ccce75ac67e6e9e"
  formal.scope: "sha256:aa1373732eb8186c"
  param.samples: "sha256:04679207068031f6"
  param.size: "sha256:b8f5ee458481efa1"
  param.taps: "sha256:cdecf638fe431f25"
  motivation: "sha256:c3751f76ebcb0122"
  steps: "sha256:68e62e2fb0f7c856"
  complexity-interpretation: "sha256:6dca4205861caf29"
  experiment: "sha256:f14048d423b8b646"
  teaching: "sha256:ce4a4884a3faeb81"
  accessibility: "sha256:f3b567e4efa23d80"
  objective.cut-anywhere: "sha256:c7e0ccc608c4d97c"
  objective.room-for-the-tail: "sha256:70016b99fe0c4aa8"
  objective.when-it-pays: "sha256:4922dd67f1ef34fd"
  misconception.no-seam: "sha256:5849ea56f3caf7d6"
  misconception.longer-is-cheaper: "sha256:bffea17ba1c129bf"
  misconception.as-long-as-the-block: "sha256:0329467d385dfd42"
---

## title

Rychlá konvoluce po blocích (overlap-add)

## summary

Dlouhý zvuk dlouhým filtrem, blok po bloku, se zlomkem součinů.

## explanation

Konvoluce znamená začít filtr znovu u každého vzorku a vše sečíst: s `t` koeficienty je to `t` součinů na vzorek. Ve frekvencích je to jeden součin na frekvenci. Signál se proto rozřeže na bloky po `size - taps + 1` vzorcích. Každý se doplní nulami na `size`, transformuje se pomocí FFT, vynásobí transformací filtru a transformuje zpět. Výsledek je delší než blok, a to o počet koeficientů bez jednoho, a tento ocas leží přes začátek dalšího bloku: tam se obojí sečte. `values` je celá konvoluce, o počet koeficientů bez jednoho delší než signál. `steps` drží pro každý blok, kde začíná, kolik vzorků bere, co na jeho prvním místě nechal ocas a co tam přidá blok.

## complexity

O(n log t) pro n vzorků a t koeficientů

## exercise.tail-thrown-away

Nech každý blok přepsat to, co po sobě nechal předchozí, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. To je lupnutí slyšitelné v každém švu.

## exercise.check-lies

Tvrď o každém bloku, že žádný ocas nenašel, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-convolve

samples je 1 až 2048 čísel v rozsahu ±1e6.

## precondition.taps-with-room-in-the-transform

taps je 1 až 512 čísel v rozsahu ±1e6 a size mocnina dvou od 2 do 1024, aspoň dvakrát tak velká.

## property.values-of-the-whole-convolution

každá hodnota je součet koeficientů krát vzorky před ní a na konci žádná nechybí

## property.blocks-with-their-tails

bloky jdou za sebou tak dlouhé, jak transformace dovolí, a každý najde ocas toho předchozího

## formal.scope

Lean dokazuje pro vlastní model nad celými čísly, že každá hodnota konvoluce je součet vzorků krát filtr ve vzdálenosti obou míst, že konvoluce složených kusů je součet jejich konvolucí posunutých na své místo, že proto pro každý filtr a každé rozřezání signálu dají sečtené bloky konvoluci celku, že řezání nic nevynechá a žádný blok nepřeroste transformaci a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že FFT počítá konvoluci bloku, kolik součinů se ušetří, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 2048 hodnot v rozsahu ±1e6

## param.taps

filtr, 1 až 512 hodnot v rozsahu ±1e6, nejvýš polovina `size`

## param.size

délka transformace, mocnina dvou od 2 do 1024, aspoň dvojnásobek počtu koeficientů

## motivation

Všechno, co zní ozvěnou, rozmazává nebo filtruje, je konvoluce: sál, čočka, ekvalizér. Na ty dlouhé podle
definice výkon nestačí. Rozřezané na bloky a poslané přes frekvence běží, zatímco člověk poslouchá.

## steps

1. Doplň filtr nulami na délku transformace a jednou ho transformuj.
2. Vezmi další blok vzorků, tolik, aby zbylo místo na ocas, a transformuj ho také.
3. Vynásob obojí frekvenci po frekvenci a transformuj zpět.
4. Přičti výsledek k tomu, co tam už je: začátek bloku padne na ocas předchozího.

```math
Y_k = X_k H_k
```

Na každé frekvenci k je transformace výsledku bloku součinem transformace bloku a transformace filtru.

## complexity-interpretation

Transformace délky N stojí asi N krát svůj logaritmus a o tu cenu se dělí blok délky N bez koeficientů. Je-li N
několikrát větší než počet koeficientů, platí vzorek za logaritmus jejich počtu, a už ne za počet samotný.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution) a spusť požadavek
níže. Transformace délky 8 bere bloky po 6. Sedmý vzorek začíná druhý blok, na místě 6. První blok tam nechal 10,
dvojnásobek pátého vzorku; druhý přidá 7 a hodnota je 17.

```json input
{"samples":[1,2,3,4,5,6,7],"taps":[1,0,2],"size":8}
```

## teaching

Dejte každé skupině ve třídě jeden blok, ať ho spočítá na papíře. Pak ať skupiny položí své proužky pod sebe,
posunuté na svá místa, a sečtou sloupce. Kdo počítal celek naráz, porovná.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na blok se začátkem, délkou, nalezeným ocasem a tím, co blok
přidá, takže nic nezávisí na barvě. Posuvník kroků prochází bloky šipkami.

## objective.cut-anywhere

Vysvětlit, proč se konvoluce smí rozřezat na bloky kdekoli.

## objective.room-for-the-tail

Říct, jak dlouhá musí být transformace pro blok a jeho ocas.

## objective.when-it-pays

Poznat, kdy je cesta přes frekvence levnější než definice.

## misconception.no-seam

Bloky nenechávají šev; sečtené ocasy dají stejné hodnoty jako celek, až na zaokrouhlení.

## misconception.longer-is-cheaper

Delší transformace není vždy levnější; za několikanásobkem počtu koeficientů cena zase roste.

## misconception.as-long-as-the-block

Transformace dlouhá jako blok je krátká; ocas by se vrátil dokola a padl na začátek téhož bloku.
