---
schema: algoglyph.i18n/v1
id: digital-pll
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:5b339940d6c819d9"
  summary: "sha256:1e437099dd1e6514"
  explanation: "sha256:33803d56dc124e6f"
  complexity: "sha256:7739015afcf677e7"
  exercise.one-gain-only: "sha256:67e55fd2ac585bd6"
  exercise.check-lies: "sha256:5c0bcc0bd880197f"
  precondition.tone-in-pairs: "sha256:e6d0c438c16cc041"
  precondition.gains-that-hold: "sha256:87807f76ef781368"
  precondition.start-within-the-band: "sha256:a9fa5418dd5ea4be"
  property.errors-are-the-angle-left: "sha256:71de5fbb0378a0c9"
  property.phases-follow-the-gains: "sha256:da9943c9358463f4"
  property.frequency-is-the-sum-of-errors: "sha256:d104192a323f08de"
  property.damping-and-settling: "sha256:946c266cc175a5b3"
  formal.scope: "sha256:3d783c42f8b8d28c"
  param.i: "sha256:2159ef2553891bed"
  param.ki: "sha256:0244c7561e038027"
  param.kp: "sha256:d9193ea4142d2aea"
  param.q: "sha256:a972f5f7f45d8522"
  param.sample_rate: "sha256:f96f4c9d0b0cd276"
  param.start: "sha256:5b02bb588d50f2f3"
  motivation: "sha256:75afc2378a42243d"
  steps: "sha256:fd9d0e64832c1495"
  complexity-interpretation: "sha256:2f43e7a3539969e4"
  experiment: "sha256:ba0110e0fe835a4a"
  teaching: "sha256:35ce0fb126f90800"
  accessibility: "sha256:6c4d5e1fa5303909"
  objective.two-corrections: "sha256:1b30e46a763902c6"
  objective.fast-or-calm: "sha256:0534a2d7914ac99a"
  objective.read-the-damping: "sha256:60fcfb71e19e6b5e"
  misconception.offset-leaves-error: "sha256:6847f6dbc18c9259"
  misconception.larger-gain: "sha256:a2e47ae4dbb875bc"
  misconception.error-shrinks: "sha256:d872038260b412aa"
---

## title

Digitální fázový závěs

## summary

Oscilátor, který se sám zamkne na tón: porovná svou fázi s fází každého vzorku, o část rozdílu se pootočí a o menší část změní svou frekvenci.

## explanation

Vzorek (`i`, `q`) se otočí zpět o fázi oscilátoru a úhel, který zbude, je chyba v otáčkách od −1/2 do 1/2. Oscilátor se pak posune o svou frekvenci a o `kp` krát chybu a sama frekvence vzroste o `ki` krát chybu. První oprava odstraní chybu fáze, druhá chybu frekvence: tón stálé frekvence skončí bez jakékoli chyby. Smyčka je stabilní pro `ki` nad 0, `kp` pod 2 a 2·`kp` + `ki` pod 4; `damping` = `kp`/(2·√`ki`) říká, jestli se cestou rozkývá: stane se to pod 1 − √`ki`/2. `frequency` je, co našla, v Hz, a `settled`, kolik posledních vzorků mělo chybu do setiny otáčky. `steps` drží fázi, chybu a frekvenci při každém vzorku před jeho opravou. Vzorek nulové délky nemá úhel a nic neopravuje.

## complexity

O(1) na vzorek, jeden sinus a kosinus, jeden arkus tangens a několik násobení, a dvě čísla uchovaná mezi vzorky

## exercise.one-gain-only

Vyndej opravu frekvence, jako by stačilo otáčet fázi za tónem, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Chyba se ustálí na konstantě a nuly nikdy nedosáhne.

## exercise.check-lies

Stejná smyčka s jedním ziskem a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.tone-in-pairs

i a q jsou stejně dlouhé a drží 1 až 512 čísel v mezích ±1e6.

## precondition.gains-that-hold

kp je nad 0 a pod 2, ki nad 0 a 2·kp + ki pod 4.

## precondition.start-within-the-band

sample_rate je číslo od 1 do 1e9 a start leží na obě strany nejvýše v jeho polovině.

## property.errors-are-the-angle-left

na každý vzorek připadá jeden krok, v pořadí, a jeho chyba je úhel vzorku bez fáze oscilátoru, kratší cestou kolem

## property.phases-follow-the-gains

fáze i frekvence při každém vzorku jsou ty, které má smyčka běžící jen na úhlech od hostitele

## property.frequency-is-the-sum-of-errors

nalezená frekvence je start a k němu ki krát součet všech chyb

## property.damping-and-settling

tlumení je kp děleno dvojnásobkem odmocniny z ki a settled počítá poslední vzorky, jejichž chyba je do setiny otáčky

## formal.scope

Lean dokazuje pro vlastní model v přesných zlomcích, kde vzorek zastupuje úhel, pod kterým stojí: že ať přijdou jakékoli vzorky, fáze zůstane v mezích půl otáčky, každá chyba také, a frekvence je počáteční frekvence plus druhý zisk krát součet chyb; že vzorky nulové délky nechají frekvenci být; že počet ustálených vzorků je délka poslední řady chyb do setiny otáčky; že s každou dvojicí zisků, kterou skript přijme, dovede rekurze bez přetékání chybu ustáleného tónu k nule a frekvenci k frekvenci tónu z jakéhokoli začátku, přičemž druhá mocnina chyby klesá s každým vzorkem aspoň o pevný podíl; že smyčka s přetékáním dělá totéž z každého začátku, jehož první dvě chyby jsou dost malé, a mez je uvedena; že jediný stav v klidu je nulová chyba při frekvenci tónu; že oba zisky rovné 1 odstraní každou chybu za dva vzorky; a že každý referenční případ má přesně uvedenou poslední chybu a frekvenci, kterou smyčka v tom vzorku drží před opravou. Nic nedokazuje, že smyčka chytí tón z větší dálky, že sinus, kosinus a arkus tangens skriptu dají ten úhel, cokoli o šumu nebo zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.i

soufázová složka každého vzorku, 1 až 512 hodnot v mezích ±1e6

## param.q

kvadraturní složka, jedna hodnota ke každé soufázové

## param.sample_rate

vzorků za sekundu

## param.kp

kolik z chyby vezme najednou fáze

## param.ki

kolik z chyby vezme frekvence

## param.start

frekvence oscilátoru na začátku, v Hz, nejvýše polovina vzorkovací frekvence na obě strany

## motivation

Stereofonní stanice ukrývá mezi vším, co vysílá, tichý tón na 19 kHz. Přijímač musí v každém okamžiku
znát jeho fázi, protože rozdíl levého a pravého kanálu jede na dvojnásobku jeho frekvence a přečíst ho
lze jen nosnou, která jde s ním v kroku. Tón jen odfiltrovat nestačí: třásl by jím šum. Smyčka, která
drží v kroku vlastní oscilátor, šum zprůměruje a krátkou mezeru překlene.

## steps

1. Otoč vzorek zpět o fázi oscilátoru; úhel, který zbude, je `error` v otáčkách.
2. Nech frekvenci vzít jeho díl `ki`.
3. Posuň fázi o frekvenci a pootoč ji o díl `kp` té chyby.
4. Drž fázi do půl otáčky od nuly.
5. Po posledním vzorku přečti nalezenou `frequency` a kolik vzorků už je smyčka ustálená (`settled`).

```math
f_n = f_{n-1} + k_i e_n, \qquad \varphi_{n+1} = \varphi_n + f_n + k_p e_n
```

Frekvence f vezme z chyby e díl `ki`. Fáze φ se pak posune o novou frekvenci a o díl `kp` téže chyby.

## complexity-interpretation

Vzorek stojí sinus, kosinus a arkus tangens, které přijímač bere z tabulky nebo krátké řady, a drží se
dvě čísla. Drahá není aritmetika, ale pořadí: smyčku nejde rozdělit na bloky běžící vedle sebe, protože
každý vzorek se otáčí o to, co našel předchozí.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/digital-pll) a spusť požadavek níže,
čtvrt otáčky na vzorek a oba zisky rovné 1. První `error` je čtvrt otáčky, poslední jsou nulové. Pak
nastav `ki` na 0.1 a sleduj, o kolik déle chyba mizí.

```json input
{"i":[1,0,-1,0,1,0,-1,0],"q":[0,1,0,-1,0,1,0,-1],"sample_rate":8000,"kp":1,"ki":1,"start":0}
```

## teaching

Přirovnej smyčku k chůzi vedle kamaráda: srovnat místo je první oprava, srovnat krok druhá. Zeptej se, co
se stane s někým, kdo srovnává jen místo; rozbité cvičení je právě ten chodec, pořád stejně pozadu. Pak
nech studenty hledat nejvzdálenější tón, který smyčka ještě chytí. Řekni nahlas, že soubor v Leanu
dokazuje, jak se smyčka chová blízko zamčení, ne že se tam dostane.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s fází, chybou a frekvencí, takže přiblížení se čte
jako zmenšující se čísla. `frequency`, `damping` a `settled` jsou jednotlivé hodnoty, které čtečka
obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## objective.two-corrections

Vysvětlit, proč smyčka s jednou opravou za tónem jiné frekvence zůstává pozadu a se dvěma ne.

## objective.fast-or-calm

Zvolit vlastní frekvenci smyčky mezi rychlým chycením a klidnou fází.

## objective.read-the-damping

Poznat z tlumení, jestli smyčka přestřelí.

## misconception.offset-leaves-error

Stálý rozdíl frekvence v této smyčce nenechá žádnou chybu fáze; druhý zisk chybu sčítá, dokud nějaká zbývá.

## misconception.larger-gain

Větší zisk není lepší smyčka; chytí rychleji a pustí do fáze víc šumu.

## misconception.error-shrinks

Chyba se zdaleka prostě nezmenšuje; přetéká kolem kruhu a smyčka nejdřív proklouzne o celé otáčky.
