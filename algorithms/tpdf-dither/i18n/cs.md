---
schema: algoglyph.i18n/v1
id: tpdf-dither
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:66e15e47a5c60666"
  summary: "sha256:d1f5e67c25c08104"
  explanation: "sha256:d32e732111e22d05"
  complexity: "sha256:ec7925446bfc6713"
  exercise.one-number: "sha256:05adad095af39d02"
  exercise.check-lies: "sha256:287fb6eaf61a1f52"
  precondition.steps-to-round-to: "sha256:1beb106d830f09f3"
  precondition.samples-within-a-million-steps: "sha256:6b0adefd12695120"
  precondition.two-numbers-a-sample: "sha256:0fa3027572929ba8"
  property.noise-from-its-numbers: "sha256:d4f4ef539f9b0fc5"
  property.nearest-level: "sha256:b7523471c86a7be2"
  property.errors-averaged: "sha256:27c7131462ea1104"
  formal.scope: "sha256:3e4abf1c2d1fcfac"
  param.kind: "sha256:4fab44d971e62ef3"
  param.samples: "sha256:bd666871c8fee97d"
  param.step: "sha256:e84a944c9e2bff2f"
  param.uniforms: "sha256:14fc87e2421fb7df"
  motivation: "sha256:454b2a79a66ad021"
  steps: "sha256:e7013fdbc03a1a84"
  complexity-interpretation: "sha256:d803535fc4445d66"
  experiment: "sha256:5c433b9e2ca1233f"
  teaching: "sha256:b5e8da45240ce64f"
  accessibility: "sha256:c3951be117f86e55"
  objective.error-follows: "sha256:469b5f0484369714"
  objective.even-mends: "sha256:468a82180ff77863"
  objective.price-and-gain: "sha256:d646940665c2e2f8"
  misconception.not-hidden: "sha256:8c17cfe14360aeed"
  misconception.not-in-every-respect: "sha256:033ff64797420473"
  misconception.before-rounding: "sha256:3c40191eb34116ed"
---

## title

Trojúhelníkový dither (TPDF)

## summary

Šum přidaný před zaokrouhlením, aby se chyba neřídila signálem: ani její průměr, ani její výkon.

## explanation

Zaokrouhlení na celé kroky nechá chybu, která závisí na tom, kde vzorek mezi dvěma kroky leží. Tichý tón vyjde pokřivený, nebo vůbec. Pomůže přidat nejdřív trochu šumu. Na každý vzorek jsou dvě čísla z `uniforms`. S `kind` "even" je šum první z nich bez poloviny, široký jeden krok. S "triangle" je to součet obou bez jedné, široký dva kroky a nejčastěji blízko nuly: jeho hustota je trojúhelník, odtud jméno TPDF. S "none" se nepřidá nic. `steps` drží šum v krocích, úroveň `level`, na kterou se zaokrouhlilo, přičemž polovina jde nahoru, její hodnotu `value` a chybu `error`, což je hodnota bez vzorku, jak přišel. `mean` je průměr chyb a `power` průměr jejich čtverců.

## complexity

O(1) na každý vzorek

## exercise.one-number

Udělej trojúhelníkový šum z jednoho čísla vzatého dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Šum je stejně široký jako předtím, ale trojúhelník už to není.

## exercise.check-lies

Zaokrouhluj dolů místo na nejbližší úroveň a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.steps-to-round-to

step je číslo od 1e-9 do 1e6 a kind je none, even nebo triangle.

## precondition.samples-within-a-million-steps

samples je 1 až 4096 čísel, žádné dál než milion kroků.

## precondition.two-numbers-a-sample

uniforms má pro každý vzorek dvě čísla od 0 do necelé 1.

## property.noise-from-its-numbers

každý vzorek má šum, který dávají jeho dvě čísla a druh ditheru

## property.nearest-level

žádná úroveň neleží vzorku se šumem blíž než ta zvolená, uprostřed mezi dvěma je to ta horní a hodnota i chyba k ní patří

## property.errors-averaged

mean je průměr chyb a power průměr jejich čtverců

## formal.scope

Lean dokazuje pro vlastní model celého běhu nad zlomky, že každý vzorek dostane úroveň, která je od něj i s jeho šumem nejvýš půl kroku, uprostřed tu horní; že bez ditheru má vzorek do půl kroku od nuly za chybu sám sebe s opačným znaménkem; a pro náhodná čísla rozložená rovnoměrně do středů stejných dílů kroku a vzorek kdekoli, že s rovnoměrným ditherem je průměrná chyba menší než jeden díl, kdežto výkon se řídí vzorkem; že s trojúhelníkovým ditherem nad lichým počtem m dílů je průměrná chyba nejvýš půl dílu a výkon leží mezi čtvrtinou čtverce kroku a čtvrtinou bez 1/(4 m²); a že každý referenční případ má uvedené úrovně a oba průměry. Nic nedokazuje přechod od rovnoměrně rozložených čísel k náhodným, že se vyšší mocniny chyby signálem řídí dál, cokoli o zaokrouhlování desetinných čísel ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 4096 hodnot, žádná dál než milion kroků

## param.step

výška jednoho kroku, od 1e-9 do 1e6

## param.kind

co se přidá před zaokrouhlením: none, even nebo triangle

## param.uniforms

dvě čísla od 0 do necelé 1 na každý vzorek

## motivation

Zvuk se zaokrouhlí na celé kroky a co je nižší než půl kroku, je ztracené. Přidej předtím správný šum a zůstane to
tam, v šumění, které o zvuku už nic neví.

## steps

1. Vylosuj dvě náhodná čísla od nuly do jedné.
2. Sečti je a jednu odečti: šum od kroku dolů po krok nahoru, nejčastěji blízko nuly.
3. Přidej šum ke vzorku počítanému v krocích.
4. Zaokrouhli na nejbližší úroveň.

```math
d = u_1 + u_2 - 1, \qquad y = \Delta \left\lfloor \frac{x}{\Delta} + d + \frac{1}{2} \right\rfloor
```

Šum d je součet dvou náhodných čísel minus jedna. Vzorek x se počítá v krocích velikosti Δ, dostane šum
a jde na nejbližší úroveň.

## complexity-interpretation

Dvě náhodná čísla, součet a jedno zaokrouhlení na vzorek a vůbec žádná paměť. Nejdražší jsou ta náhodná čísla.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/tpdf-dither) a spusť požadavek níže: čtvrtina
kroku, čtyřikrát, se čtyřmi rovnoměrně rozloženými čísly. Jeden ze čtyř jde nahoru, takže průměr sedí. Nastav
`kind` na none a všechny čtyři jdou dolů.

```json input
{"samples":[0.25,0.25,0.25,0.25],"step":1,"kind":"even","uniforms":[0.125,0,0.375,0,0.625,0,0.875,0]}
```

## teaching

Na dvou kostkách padne nejčastěji sedm a málokdy dvě nebo dvanáct; to je ten trojúhelník. Ať třída zaokrouhlí 2,3
na celá čísla, každý po přičtení vlastního čísla z klobouku od minus poloviny do poloviny. Průměr třídy vyjde
blízko 2,3, i když to nikdo nenapsal.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se šumem, úrovní, hodnotou a chybou, takže nic nezávisí na
barvě. Posuvník kroků prochází vzorky šipkami.

## objective.error-follows

Vysvětlit, proč se chyba prostého zaokrouhlení řídí signálem.

## objective.even-mends

Říct, co rovnoměrný dither napraví a co nechá.

## objective.price-and-gain

Říct, co trojúhelníkový dither stojí na výkonu a co se za to získá.

## misconception.not-hidden

Dither chybu neschovává pod šum; mění chybu samu, takže v jejím průměru nezbude ze signálu nic.

## misconception.not-in-every-respect

Chyba není na signálu nezávislá ve všem; nezávislý je jen její průměr a výkon.

## misconception.before-rounding

Šum se musí přidat před zaokrouhlením; přidaný až po něm nenapraví nic.
