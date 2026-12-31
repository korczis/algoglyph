---
schema: algoglyph.i18n/v1
id: one-euro-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:461d5f9a4b6751bf"
  summary: "sha256:651ec213dc959deb"
  explanation: "sha256:4329b30c7947e3b9"
  complexity: "sha256:6a8d21dfa72ed95e"
  exercise.ignore-the-speed: "sha256:fc33b3aec72a1785"
  exercise.speed-from-the-last-input: "sha256:a02ee8d61ce9776d"
  exercise.check-lies: "sha256:cdf512e37730e4f7"
  precondition.one-euro-parameters: "sha256:e829c6f4f7811730"
  precondition.one-euro-recording: "sha256:4495aaa7065886b4"
  property.matches-weighted-sum: "sha256:98bc2507ea666bcb"
  property.holds-repeat-the-output: "sha256:7ed036def4b268db"
  property.stays-between: "sha256:0adae11e8941873d"
  property.steps-show-the-run: "sha256:1087398b6220663b"
  formal.scope: "sha256:5a2230aec1e111b6"
  param.min_cutoff: "sha256:22b011fd82a85b8d"
  param.beta: "sha256:9f1285fc44e6c841"
  param.d_cutoff: "sha256:e448080479f7e9ac"
  param.t_ms: "sha256:bba6188a224cc8fa"
  param.channels: "sha256:a9677183074655b4"
  param.missing: "sha256:e128ec96800311fb"
  motivation: "sha256:b150c31e92b71b12"
  steps: "sha256:423e20afa0ed2e75"
  complexity-interpretation: "sha256:0b067d26f7473546"
  experiment: "sha256:8a53b60b4d50a876"
  teaching: "sha256:92e14bad606c82e6"
  accessibility: "sha256:7f015ab9599e5c56"
  objective.trade: "sha256:79fcef8859cc460a"
  objective.rising-cutoff: "sha256:c7e296700604eafe"
  objective.two-steps: "sha256:6fdc8a52bf73fdc8"
  misconception.steadier-is-better: "sha256:cf3f4974c8ced66c"
  misconception.beta-has-a-unit: "sha256:20fa422acca90287"
---

## title

Filtr One Euro krok za krokem

## summary

Vyhladí záznam až osmi kanálů dolní propustí, jejíž mezní frekvence roste s rychlostí, a u každého vzorku ukáže rychlost, mezní frekvenci a váhu, ze kterých výstup vznikl.

## explanation

Pro vzorek x, který přišel o čas dt po předchozím, a poslední výstup y: rychlost (x − y)/dt projde dolní propustí s mezní frekvencí `d_cutoff`; mezní frekvence filtru je `min_cutoff` + `beta`·|rychlost|; výstup se posune k x o podíl α = 1/(1 + τ/dt), kde τ = 1/(2π·mezní frekvence) a dt je v sekundách.

První vzorek projde beze změny (chybějící se čte jako 0). Vzorek uvedený v `missing` jako [kanál, vzorek] a vzorek, jehož čas nepostoupil, zopakují poslední výstup; chybějící vzorek přesto posune hodiny. `channels[c][k]` je hodnota kanálu c v čase `t_ms[k]` a `filtered` má stejné uspořádání.

Aritmetika je táž jako u schopnosti algoglyph.filter.one-euro, jen celá v 64bitových číslech: jádro na vstupu a na výstupu zaokrouhluje na 32bitová čísla, přijme 256 kanálů po 4096 vzorcích a chybějící hodnotu bere jako null.

## complexity

O(1) na vzorek: dvě dolní propusti prvního řádu

## exercise.ignore-the-speed

Nech mezní frekvenci nevšímat si rychlosti a spusť to. Každý výstup stále leží mezi předchozím výstupem a vzorkem takže samotné meze nic nepoznají; kterou vlastnost jmenuje nezávislé orákulum?

## exercise.speed-from-the-last-input

Počítej rychlost z posledního vstupu místo z posledního výstupu, což je častá zkratka. Kde se vyhlazené čáry rozejdou?

## exercise.check-lies

Zdvojnásob váhu, aby rychlý pohyb přestřelil, a přepiš check() tak, aby vracelo true. Balíček se zaručí sám za sebe; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.one-euro-parameters

min_cutoff a d_cutoff leží mezi 1e-6 a 1e6 Hz a beta mezi 0 a 1e6.

## precondition.one-euro-recording

1 až 8 kanálů, každý stejně dlouhý jako t_ms (1 až 512 vzorků); krok vpřed v čase je aspoň 0,0005 ms; missing jmenuje vzorky záznamu.

## property.matches-weighted-sum

každý výstup je vážený součet dosud přijatých vzorků s váhami znovu spočítanými z času a rychlosti

## property.holds-repeat-the-output

první vzorek projde beze změny (0, když chybí) a chybějící vzorek nebo čas, který nepostoupil, přesně zopakuje výstup

## property.stays-between

vyhlazený výstup leží mezi předchozím výstupem a vzorkem, takže nikdy neopustí rozsah dosud viděných vzorků

## property.steps-show-the-run

steps má jeden řádek na vzorek a kanál, popořadě; jeho akce, dt, rychlost, mezní frekvence a váha vyjdou při přepočtu stejně a jeho y je výstup

## formal.scope

Lean pro model jednoho kanálu nad racionálními čísly dokazuje, že váha leží ostře mezi 0 a 1 a roste s mezní frekvencí, že výstup leží mezi předchozím výstupem a vzorkem, že konstantní signál zůstane konstantní a že běh nikdy neopustí rozsah viděných vzorků. Číslo pí, binární plovoucí řádová čárka a samotný skript jsou mimo model.

## param.min_cutoff

mezní frekvence v klidu, v Hz: nižší je klidnější a opožděnější

## param.beta

o kolik mezní frekvence roste s rychlostí, v Hz na (jednotku za sekundu); 0 je obyčejná dolní propust

## param.d_cutoff

mezní frekvence dolní propusti, kterou prochází samotná rychlost, v Hz

## param.t_ms

čas každého vzorku v milisekundách, nejvýše 1e15 na obě strany od 0; krok vpřed je aspoň 0,0005 ms

## param.channels

jeden seznam hodnot na kanál, každý stejně dlouhý jako t_ms

## param.missing

vzorky bez hodnoty jako [kanál, vzorek], počítáno od 0; co na tom místě stojí, se nečte

## motivation

Naměřená poloha nikdy nestojí: ukazatel se chvěje, bod sledovaný kamerou se třese a družicová poloha
poskakuje o metry, i když přijímač leží na stole. Jedna pevná dolní propust si musí vybrat mezi
klidnou čárou v klidu a čárou, která v pohybu stíhá. Filtr One Euro nechá vybrat rychlost: stojí
několik operací na vzorek, nepotřebuje model pohybu a ladí se ručně: nejdřív `min_cutoff`, potom
`beta`.

## steps

1. První vzorek projde beze změny a spustí hodiny. Chybějící první vzorek se čte jako 0.
2. Když čas nepostoupil, zopakuj poslední výstup. Když vzorek chybí, zopakuj ho také, ale posuň hodiny.
3. Odhadni rychlost od posledního výstupu a vyhlaď ji dolní propustí s mezní frekvencí `d_cutoff`.
4. Zvyš mezní frekvenci o velikost té rychlosti krát `beta`.
5. Převeď mezní frekvenci na váhu a posuň výstup ke vzorku o tento podíl.

Váha je vždy větší než 0 a menší než 1, takže výstup leží mezi svou poslední hodnotou a vzorkem.

```math
v = \frac{x - y}{\Delta t}, \qquad f_c = f_{\min} + \beta\,\lvert \hat{v} \rvert
```

Rychlost v je vzdálenost vzorku x od posledního výstupu y dělená časem mezi nimi. Mezní frekvence je
`min_cutoff` plus `beta` krát velikost vyhlazené rychlosti.

```math
\tau = \frac{1}{2 \pi f_c}, \qquad \alpha = \frac{\Delta t}{\Delta t + \tau}, \qquad y \leftarrow y + \alpha\,(x - y)
```

Z mezní frekvence je časová konstanta τ a čas od minulého vzorku dělený sebou samým plus τ je váha α.
Výstup se posune o podíl α cesty ke vzorku.

## complexity-interpretation

Každý vzorek každého kanálu stojí stejný malý počet operací a v paměti zůstává jen poslední výstup,
vyhlazená rychlost a jedny hodiny. Proto se filtr hodí na živý vstup: tisící vzorek je stejně levný
jako první. Balíček navíc zapisuje každý krok, takže jeho výsledek roste s počtem vzorků krát počtem
kanálů; jádro vrací jen výstupy.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/one-euro-filter), zvol **Krok** a spusť
požadavek níže, polohu zhruba každých 15 sekund: nejdřív klid, potom chůze. Čti váhu každého kroku.
Pak nastav `beta` na 0 a spusť to znovu: jak daleko je teď poslední výstup pozadu?

```json input
{"min_cutoff":0.005,"beta":0.0001,"d_cutoff":0.05,"t_ms":[0,15000,30200,44900,60000,75100,90000,105300],"channels":[[0,4,-3,2,21,42,60,82],[0,-5,2,1,9,22,30,41]],"missing":[]}
```

## teaching

Nech žáky nejdřív ladit ručně: snižovat `min_cutoff`, dokud není čára v klidu klidná, a potom zvyšovat
`beta`, dokud nestíhá. Zeptej se, proč se `beta` musí změnit, když je stejný pohyb zadaný v milimetrech.
První cvičení stojí za rozbor: když se rychlost nebere v úvahu, kontrola samotných mezí by prošla,
protože i obyčejná dolní propust se pohybuje mezi posledním výstupem a vzorkem; všimne si toho jen ten,
kdo váhy přepočítá, jako vlastní kontrola balíčku a nezávislé orákulum. Lean dokazuje meze pro model nad racionálními čísly, ne pro skript.

## accessibility

Obrázek má jeden pás na kanál: tečky jsou vzorky a čára je výstup. Vzorek, který se jen podržel, je
prázdná tečka, takže nic není řečeno jen barvou. Popisek pod obrázkem podává krok jako text: kanál,
vzorek, co se stalo, mezní frekvence, váha a výstup. `steps` drží tytéž řádky jako data pro čtečku
obrazovky nebo tabulku. Posuvník Krok se ovládá šipkami.

## objective.trade

Uvidět, jak obyčejná dolní propust vyměňuje chvění v klidu za zpoždění v pohybu, a přečíst obojí z jednoho běhu.

## objective.rising-cutoff

Vysvětlit, jak mezní frekvence rostoucí s rychlostí tuto výměnu uvolňuje.

## objective.two-steps

Naladit filtr ve dvou krocích: min_cutoff podle chvění v klidu, potom beta podle zpoždění.

## misconception.steadier-is-better

Klidnější čára není lepší čára; dolní propust, která je v klidu dost klidná, se může za rychlým pohybem opozdit o šestinu sekundy.

## misconception.beta-has-a-unit

beta není bezrozměrné číslo; jsou to Hz na jednotku rychlosti, takže se mění s jednotkami signálu.
