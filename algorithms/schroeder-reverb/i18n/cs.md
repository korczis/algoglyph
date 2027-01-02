---
schema: algoglyph.i18n/v1
id: schroeder-reverb
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:be2bbb2b4cd989af"
  summary: "sha256:76dac2bbd90d85ed"
  explanation: "sha256:db561d3b252f9abf"
  complexity: "sha256:4a9b39e33e2481bc"
  exercise.one-gain-for-all: "sha256:3c0c765a479cb481"
  exercise.check-lies: "sha256:36a6bf7eaafebb3f"
  precondition.dry-sound: "sha256:045d80b23cff588e"
  precondition.delays-of-the-hall: "sha256:50a9ab264fe6c169"
  precondition.decay-and-reverb-gain: "sha256:60c70ce8b9d1ce41"
  property.hall-of-added-echoes: "sha256:185f1d8c39dec5a0"
  property.combs-die-together: "sha256:a1d18151982b6872"
  property.allpasses-add-no-energy: "sha256:79d96135daf2e602"
  formal.scope: "sha256:6e3124493ebe554f"
  param.allpasses: "sha256:f96786df0f21017b"
  param.combs: "sha256:6f4a6d3f1a6800f5"
  param.decay: "sha256:09ec9582b95cdcfb"
  param.gain: "sha256:9b7418f50af60051"
  param.samples: "sha256:889190e800d47685"
  motivation: "sha256:d225f0d7dff1fe53"
  steps: "sha256:ec59add7961fe5cc"
  complexity-interpretation: "sha256:0680fe813b659990"
  experiment: "sha256:77f7db82ff006911"
  teaching: "sha256:e1c50e914ac4a338"
  accessibility: "sha256:4ba14b109e709139"
  objective.who-does-what: "sha256:e1a50e8c346c1b76"
  objective.gain-from-the-time: "sha256:3498f4f97a687ed9"
  objective.no-common-divisor: "sha256:b039c067414ce0e6"
  misconception.same-gain: "sha256:41f047ed51ba184f"
  misconception.allpass-rings: "sha256:5ffe0c0c8a6b67b7"
  misconception.time-is-size: "sha256:e976e1f31bb20280"
---

## title

Schroederův dozvuk

## summary

Sál ze zpožďovacích linek: hřebeny vedle sebe tvoří dozvuk, fázovací filtry za sebou ho zaplní.

## explanation

Každý hřeben přičte ke vzorku svou vlastní hodnotu z doby před `delay` vzorky, vynásobenou ziskem. Zisk je `decay` umocněné na zpoždění, takže všechny hřebeny ztrácejí v každém vzorku stejný díl a doznívají spolu, ať jsou jakkoli dlouhé. `ring` je průměr hřebenů. Ten projde fázovacími filtry jedním po druhém: každý udělá z každé ozvěny řadu ozvěn se stejnou energií. `value` je to, co nakonec vyjde, sál, který se se suchým zvukem smíchá podle chuti. `gains` drží zisk každého hřebene, `tail` počet vzorků, po kterém mají ozvěny tisícinu síly, o 60 dB méně.

## complexity

O(n · (c + a)) pro n vzorků, c hřebenů a a fázovacích filtrů

## exercise.one-gain-for-all

Dej všem hřebenům zisk prvního, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Delší hřeben teď zní dál, když kratší už zmlkl.

## exercise.check-lies

Tvrď, že sál nezní vůbec, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.dry-sound

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.delays-of-the-hall

combs je 1 až 8 a allpasses nejvýš 4 celá čísla od 1 do 2048.

## precondition.decay-and-reverb-gain

decay je od 0 do 0,99999 a gain od -0,99 do 0,99.

## property.hall-of-added-echoes

každá hodnota je součet toho, co vzorky před ní zanechaly v hřebenech a fázovacích filtrech

## property.combs-die-together

zisk každého hřebene je decay umocněné na jeho zpoždění a dozvuk končí na tisícině

## property.allpasses-add-no-energy

z fázovacích filtrů nevyjde víc energie, než do nich vešlo

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že hřeben, jehož zisk je decay umocněné na zpoždění, udělá z lupnutí ozvěny ležící na jediné křivce mocnin decay, že u hřebenů vedle sebe dají ozvěny jednoho okamžiku dohromady tuto mocninu krát počet hřebenů, jejichž zpoždění okamžik dělí, že jeden fázovací filtr vydá energii, která přišla, bez té, kterou drží jeho linka, že jejich řada nikdy nevydá víc energie, než dostala, a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že jsou ozvěny dost husté, jak dlouhý je dozvuk v sekundách, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

suchý zvuk, 1 až 4096 hodnot v rozsahu ±1e6

## param.combs

zpoždění hřebenů ve vzorcích, 1 až 8 celých čísel od 1 do 2048

## param.allpasses

zpoždění fázovacích filtrů, žádné až 4 celá čísla od 1 do 2048

## param.decay

co z ozvěny zbude po jednom vzorku, 0 až 0,99999

## param.gain

zisk fázovacích filtrů, -0,99 až 0,99

## motivation

Místnost bez ozvěn nikdo neslyší a počítat každou z nich nikdo nechce. Otázka je, jak málo dílů stačí, aby ucho
sálu uvěřilo. Schroederova odpověď je šest krátkých linek.

## steps

1. Dej vzorek každému hřebenu: ten přičte svou hodnotu z doby před jedním zpožděním krát svůj zisk.
2. Vezmi průměr hřebenů.
3. Pošli ho fázovacími filtry, jedním po druhém.

```math
c_n = x_n + g\,c_{n-D}, \qquad r_n = \frac{1}{K} \sum_{k=1}^{K} c_n^{(k)}
```

Hřeben přičte ke vzorku svou hodnotu z doby před D vzorky krát svůj zisk g. K fázovacím filtrům jde r,
průměr K hřebenů.

## complexity-interpretation

Na každý vzorek jeden součin za hřeben a dva za fázovací filtr. Délka dozvuku nestojí nic: tři sekundy dají
stejnou práci jako třetina sekundy. Paměť potřebují jen linky.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/schroeder-reverb) a spusť požadavek níže,
lupnutí o síle 16 ve dvou hřebenech o třech a čtyřech vzorcích. Ozvěny stojí na 3, 4, 6, 8, 9 a 12 a každá je
tak vysoká, jak její okamžik žádá. Na 12 znějí oba hřebeny naráz. Teď dej do `allpasses` jedničku a nastav
`gain` na 0,5: žádný okamžik už není prázdný.

```json input
{"samples":[16,0,0,0,0,0,0,0,0,0,0,0,0],"combs":[3,4],"allpasses":[],"decay":0.5,"gain":0}
```

## teaching

Dejte každé skupině jeden hřeben: jedna tleská na každou třetí dobu, druhá na každou čtvrtou, pokaždé tišeji.
Ať třída řekne, kdy tlesknou spolu, a pak co by se stalo se třemi a šesti.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s průměrem hřebenů a hodnotou, takže nic nezávisí na
barvě. Posuvník kroků prochází vzorky šipkami.

## objective.who-does-what

Říct, co pro sál dělají hřebeny a co fázovací filtry.

## objective.gain-from-the-time

Spočítat zisk hřebene z jeho zpoždění a z doby, po kterou má sál znít.

## objective.no-common-divisor

Vysvětlit, proč zpoždění nemají mít společného dělitele.

## misconception.same-gain

Hřebeny nemají stejný zisk; delší má menší, aby všechny dozněly spolu.

## misconception.allpass-rings

Fázovací filtry dozvuk skoro neprodlouží; zahustí ho.

## misconception.time-is-size

Delší dozvuk není větší sál; velikost je ve zpožděních.
