---
schema: algoglyph.i18n/v1
id: flanger-chorus
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:fc42406a4adc319b"
  summary: "sha256:ae82d8871793c941"
  explanation: "sha256:16656997bb64d518"
  complexity: "sha256:8bf16516a92b2ac0"
  exercise.whole-samples-only: "sha256:ab280d110270281f"
  exercise.check-lies: "sha256:06a688a73e5db055"
  precondition.sound-to-flange: "sha256:045d80b23cff588e"
  precondition.delay-that-sweeps: "sha256:cfa31fd6b1ce9a2c"
  precondition.mix-and-feedback-of-the-copy: "sha256:8404d309ce31ac23"
  property.sound-plus-moving-copy: "sha256:6c75d8737edf2215"
  property.delay-on-the-triangle: "sha256:542662cc13f0343c"
  formal.scope: "sha256:378daa7d929b4b8e"
  param.delay: "sha256:accbd4bd9ae7721e"
  param.feedback: "sha256:8c46d63cc3154dbe"
  param.mix: "sha256:e4ef1a83fbbcc998"
  param.period: "sha256:bed6ce1d5315d9f2"
  param.samples: "sha256:28b578b9150312f6"
  param.sweep: "sha256:855e98bf35fede92"
  motivation: "sha256:c960b5acf7f23a91"
  steps: "sha256:23cf6d97c4c92af1"
  complexity-interpretation: "sha256:22d26a644723a5b1"
  experiment: "sha256:c75c0195dcef7dda"
  teaching: "sha256:6a83d746649f282c"
  accessibility: "sha256:3ff153594283a855"
  objective.raised-or-cancelled: "sha256:e9c04d7499f551e7"
  objective.between-samples: "sha256:e227ab15e28174e4"
  objective.delay-and-pitch: "sha256:b3b5abb45f1b2e55"
  misconception.duller-copy: "sha256:068fe08c0d2993d1"
  misconception.another-circuit: "sha256:44c625ffe9dbc2a9"
  misconception.length-of-the-delay: "sha256:20f32f89622e2f3a"
---

## title

Flanger a chorus

## summary

Zvuk vedle své kopie, jejíž zpoždění nikdy nestojí.

## explanation

Co se vložilo, zůstává v lince. U každého vzorku se linka čte `late` vzorků zpět, na místě, které se v každé periodě `period` posune po trojúhelníku z `delay` na `delay + sweep` a zpátky; mezi dvěma vzorky se bere jejich vážený průměr. `mix` krát přečtená hodnota se přičte ke vzorku a jde ven, `feedback` krát totéž se přičte ke vzorku a vloží do linky. Při zpoždění pár vzorků se zvuk a kopie ruší na výškách v pravidelných rozestupech, které jezdí nahoru a dolů: flanger. Při zpoždění několika setin sekundy slyší ucho druhý hlas, trochu rozladěný, protože se zpoždění mění: chorus. `steps` drží pro každý vzorek zpoždění, přečtenou kopii, vložené a hodnotu, která jde ven; `longest` je nejdelší zpoždění, které nastalo.

## complexity

O(n) pro n vzorků; skript drží vše, co vložil do linky, a stačilo by nejdelší zpoždění

## exercise.whole-samples-only

Čti linku jen na celých vzorcích, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Na skutečném zvuku by přejezd praskal.

## exercise.check-lies

Tvrď, že nejdelší zpoždění je nula, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.sound-to-flange

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.delay-that-sweeps

delay je od 1 do 1024, sweep od 0 do 1024 a period celé číslo od 2 do 1000000.

## precondition.mix-and-feedback-of-the-copy

mix je od -1 do 1 a feedback od -0,95 do 0,95.

## property.sound-plus-moving-copy

každá hodnota je vzorek a mix krát kopie, která je součtem všech průchodů pohyblivým zpožděním

## property.delay-on-the-triangle

zpoždění sleduje trojúhelník a longest je nejdelší zpoždění, které nastalo

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že zpoždění neopustí úsek od nejkratšího po nejkratší plus sweep, že hodnota čtená mezi dvěma vzorky není větší než ony, že pro každý signál a každý přejezd zůstanou hodnoty pod mezí danou nejhlasitějším vzorkem, zpětnou vazbou a mixem a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, kde stojí zářezy, co se děje s výškou, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

zvuk, 1 až 4096 hodnot v rozsahu ±1e6

## param.delay

nejkratší zpoždění ve vzorcích, 1 až 1024

## param.sweep

o kolik vzorků se zpoždění prodlouží, 0 až 1024

## param.period

počet vzorků jedné cesty tam a zpět, 2 až 1000000

## param.mix

kolik kopie se přičte ke zvuku, -1 až 1

## param.feedback

kolik kopie se vrací dovnitř, -0,95 až 0,95

## motivation

Jeden hlas je tenký. Dva lidé, kteří zpívají totéž, nejsou nikdy úplně spolu ani úplně v ladění, a právě proto
znějí plně. Na druhého zpěváka stačí jedno pohyblivé zpoždění.

## steps

1. Najdi na trojúhelníku zpoždění této chvíle.
2. Přečti linku o tolik zpět; mezi dvěma vzorky vezmi jejich vážený průměr.
3. Vlož vzorek a feedback krát přečtenou hodnotu.
4. Vydej vzorek a mix krát přečtenou hodnotu.

```math
c_n = (1 - p)\,u_{n-d} + p\,u_{n-d-1}, \qquad u_n = x_n + b\,c_n, \qquad y_n = x_n + m\,c_n
```

Kopie c je vážený průměr dvou sousedů v lince, d celých vzorků zpět a ještě část p vzorku. Vkládá se
vzorek plus feedback b krát kopie a ven jde vzorek plus mix m krát kopie.

## complexity-interpretation

Čtyři součiny na vzorek, ať je zpoždění jakékoli: dva na čtení mezi vzorky a jeden na každý zisk. Hledání
místa na trojúhelníku se nepočítá. Potřebná paměť roste s nejdelším zpožděním; skript drží všechny vzorky.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/flanger-chorus) a spusť požadavek níže,
dvě lupnutí a zpoždění, které roste z jednoho vzorku na tři. Hodnoty jsou 8, 4, 8, 4, 8, 0, 8, 0. První
lupnutí se přečte dvakrát napůl a jednou celé; druhé, když se zpoždění zase krátí, jen jednou.

```json input
{"samples":[8,0,0,0,8,0,0,0],"delay":1,"sweep":2,"period":8,"mix":1,"feedback":0}
```

## teaching

Pusťte tentýž šum ze dvou telefonů a jeden pomalu vzdalujte. Ať třída slyší klouzat zářezy, a pak pro jeden
tón spočítá, v jakých vzdálenostech zmizí.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se zpožděním, kopií, vloženým a tím, co jde ven, takže
nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.raised-or-cancelled

Říct ze zpoždění a výšky tónu, zda tón zesílí, nebo zmizí.

## objective.between-samples

Přečíst linku mezi dvěma vzorky.

## objective.delay-and-pitch

Vysvětlit, proč pohyblivé zpoždění mění výšku.

## misconception.duller-copy

Kopie není slabší ani temnější; zářezy vznikají součtem dvou stejně silných zvuků.

## misconception.another-circuit

Chorus není jiné zapojení; je to totéž s delším zpožděním.

## misconception.length-of-the-delay

Kopii nerozladí délka zpoždění, ale to, jak rychle se délka mění.
