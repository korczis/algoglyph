---
schema: algoglyph.i18n/v1
id: matched-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:471e4fedc6075225"
  summary: "sha256:44e7f88e47ca27fd"
  explanation: "sha256:b85ac34b5e111fd0"
  complexity: "sha256:2dc7a7de5526651f"
  exercise.pulse-turned-round: "sha256:fd0f953e94e05216"
  exercise.check-lies: "sha256:e4d5c07c26cc80f2"
  precondition.pulse-inside-signal: "sha256:c037de0c64820e78"
  precondition.pulse-with-energy: "sha256:3898cfa4c3f97f83"
  property.scores-by-quarter-squares: "sha256:5d155be2053d3093"
  property.largest-score-first-place: "sha256:0c54f1692aa3f67a"
  property.least-is-left: "sha256:ed2802eca73be12c"
  formal.scope: "sha256:b3da897f1b227f9c"
  param.pulse: "sha256:86cb18ace48b0621"
  param.samples: "sha256:0f8cce4e5a6af56a"
  motivation: "sha256:bcbbfcf71e7906c3"
  steps: "sha256:6079857c2bc0b432"
  complexity-interpretation: "sha256:8a28d04296d0084a"
  experiment: "sha256:99be900e19dd40e4"
  teaching: "sha256:e51737f2204e58be"
  accessibility: "sha256:653acd8dc8a01f7d"
  objective.score-by-hand: "sha256:f808bdee1b11adf1"
  objective.noise-grows-slower: "sha256:8e95ada8a4ffef50"
  objective.none-better: "sha256:2467c56c91376937"
  misconception.shape-not-kept: "sha256:5b83b497a5f855b0"
  misconception.upside-down: "sha256:fee7a7508778db28"
  misconception.energy-counts: "sha256:760cc766eb365795"
---

## title

Přizpůsobený filtr

## summary

Přikládá známý pulz k signálu na každé místo a najde to, kde sedí nejlépe, i v šumu.

## explanation

Pulz je známý, jeho místo a síla ne. Na každém místě `at`, kam se vejde, se jeho vzorky vynásobí se vzorky signálu a sečtou: to je skóre. Šum se sčítá náhodně a většinou se vyruší; pulz se sčítá v souladu sám se sebou, až na celou svou energii. Žádný jiný filtr nezvedne pulz výš nad rovnoměrný šum. Odpovědí je místo se skóre největším co do velikosti, při shodě první. Skóre na něm dělené energií pulzu je jeho síla, `amplitude`; pod nulou stojí pulz vzhůru nohama, a tak bifázový bit říká nulu. `left` je energie, která zbude, když se pulz v této síle odečte. `steps` drží každé místo s jeho skóre a dosud nejlepším místem.

## complexity

O(n · m) pro n vzorků a pulz o m vzorcích

## exercise.pulse-turned-round

Přilož pulz k signálu obráceně, poslední vzorek první, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Konvoluce dělá právě tohle, pokud se pulz předem neotočí.

## exercise.check-lies

Tvrď, že se žádné místo nezkoušelo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.pulse-inside-signal

pulse je 1 až 64 čísel a samples stejně nebo víc, nejvýš 1024, vše v rozsahu ±1e6.

## precondition.pulse-with-energy

Jeden vzorek pulzu má velikost aspoň 0,001.

## property.scores-by-quarter-squares

průběh drží postupně každé místo se skóre, které dávají čtvrtiny čtverců

## property.largest-score-first-place

nalezené místo je první se skóre největším co do velikosti a totéž platí v každém kroku pro dosud nejlepší místo, podle skóre, která průběh sám drží, podle skóre, která průběh sám drží

## property.least-is-left

síla nechává ze signálu méně než o trochu větší či menší a left je to, co nechává

## formal.scope

Lean dokazuje pro vlastní model celého běhu nad zlomky, že smyčka po každém místě drží první z dosavadních míst se skóre největším co do velikosti; že pulz odečtený od signálu na nalezeném místě s uvedenou silou nenechá víc než na kterémkoli jiném místě s jakoukoli jinou silou; že čtverec odpovědi jakéhokoli filtru na pulz je nejvýš energie filtru krát energie pulzu a té meze dosahuje jen sám pulz, hlasitější, tišší nebo obrácený; že skóre pulzu v šumu je součet obou skóre; a že každý referenční případ má uvedená skóre, nejlepší místa, místo, sílu i zbytek. Nic nedokazuje, že výkon šumu jde s energií filtru, že se pulz v šumu najde, cokoli o pulzu cestou změněném nebo o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 vzorků v rozsahu ±1e6, ne méně než má pulz

## param.pulse

pulz, jak byl vyslán, 1 až 64 vzorků v rozsahu ±1e6, jeden z nich o velikosti aspoň 0,001

## motivation

Kdo ví, na co čeká, uslyší to i ve větším šumu. Tohle je to rčení jako počty, s důkazem, že lépe poslouchat nejde.

## steps

1. Spočítej energii pulzu, součet jeho čtverců.
2. Přilož pulz k signálu, násob vzorek po vzorku a sčítej: skóre místa.
3. Je-li skóre co do velikosti větší než dosud nejlepší, místo si zapamatuj, a posuň se o vzorek.
4. Nejlepší skóre vyděl energií. To je síla pulzu, pod nulou, když stojí vzhůru nohama.

```math
E = \sum_i p_i^2, \qquad s_k = \sum_i p_i x_{k+i}, \qquad a = \frac{s_b}{E}
```

Energie E sčítá čtverce pulzu. Skóre s místa k je součet pulzu krát signál pod ním. Síla a je skóre
nejlepšího místa b dělené energií.

## complexity-interpretation

Každé místo stojí jeden součin na každý vzorek pulzu. U dlouhého pulzu vyjdou tatáž skóre levněji přes Fourierovu
transformaci. U plochého pulzu stačí klouzavý součet, úplně bez násobení.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/matched-filter) a spusť požadavek níže, bifázový
bit vzhůru nohama v trošce šumu. Najde se na vzorku 2 se silou -2,5: bit je nula. Otoč znaménka pulzu a změní se jen
znaménko odpovědi.

```json input
{"samples":[1,-1,-2,-3,2,3,0,1],"pulse":[1,1,-1,-1]}
```

## teaching

Napiš krátký pulz na proužek papíru a delší signál na jiný. Ať třída posouvá jeden podél druhého a na každém místě
spočítá skóre. Pak ať hledá proužek o stejné energii, který má skóre větší.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na místo s jeho skóre a dosud nejlepším místem, takže nic nezávisí na
barvě. Posuvník kroků prochází místa šipkami.

## objective.score-by-hand

Spočítat ručně skóre pulzu na jednom místě a říct, z čeho se skládá.

## objective.noise-grows-slower

Vysvětlit, proč šum ve skóre roste pomaleji než pulz.

## objective.none-better

Říct, proč žádný jiný filtr nezvedne pulz výš nad rovnoměrný šum.

## misconception.shape-not-kept

Filtr nevrací pulz v původním tvaru; co vyjde, má jiný tvar a jeden vrchol.

## misconception.upside-down

Pulz vzhůru nohama neunikne; jeho skóre je stejně velké a pod nulou.

## misconception.energy-counts

Dvojnásobná hlasitost při poloviční délce nedá stejné skóre vůči šumu; počítá se energie.
