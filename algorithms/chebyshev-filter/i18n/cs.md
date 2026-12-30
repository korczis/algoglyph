---
schema: algoglyph.i18n/v1
id: chebyshev-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:7ae25695f56ec8c4"
  summary: "sha256:d85ae2adce6ef90f"
  explanation: "sha256:9cdcb83b8781355e"
  complexity: "sha256:d0a8909ff86450e0"
  exercise.on-the-circle: "sha256:904a328140bc7110"
  exercise.check-lies: "sha256:fa7161a4f7d7ecc0"
  precondition.samples-to-ripple: "sha256:7fff32545446db69"
  precondition.edge-below-half-the-rate: "sha256:df7a80ce716d0638"
  precondition.ripple-in-decibels: "sha256:653606bff05e8938"
  precondition.one-to-eight-rippled-poles: "sha256:c46fae3ea206b904"
  property.waves-within-the-ripple: "sha256:dbcb029822b618c9"
  property.poles-from-the-ellipse: "sha256:e89913496ef0e79d"
  property.signal-obeys-the-rippled-filter: "sha256:37f1da93d132b700"
  formal.scope: "sha256:6e77c05ed231ace6"
  param.cutoff: "sha256:7af2a900cb94c502"
  param.highpass: "sha256:859ed7653256f8ee"
  param.order: "sha256:9d6cbaab53c318cc"
  param.ripple: "sha256:7694216c4c630970"
  param.sample_rate: "sha256:ef63bdf555e43d96"
  param.samples: "sha256:640aec9c6ae7bd69"
  motivation: "sha256:3e152d7643d87cdd"
  steps: "sha256:6a7f7f52f3de5c3c"
  complexity-interpretation: "sha256:8b522611910f3392"
  experiment: "sha256:f9e3e39ebb4f4630"
  teaching: "sha256:d37dc0067b25f5c5"
  accessibility: "sha256:8c676efc79887ac2"
  objective.even-waves-grow-fastest: "sha256:73994e43c3fa4292"
  objective.ripple-and-ellipse: "sha256:149ef5ed244018cf"
  objective.level-or-steep: "sha256:8c7525d958409bf7"
  misconception.edge-is-half-power: "sha256:f6dc72af1f3283ed"
  misconception.ripple-is-an-error: "sha256:eabaed71e5f5c15f"
  misconception.even-starts-at-one: "sha256:1b5fbffb55aefd1d"
---

## title

Čebyševův filtr

## summary

Dolní nebo horní propust, která nechá své zesílení vlnit v mezích zadaného zvlnění (`ripple`), a za to padá strměji.

## explanation

Zesílení na frekvenci w, je-li okraj pásma 1, je 1/√(1 + e²·T(w)²), kde T je Čebyševův mnohočlen stupně `order` a e² = 10^(`ripple`/10) − 1. V pásmu se T houpe mezi −1 a 1 a zesílení mezi 1 a svým nejnižším bodem, o `ripple` decibelů níž; za pásmem žádný mnohočlen toho stupně neroste rychleji. Póly leží na elipse, v úhlech z kružnice Butterworthova filtru; `width` = sinh(asinh(1/e)/`order`) je polovina její šířky. Každá zrcadlená dvojice tvoří sekci druhého řádu a z lichého řádu zbude jedna prvního řádu; bilineární transformace z nich udělá rovnice mezi vzorky, s okrajem vzatým jako tan(π·`cutoff`/`sample_rate`). `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

## complexity

O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech

## exercise.on-the-circle

Dej dvojici pólů do vzdálenosti, jakou by měla na kružnici široké jako elipsa, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.check-lies

První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-ripple

samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.

## precondition.edge-below-half-the-rate

sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.

## precondition.ripple-in-decibels

ripple je číslo od 0,01 do 6.

## precondition.one-to-eight-rippled-poles

order je celé číslo od 1 do 8.

## property.waves-within-the-ripple

čtverec zesílení je na každé zkoušené frekvenci 1 / (1 + e² T(w)²), w měřeno od okraje pásma

## property.poles-from-the-ellipse

součin sekcí dá mnohočleny pólů na elipse, nejtlumenější sekce je první

## property.signal-obeys-the-rippled-filter

hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## formal.scope

Lean dokazuje pro vlastní model návrhu a smyčky skriptu nad libovolným uspořádaným tělesem, že pro každý řád n, u dolní i horní propusti, navržený řetězec vydělí druhou mocninu síly tónu číslem 1 + e²T(w)², a to i se snížením u sudého řádu, kde T je Čebyševův polynom daného řádu a w tangens polovičního úhlu tónu děleno okrajem pásma, u horní propusti obráceně; že tento zákon zůstává v pásmu mezi 1 / (1 + e²) a jedničkou; že T je střídavě jedna a minus jedna v n + 1 bodech, které klesají od jedné k minus jedné, a na okraji je jedna, takže všechny vlny dosáhnou stejné výšky; že každý pól každé sekce návrhu leží uvnitř jednotkové kružnice; že tón vynásobený číslem, které pro něj dávají oba polynomy sekce, splňuje její rovnici; že smyčka, která vede vzorek po vzorku všemi sekcemi v transponovaném tvaru, dává totéž co rovnice jednotlivých sekcí použité po řadě na celý signál; že rovnici splňuje jen výstup a že výstupy vážených součtů jsou vážené součty výstupů; a že filtry řádu jedna a tři v referenčních případech dávají přesně uvedené zlomky. Siny, odmocniny a mocniny se zlomkem v exponentu jsou čísla s uvedenými vlastnostmi: otočení o velikosti jedna, jehož mocniny se kloní doprava, dokud n-tá nestojí svisle, číslo větší než jedna, jehož n-tá mocnina je 1/e plus odmocnina z 1/e² + 1, a snížení, jehož druhá mocnina krát 1 + e² je jedna. Nic nedokazuje, že skutečné funkce tyto vlastnosti mají, že číslo okraje je tangens, že se výstup tónu, který začíná prvním vzorkem, blíží ustálenému, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v rozsahu ±1e6

## param.sample_rate

vzorků za sekundu, 1 až 1e7

## param.cutoff

okraj pásma, kde zesílení opouští zvlnění, od 0,001 do 0,499 vzorkovací frekvence

## param.order

počet pólů, 1 až 8

## param.ripple

o kolik smí zesílení v pásmu poklesnout, 0,01 až 6

## param.highpass

true nechá to, co leží nad okrajem, false to, co pod ním

## motivation

Dvě stanice leží vedle sebe a chceme jen jednu. Rovné zesílení je málo platné, když projde i soused; decibel
nahoru či dolů v pásmu nikdo neuslyší. Tenhle filtr si ten decibel vezme a koupí za něj nejstrmější pád,
jaký jeho póly umějí.

## steps

1. Převeď `ripple` na váhu e mnohočlenu a tu na poloviční šířku elipsy `width`.
2. Převeď okraj pásma na tangens `k` jeho úhlu.
3. Pro lichý `order` udělej sekci s pólem na ose; pro každou zrcadlenou dvojici sekci se dvěma.
4. Pro sudý řád ztlum první sekci o zvlnění.
5. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

```math
k = \tan \frac{\pi f_c}{f_s}
```

Tady k je tangens úhlu okraje pásma, tedy podílu `cutoff` a `sample_rate` z půl otáčky.

## complexity-interpretation

Stojí totéž co každý řetěz sekcí, pět násobení na sekci a vzorek. Zisk je v řádu: čtyři póly s decibelem
zvlnění udělají skoro to, co bez něj sedm.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter) a spusť požadavek
níže, konstantu dvěma póly. `value` vystoupá nad cíl a ustálí se u 0,891, decibel pod jedničkou, protože
sudý řád začíná na dně vlny. Změň `order` na 3 a ustálí se u 1.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":8000,"order":2,"ripple":1,"highpass":false}
```

## teaching

Nakreslete T čtvrtého stupně mezi -1 a 1 a spočítejte zhoupnutí; pak ho umocněte, zvažte a dejte pod
jedničku. Vlny zesílení jsou tu dřív než jakýkoli filtr. Soubor v Leanu dokazuje větou `equal_waves`, že jsou
všechny stejně vysoké. První rozbité cvičení vrátí póly na kružnici.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.even-waves-grow-fastest

Vysvětlit, proč mnohočlen, který se v pásmu vlní rovnoměrně, za ním roste nejrychleji.

## objective.ripple-and-ellipse

Dát do souvislosti povolené zvlnění a šířku elipsy, na které leží póly.

## objective.level-or-steep

Vybrat pro daný úkol mezi rovným pásmem a strmou hranou.

## misconception.edge-is-half-power

Okraj není místo, kde je výkon poloviční; je to místo, kde zesílení opouští zvlnění.

## misconception.ripple-is-an-error

Zvlnění není vada výpočtu; je to domluvená cena a každá vlna ji využije celou.

## misconception.even-starts-at-one

Sudý řád nezačíná zesílením jedna; začíná na dně vlny.
