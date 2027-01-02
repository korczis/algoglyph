---
schema: algoglyph.i18n/v1
id: allpass-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:eec8e149987669e5"
  summary: "sha256:dcfa0682445af8ff"
  explanation: "sha256:c5e8a95529c78eb7"
  complexity: "sha256:9a9133ca8dc29800"
  exercise.one-gain-only: "sha256:e6d0fc3f06865343"
  exercise.check-lies: "sha256:db7d75ef897488d8"
  precondition.samples-to-pass: "sha256:045d80b23cff588e"
  precondition.gain-below-one-and-a-line: "sha256:bb9b8839b6285540"
  property.sum-of-the-clicks: "sha256:4d8c8544a97f6e01"
  property.no-energy-lost: "sha256:efffeb2d97163f38"
  formal.scope: "sha256:35a0937a2582b410"
  param.delay: "sha256:1ee6d330fcf1808a"
  param.gain: "sha256:797c8f442b5ec851"
  param.samples: "sha256:1766ac95c34aad1a"
  motivation: "sha256:792f47b958017031"
  steps: "sha256:2613329cf91fd0e0"
  complexity-interpretation: "sha256:4e5cb02f65009975"
  experiment: "sha256:155a2bd226e86ad8"
  teaching: "sha256:52393c0f35d7bea1"
  accessibility: "sha256:c1a78011589d98fa"
  objective.change-without-strength: "sha256:f8dbf19b957c6112"
  objective.one-click: "sha256:acdce22ec6badc93"
  objective.which-come-late: "sha256:606d25badc440a40"
  misconception.does-nothing: "sha256:aeec2f8b4e1ea029"
  misconception.delay-of-the-line: "sha256:ba84613ead3c64eb"
  misconception.mixed-is-flat: "sha256:db9522639e52d8cf"
---

## title

Fázovací filtr (all-pass)

## summary

Každá frekvence projde tak hlasitá, jak přišla, ale ne ve stejnou chvíli.

## explanation

Linka o `delay` vzorcích drží, co se do ní vložilo. U každého vzorku se vezme její konec; dopředu se vloží vzorek a `gain` krát ten konec a ven jde konec minus `gain` krát to, co se právě vložilo. Obě použití `gain` se v síle každé frekvence navzájem zruší a zbude jen posun v čase, který na frekvenci závisí. Z jednoho lupnutí je řada lupnutí, která slábnou a mají dohromady jeho energii. `steps` drží pro každý vzorek konec linky, vložené a hodnotu, která jde ven; `held` je energie, která je ještě v lince na cestě, část, která přišla a zatím neodešla.

## complexity

O(n) pro n vzorků, v paměti na jednu zpožďovací linku

## exercise.one-gain-only

Vynech druhé použití gain, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zbude hřebenový filtr a ten energii vyrábí.

## exercise.check-lies

Tvrď, že v lince nic není, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-pass

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.gain-below-one-and-a-line

gain je od -0,999 do 0,999 a delay celé číslo od 1 do 1024.

## property.sum-of-the-clicks

každá hodnota je součet známých odpovědí na vzorky před ní

## property.no-energy-lost

energie, která přišla, je energie, která odešla, a energie držená

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že pro každý signál, gain a délku linky je energie, která přišla, a energie linky na začátku totéž co energie, která odešla, a energie linky na konci, přičemž energie linky se počítá krát jedna minus čtverec gain, že sama smyčka od prázdné linky splňuje v každém vzorku rekurenci mezi vstupem a výstupem, že cvaknutí vyjde hned a pak jednou za každou délku linky v uvedené velikosti, že ticho zeslabí linku za každou její délku o gain a že každý referenční případ má uvedené hodnoty. Nic nedokazuje sílu ani zpoždění jedné frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 4096 hodnot v rozsahu ±1e6

## param.gain

kolik z konce linky se vrací, -0,999 až 0,999; 0 je prosté zpoždění

## param.delay

délka linky ve vzorcích, 1 až 1024

## motivation

Většina filtrů se posuzuje podle toho, co uberou. Tenhle neubere nic. Hodí se tam, kde záleží na tom, kdy co
dorazí: zahustit ozvěnu, srovnat dva reproduktory, napravit rozmazání v kabelu.

## steps

1. Vezmi, co stojí na konci linky.
2. Vlož vzorek a gain krát ten konec.
3. Vydej konec minus gain krát to, co se právě vložilo.

```math
u_n = x_n + g\,u_{n-D}, \qquad y_n = u_{n-D} - g\,u_n
```

Vkládá se u, tedy vzorek plus gain krát konec linky, který se vložil před D vzorky. Ven jde y, tedy ten
konec minus gain krát u.

## complexity-interpretation

Dva součiny a dva součty na vzorek, ať je linka jakkoli dlouhá. Se zpožděním roste jen paměť.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/allpass-filter) a spusť požadavek níže,
jedno lupnutí o síle 16 linkou dvou vzorků s gain jedna polovina. Hodnoty jsou -8, 0, 12, 0, 6, 0, 3, 0. Jejich
čtverce dají 253 z 256, které přišly, a `held` říká, kde jsou zbylé 3.

```json input
{"samples":[16,0,0,0,0,0,0,0],"gain":0.5,"delay":2}
```

## teaching

Ať třída hodnoty lupnutí ručně umocní a sečte. Součet se blíží k 256 a nikdy ho nepřekročí. Pak se zeptejte,
co po každém kroku chybí, a porovnejte to s obsahem linky.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co opouští linku, co se vkládá a co jde ven,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.change-without-strength

Vysvětlit, jak může filtr změnit zvuk a nezměnit sílu žádné frekvence.

## objective.one-click

Zapsat, co se stane z jednoho lupnutí.

## objective.which-come-late

Přečíst z gain a zpoždění, které frekvence dorazí nejpozději.

## misconception.does-nothing

Není to filtr, který nic nedělá; lupnutí rozmaže a ucho to slyší.

## misconception.delay-of-the-line

Zpoždění linky není zpoždění zvuku; na některých frekvencích je několikrát delší, na jiných kratší.

## misconception.mixed-is-flat

Smíchaný se zvukem, ze kterého vznikl, síly mění; z toho součtu jsou zářezy phaseru.
