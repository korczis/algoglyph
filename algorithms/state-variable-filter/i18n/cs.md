---
schema: algoglyph.i18n/v1
id: state-variable-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:bcf02763b4166722"
  summary: "sha256:a10cf559ddc35db4"
  explanation: "sha256:96436305db6cc0ff"
  complexity: "sha256:bcda1f3ae5095344"
  exercise.one-half-forgotten: "sha256:49d5289ea56d11ee"
  exercise.check-lies: "sha256:604adc0bfc185d92"
  precondition.sound-to-split: "sha256:045d80b23cff588e"
  precondition.pulls-and-damping: "sha256:157ecb9cf1b1c9f1"
  property.three-parts-of-the-loop: "sha256:45841fd4cff75722"
  property.integrator-energy-accounted: "sha256:ea88bc30818cad7c"
  formal.scope: "sha256:a069c21ca4dbcc8a"
  param.damping: "sha256:2f7162d263cd6c84"
  param.pulls: "sha256:7d5f4f5aa2df7aa4"
  param.samples: "sha256:28b578b9150312f6"
  motivation: "sha256:a2409b5ce337b204"
  steps: "sha256:778c4ba817d9b03f"
  complexity-interpretation: "sha256:58cfc5f21e299380"
  experiment: "sha256:e0dde854d913e83e"
  teaching: "sha256:f2f3442b1febf27a"
  accessibility: "sha256:edde6202f9d187d6"
  objective.name-the-outputs: "sha256:d2c69951b4e58f4e"
  objective.damping-at-the-frequency: "sha256:d77b30b6b27cfc48"
  objective.moved-every-sample: "sha256:56d52892d6f9b7b3"
  misconception.simply-add-up: "sha256:45ff380a670d5f17"
  misconception.resonance-moves-it: "sha256:013bd03787d7cb3e"
  misconception.pull-is-frequency: "sha256:15d98495847dcf76"
---

## title

Stavový filtr (SVF)

## summary

Hluboké, střední a vysoké tóny zvuku naráz, ze dvou integrátorů ve smyčce.

## explanation

První integrátor pohání to, co ze vzorku zbude po odečtení `low` a `damping` krát `band`: ten zbytek je `high`. První integrátor dává `band` a pohání druhý, který dává `low`. Oba sčítají podle lichoběžníkového pravidla, půl kroku z minula a půl kroku teď, takže se smyčka pro `high` řeší jednou za vzorek. `pulls` říká, jak silně jsou integrátory poháněny: tangens pí krát žádaná frekvence děleno vzorkovací, 1 pro čtvrtinu vzorkovací. Jedna hodnota platí pro celý zvuk, nebo je pro každý vzorek jedna a filtr se pohybuje. `damping` je jedna lomeno rezonancí. `steps` drží tři výstupy, frekvenci jako díl vzorkovací a energii, kterou oba integrátory potom drží.

## complexity

O(n) pro n vzorků, s pamětí na dvě čísla

## exercise.one-half-forgotten

Ať první integrátor zapomene půl svého kroku, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Lichoběžníkové pravidlo je pryč a filtr je rozladěný.

## exercise.check-lies

Tvrď, že integrátory nic nedrží, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.sound-to-split

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.pulls-and-damping

pulls je jedno číslo od 0 do 1000 nebo jedno pro každý vzorek a damping je od 0 do 10.

## property.three-parts-of-the-loop

low, band a high jsou to, co dají dva lichoběžníkové součty ve smyčce, a díl vzorkovací je úhel daný hodnotou pulls

## property.integrator-energy-accounted

držená energie je energie obou integrátorů a při tichém vstupu neroste

## formal.scope

Lean dokazuje pro vlastní model nad zlomky a pro každý pull a damping, které nejsou pod nulou, že high, damping krát band a low dají dohromady vzorek, že tyto tři vztahy nemají jiné řešení, že smyčka dává v každém vzorku signálu právě tyto výstupy, že se energie obou integrátorů za vzorek změní o čtyřikrát pull krát to, co přinese vstup, bez toho, co vezme tlumení, že proto v tichu nikdy neroste, ať pull mezi vzorky skáče jakkoli, že se vstupem a damping nad nulou vzroste nejvýš o pull krát čtverec vzorku děleno damping a že každý referenční případ má uvedené výstupy. Nic nedokazuje, které frekvence projdou a jak silně, že pull je tangens frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

zvuk, 1 až 4096 hodnot v rozsahu ±1e6

## param.pulls

tan(pí · frekvence / vzorkovací), 0 až 1000: jedna hodnota, nebo jedna pro každý vzorek

## param.damping

jedna lomeno rezonancí, 0 až 10; 1,414 nemá vrchol, 0 zní navždy

## motivation

Filtr, na který se nesahá, jde postavit mnoha způsoby. Ten, na který se hraje jako na nástroj, musí udržet
rovnováhu, i když se na něm mění všechno. Dva integrátory ve smyčce to dokážou.

## steps

1. Uber ze vzorku to, co už oba integrátory přinášejí; vyděl, a co zbude, je high.
2. Půl kroku prvního integrátoru s high dá band.
3. Půl kroku druhého integrátoru s band dá low.
4. Dej oběma integrátorům druhou polovinu kroku.

```math
h = \frac{x - (g + R)\,s_1 - s_2}{1 + g\,(g + R)}, \qquad b = s_1 + g\,h, \qquad l = s_2 + g\,b
```

High, h, je vzorek minus to, co přinášejí integrátory s₁ a s₂, děleno tím, co smyčka vrátí hned; g je
pull a R tlumení. Band, b, a low, l, jsou vždy integrátor a půl kroku.

```math
s_1 \leftarrow b + g\,h, \qquad s_2 \leftarrow l + g\,b
```

Druhá polovina kroku přivede každý integrátor na hodnotu pro další vzorek.

## complexity-interpretation

Šest součinů a jedno dělení na vzorek, a to za tři filtry naráz. Tangens je potřeba, jen když se frekvence
změní.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/state-variable-filter) a spusť požadavek
níže, lupnutí o síle 4 na čtvrtině vzorkovací. Všechny tři výstupy začínají na 1,3333, každý má třetinu
lupnutí. Nastav `damping` na 0: energie je po každém vzorku 32 a smyčka se nikdy neuklidní.

```json input
{"samples":[4,0,0,0],"pulls":[1],"damping":1}
```

## teaching

Zavěste závaží na pružinu. Jeho poloha je low, rychlost band a síla, která zbývá, high. Ať třída řekne, co je
tlumení a co udělá tužší pružina.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se třemi výstupy a energií, a obrázek má pro každý
výstup pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## objective.name-the-outputs

Pojmenovat výstup každého integrátoru a to, co zbývá na třetí.

## objective.damping-at-the-frequency

Říct, co tlumení dělá na frekvenci filtru.

## objective.moved-every-sample

Vysvětlit, proč se filtr smí pohnout v každém vzorku.

## misconception.simply-add-up

Tři výstupy nedají zvuk prostým součtem; prostřední se počítá krát tlumení.

## misconception.resonance-moves-it

Větší rezonance frekvenci neposune; zvedne vrchol, který tam stojí.

## misconception.pull-is-frequency

Pull není frekvence; je to tangens jejího úhlu a u poloviny vzorkovací nemá mez.
