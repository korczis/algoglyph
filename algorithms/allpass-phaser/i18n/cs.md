---
schema: algoglyph.i18n/v1
id: allpass-phaser
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:97ecd40530ebfef4"
  summary: "sha256:678e7f9d0692de78"
  explanation: "sha256:6682fe4560c1efc9"
  complexity: "sha256:d2a003ea083a3052"
  exercise.bare-delays: "sha256:cf00cee4f52af304"
  exercise.check-lies: "sha256:0b1e3c7fb989af03"
  precondition.sound-to-phase: "sha256:045d80b23cff588e"
  precondition.stages-and-mix-of-the-chain: "sha256:6c95ffcbeed34c0a"
  precondition.gain-that-sweeps: "sha256:1d46460522995f28"
  property.sound-plus-turned-copy: "sha256:02520bb32a9da199"
  property.gain-on-the-triangle: "sha256:b315379dbfc5240d"
  property.kept-in-every-stage: "sha256:240660df0e43ab24"
  formal.scope: "sha256:a579d9f1953b0166"
  param.high: "sha256:64debdd464d8d8e0"
  param.low: "sha256:2d65c462d4e49667"
  param.mix: "sha256:7a5a03cbc10f0b8a"
  param.period: "sha256:bed6ce1d5315d9f2"
  param.samples: "sha256:28b578b9150312f6"
  param.stages: "sha256:d3f48a2844212949"
  motivation: "sha256:bfa6db38f61079d2"
  steps: "sha256:1ad39dba318f4ef7"
  complexity-interpretation: "sha256:87f1affb9da09172"
  experiment: "sha256:91e9fade5af872eb"
  teaching: "sha256:01bf83e9a3a07405"
  accessibility: "sha256:454d405c2a020abf"
  objective.full-strength-cancels: "sha256:14b363bab5dfda6d"
  objective.count-the-notches: "sha256:01727c5a898eb677"
  objective.which-way: "sha256:2e20dc0a7a283b49"
  misconception.chain-alone: "sha256:ac8a8dd054c19774"
  misconception.one-stage-one-notch: "sha256:94398fe732ac816a"
  misconception.evenly-spaced: "sha256:bf12c533e97404b4"
---

## title

Phaser z fázovacích článků

## summary

Zvuk vedle své kopie, která je fázově pootočená, ale nikdy zeslabená.

## explanation

Každý vzorek projde `stages` fázovacími články za sebou. Článek drží jednu hodnotu: `gain` krát ta hodnota se přičte k tomu, co přichází, a vznikne nová; ven jde stará hodnota minus `gain` krát nová. Každá výška si uchová sílu a jeden článek ji pootočí nejvýš o půl otáčky. `mix` krát to, co opouští poslední článek, se přičte ke vzorku. Kde řetěz udělal půl otáčky nebo jednu a půl, tam se obojí zruší a zůstane zářez: jeden na každé dva články. Gain jezdí v každé periodě `period` po trojúhelníku z `low` na `high` a zpátky a zářezy s ním, v nestejných rozestupech. `steps` drží pro každý vzorek gain, výstup řetězu a hodnotu, která jde ven; `kept` je to, co každý článek drží na konci.

## complexity

O(n · s) pro n vzorků a s článků, v paměti na s hodnot

## exercise.bare-delays

Vynech druhé použití gain, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Články teď tóny zeslabují a zesilují a zářezy už nejsou hluboké.

## exercise.check-lies

Tvrď, že články nic nedrží, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.sound-to-phase

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.stages-and-mix-of-the-chain

stages je celé číslo od 1 do 12 a mix od -1 do 1.

## precondition.gain-that-sweeps

low a high jsou od -0,95 do 0,95, low není nad high a period je celé číslo od 2 do 1000000.

## property.sound-plus-turned-copy

každá hodnota je vzorek a mix krát to, co ze zvuku udělá řetěz, článek po článku

## property.gain-on-the-triangle

gain sleduje trojúhelník z low na high a zpátky

## property.kept-in-every-stage

kept je to, co každý článek drží po posledním vzorku

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že u každého vzorku a pro jakýkoli počet článků je energie, která do řetězu přišla, minus energie, která odešla, rovna jedné minus čtverec gain, krát to, co články získaly, že řetěz se stálým gain proto žádnému signálu nic neubere ani nepřidá, že celý phaser i s pohyblivým gain je vzorek a mix krát to, co ze signálu udělají články jeden po druhém, že pohyblivý gain zůstane mezi low a high a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že se energie zachová i za pohybu gain, což neplatí, kde stojí zářezy, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

zvuk, 1 až 4096 hodnot v rozsahu ±1e6

## param.stages

počet fázovacích článků za sebou, 1 až 12; dva dají jeden zářez

## param.low

gain na začátku periody, -0,95 až 0,95

## param.high

gain uprostřed periody, od low do 0,95

## param.period

počet vzorků jedné cesty tam a zpět, 2 až 1000000

## param.mix

kolik z řetězu se přičte ke zvuku, -1 až 1

## motivation

Chceš-li ze zvuku vyjmout jednu výšku, můžeš pro ni postavit filtr. Phaser to dělá oklikou: zvuk nechá celý,
pootočí kopii a nechá je navzájem zrušit. Pootočením se hýbe snadno, a tak se hýbe i zářez.

## steps

1. Najdi na trojúhelníku gain této chvíle.
2. V každém článku přičti gain krát starou hodnotu k tomu, co přichází; to je nová hodnota.
3. Dál pošli starou hodnotu minus gain krát novou.
4. Vydej vzorek a mix krát to, co opouští poslední článek.

```math
u_n = v_n + g_n u_{n-1}, \qquad w_n = u_{n-1} - g_n u_n
```

V jednom článku je nová hodnota u to, co přichází, v, plus gain této chvíle krát stará hodnota. Dál jde
w, tedy stará hodnota minus gain krát nová.

```math
y_n = x_n + m\,c_n
```

Ven jde vzorek plus mix m krát c, které opouští poslední článek.

## complexity-interpretation

Dva součiny na článek a vzorek. Zpožďovací linka tu není, takže paměť je jedna hodnota na článek a nezávisí na
tom, jak nízko zářezy sahají.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/allpass-phaser) a spusť požadavek níže,
jedno lupnutí o síle 8 dvěma články, zatímco gain jde z 0 na polovinu a zpátky. Hodnoty jsou 8, -1,875, 4,875,
4,6875, 2,25 a 0,234375. Nastav `high` na 0 a zbude jen 8 a o dva vzorky později další 8.

```json input
{"samples":[8,0,0,0,0,0],"stages":2,"low":0,"high":0.5,"period":4,"mix":1}
```

## teaching

Nakreslete tón jako šipku a ať třída druhou šipku otáčí po čtvrt otáčce. Uvidí, jak součet roste, mizí a zase
roste. Pak se zeptejte, kolik článků je třeba, aby zmizel dvakrát.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s gain, výstupem řetězu a tím, co jde ven, takže nic
nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.full-strength-cancels

Vysvětlit, jak se mohou dva zvuky v plné síle zrušit.

## objective.count-the-notches

Říct z počtu článků, kolik je zářezů.

## objective.which-way

Říct, kam se zářezy pohnou, když gain roste.

## misconception.chain-alone

Samotný řetěz se sílou tónu nic nedělá; zářezy má až součet.

## misconception.one-stage-one-notch

Jeden článek není jeden zářez; na jeden jsou třeba dva.

## misconception.evenly-spaced

Zářezy nejsou v pravidelných rozestupech jako u flangeru.
