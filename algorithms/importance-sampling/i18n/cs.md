---
schema: algoglyph.i18n/v1
id: importance-sampling
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:bd7c94dfcc50bf98"
  summary: "sha256:30c9f65444036f46"
  explanation: "sha256:cf050c9265178434"
  complexity: "sha256:daa5cc832807aa7f"
  exercise.weight-upside-down: "sha256:e2cd9f4126c47696"
  exercise.check-lies: "sha256:e6477e6c9209b58e"
  precondition.values-target-proposal: "sha256:5f645d1b905357c0"
  precondition.a-number-for-each-draw: "sha256:61aaf7ad49a0f3c7"
  property.drawn-by-the-proposal: "sha256:220c737fc44ff30e"
  property.weighed-by-the-ratio: "sha256:61f3c91c290f6c1e"
  property.figures-of-the-draws: "sha256:f48ae89d8fe88725"
  formal.scope: "sha256:654b279c5554daae"
  param.proposal: "sha256:ffb6dd9cb8e8a1ba"
  param.target: "sha256:1e3f167ac5c45796"
  param.uniforms: "sha256:2897a67830e437f7"
  param.values: "sha256:8b9a630440fb8a0c"
  motivation: "sha256:3ad99bd75ff1bac7"
  steps: "sha256:c1847d0c1a7bb427"
  complexity-interpretation: "sha256:0727b6705c4f684c"
  experiment: "sha256:a3fe29f6245f0925"
  teaching: "sha256:841ec598b8b61ef7"
  accessibility: "sha256:0ebd5ffbf039c8dc"
  objective.why-the-ratio: "sha256:4fa096fedbe25dfe"
  objective.choose-a-proposal: "sha256:b646892e53ca774d"
  objective.effective-number: "sha256:5ff181a599d7cfac"
  misconception.wrong-means-biased: "sha256:6723db9677e86009"
  misconception.best-is-the-target: "sha256:3e2c689789999ef0"
  misconception.small-error-is-proof: "sha256:fa0d92749f11c88f"
---

## title

Vzorkování podle důležitosti

## summary

Průměr přes jedno rozdělení, získaný losováním z jiného a vážením toho, co přijde.

## explanation

Každá položka má hodnotu, váhu v rozdělení, na které se ptáme, `target`, a váhu v tom, ze kterého se losuje, `proposal`. Každé číslo z `uniforms` vylosuje položku podle proposal. Počítá se šancí v target dělenou šancí v proposal: co se losuje příliš často, platí méně, co příliš zřídka, platí více. Průměr z váhy krát hodnoty je `estimate`. `normalised` dělí součtem vah místo jejich počtem, což funguje, i když se součet target nezná. `effective` říká, za kolik losování o stejné váze tato stojí, a `error` je směrodatná chyba odhadu. `steps` drží pro každé losování položku, její hodnotu a váhu a dosavadní odhad.

## complexity

O(n · m) pro n losování z m položek chůzí po součtech; s tabulkou O(n + m)

## exercise.weight-upside-down

Obrať poměr ve váze, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Co se losuje příliš často, pak platí ještě víc.

## exercise.check-lies

Počítej v efektivním počtu každé losování za celé a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.values-target-proposal

values je 1 až 1024 čísel v rozsahu ±1e6; target a proposal stejný počet od 0 do 1e9, ne všechna 0, a proposal je nad 0 všude, kde target.

## precondition.a-number-for-each-draw

uniforms je 1 až 4096 čísel od 0 těsně pod 1.

## property.drawn-by-the-proposal

každé číslo vylosuje položku, na jejímž dílu úsečky leží

## property.weighed-by-the-ratio

každé losování má hodnotu své položky a počítá se její šancí v target dělenou šancí v proposal

## property.figures-of-the-draws

odhad po celou dobu i na konci, normalizovaný odhad, efektivní počet a chyba jsou ty, které losování dají

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, který dojde k položce, sečte losování a skončí u výsledných čísel stejně jako skript, a pro každý vstup, který skript přijme: že číslo od 0 do 1 vede k položce právě na jednom úseku, který je tak dlouhý, jakou má položka šanci v proposal; že výsledná čísla patří takto vybraným položkám a efektivní počet losování je nejvýš jejich počet; že při jakémkoli počtu nezávislých losování s těmito šancemi je odhad v průměru průměrem hodnoty přes target, ať je proposal jakýkoli, a jeho čtvercová chyba je v průměru chybou jednoho losování dělenou jejich počtem; že kde každé losování přidá totéž číslo, je to správná odpověď, a že proposal, který to dokáže, existuje právě tehdy, když jsou hodnoty, které target může dát, všechny nulové, všechny kladné, nebo všechny záporné; a že každý referenční případ má uvedené položky a čísla. Nic nedokazuje, že jsou zadaná čísla rovnoměrná a nezávislá, že se normalizovaný odhad blíží k pravdě, že je směrodatná chyba v průměru správná, cokoli o průběžných odhadech a o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.values

hodnota každé položky, 1 až 1024 čísel v rozsahu ±1e6

## param.target

váha každé položky v rozdělení, na které se ptáme, 0 až 1e9, ne všechny 0; součet nemusí být 1

## param.proposal

její váha v rozdělení, ze kterého se losuje; nad 0 všude, kde target

## param.uniforms

jedno číslo od 0 těsně pod 1 pro každé losování, 1 až 4096

## motivation

Vzácné chyby rádiového spoje, světlo, které v tmavé místnosti trefí malé okno, ztráty špatného roku: na čem
záleží, to se skoro nestává. Počítač to může nechat stávat často, když si zapíše, o kolik.

## steps

1. Zvol proposal, který umí dát vše co target a často dává to, na čem záleží.
2. Vylosuj podle něj položku.
3. Zvaž ji: její šance v target dělená její šancí v proposal.
4. Zprůměruj váhu krát hodnotu přes všechna losování.
5. Než výsledku uvěříš, podívej se na efektivní počet losování.

```math
w(x) = \frac{p(x)}{q(x)}, \qquad \hat{\mu} = \frac{1}{n} \sum_{k=1}^{n} w(x_k)\,f(x_k)
```

Váha w položky je její šance p v target lomeno její šance q v proposal. Odhad je průměr váhy krát
hodnoty f přes n losování.

## complexity-interpretation

Losování stojí tolik co losování z proposal a jedno dělení navíc. Zisk je v počtu: při šanci tři ku sto
tisícům stojí jedno dobře umístěné losování asi za sedm tisíc prostých.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/importance-sampling) a spusť požadavek
níže. Poslední položka má 2 šance ze 100, ale všechny se losují stejně. V osmi losováních přijde dvakrát,
pokaždé s vahou 0,08, a odhad je 0,02: přesně jen šťastnou náhodou, protože každá položka přišla dvakrát.
Těch osm losování stojí za 5,36 losování o stejné váze.

```json input
{"values":[0,0,0,1],"target":[50,30,18,2],"proposal":[1,1,1,1],"uniforms":[0.1,0.4,0.6,0.8,0.9,0.2,0.7,0.3]}
```

## teaching

Zjišťujte podíl leváků ve škole tak, že se zeptáte jen v kroužku, kde jich je plno. Ať žáci přijdou na to, co
o kroužku musí vědět, aby odpověď napravili, a proti čemu žádná náprava nepomůže: skupina, která v kroužku
není vůbec.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na losování s položkou, její hodnotou, vahou a dosavadním
odhadem, takže nic nezávisí na barvě. Posuvník kroků prochází losování šipkami.

## objective.why-the-ratio

Vysvětlit, proč je váha šance, na kterou se ptáme, dělená šancí, se kterou se losuje.

## objective.choose-a-proposal

Zvolit pro vzácný jev rozdělení, ze kterého losovat.

## objective.effective-number

Přečíst efektivní počet losování a říct, kdy varuje.

## misconception.wrong-means-biased

Losování ze špatného rozdělení odpověď nevychýlí; váhy to přesně vrátí.

## misconception.best-is-the-target

Nejlepší rozdělení k losování není to, na které se ptáme.

## misconception.small-error-is-proof

Malá směrodatná chyba není důkaz; když těžká losování ještě nepřišla, chyba o nich neví.
