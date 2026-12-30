---
schema: algoglyph.i18n/v1
id: butterworth-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:54d7b142fa940fb1"
  summary: "sha256:d10842e379e8c733"
  explanation: "sha256:302f223a33ad3b2a"
  complexity: "sha256:d0a8909ff86450e0"
  exercise.same-damping: "sha256:a88e5d569011f29b"
  exercise.check-lies: "sha256:fa7161a4f7d7ecc0"
  precondition.samples-to-filter: "sha256:7fff32545446db69"
  precondition.cutoff-below-half-the-rate: "sha256:df7a80ce716d0638"
  precondition.one-to-eight-poles: "sha256:c46fae3ea206b904"
  property.maximally-flat: "sha256:b4dd35353d23f8cb"
  property.poles-from-the-circle: "sha256:aee95c8908600308"
  property.signal-obeys-the-whole-filter: "sha256:37f1da93d132b700"
  formal.scope: "sha256:884d7859cf29f04e"
  param.cutoff: "sha256:473626f6f89ccbe3"
  param.highpass: "sha256:9c768d0ee4819707"
  param.order: "sha256:10844936b9c5c4eb"
  param.sample_rate: "sha256:ef63bdf555e43d96"
  param.samples: "sha256:640aec9c6ae7bd69"
  motivation: "sha256:cf318b07e6bf3a33"
  steps: "sha256:e111c360802efaf3"
  complexity-interpretation: "sha256:843f64234dc03738"
  experiment: "sha256:5ca8e3661d7462e6"
  teaching: "sha256:0b2a65b37d13feb3"
  accessibility: "sha256:8c676efc79887ac2"
  objective.poles-and-flatness: "sha256:1137786f0f3ae39c"
  objective.sections-of-two: "sha256:51a2c55162f77158"
  objective.cost-in-time: "sha256:7f125d3daa221c03"
  misconception.cutoff-is-the-start: "sha256:79dacd590f87d698"
  misconception.higher-is-better: "sha256:73b59f002488939e"
  misconception.two-twos-are-four: "sha256:88594ee8c05abaf7"
---

## title

Butterworthův filtr

## summary

Dolní nebo horní propust, jejíž zesílení zůstává tak rovné, jak řád dovolí, a klesá bez zvlnění.

## explanation

Zesílení na frekvenci w, je-li mezní frekvence 1, je 1/√(1 + w^(2·`order`)): rovné u nuly, √½ na mezní frekvenci pro každý řád a za ní tím strmější, čím je řád vyšší. Póly leží rovnoměrně na půlce kružnice. Dva, které se zrcadlí, tvoří sekci druhého řádu s tlumením 2·sin(π(2k + 1)/(2·`order`)); z lichého řádu zbude jedna prvního řádu. Bilineární transformace udělá z každé rovnici mezi vzorky a ohne frekvence tak, že polovina vzorkovací frekvence stojí za nekonečno; mezní frekvence vzatá jako tan(π·`cutoff`/`sample_rate`) ji vrátí tam, kde byla žádaná. `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. Signál prochází jednou sekcí po druhé. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

## complexity

O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech

## exercise.same-damping

Dej oběma sekcím filtru čtvrtého řádu tlumení druhého řádu, spusť ho a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zesílení na mezní frekvenci klesne na polovinu tam, kde má být odmocnina z poloviny.

## exercise.check-lies

První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-filter

samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.

## precondition.cutoff-below-half-the-rate

sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.

## precondition.one-to-eight-poles

order je celé číslo od 1 do 8.

## property.maximally-flat

čtverec zesílení je na každé zkoušené frekvenci 1 / (1 + w^(2 řád)), w měřeno od mezní frekvence

## property.poles-from-the-circle

součin sekcí dá mnohočleny pólů na kružnici, nejtlumenější sekce je první

## property.signal-obeys-the-whole-filter

hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## formal.scope

Lean dokazuje pro vlastní model návrhu a smyčky skriptu nad libovolným uspořádaným tělesem, že pro každý řád n, u dolní i horní propusti, navržený řetězec vydělí druhou mocninu síly tónu číslem 1 + w^(2n), kde w je tangens polovičního úhlu tónu děleno mezní frekvencí, u horní propusti obráceně, takže na mezní frekvenci zbude polovina výkonu; že každý pól každé sekce návrhu leží uvnitř jednotkové kružnice; že tón vynásobený číslem, které pro něj dávají oba polynomy sekce, splňuje její rovnici; že konstanta, která ze sekce dolní propusti vyjde jako konstanta, vyjde beze změny; že smyčka, která vede vzorek po vzorku všemi sekcemi v transponovaném tvaru, dává totéž co rovnice jednotlivých sekcí použité po řadě na celý signál; že rovnici splňuje jen výstup a že výstupy vážených součtů jsou vážené součty výstupů; a že filtry řádu jedna a tři v referenčních případech dávají přesně uvedené zlomky. Siny jsou parametr s jednou uvedenou vlastností: otočení, ke kterému patří, má velikost jedna, míří vzhůru, ve všech mocninách nižších než n-tá se kloní doprava a v n-té stojí svisle. Nic nedokazuje, že skutečný sinus tuto vlastnost má, že číslo mezní frekvence je tangens, že se výstup tónu, který začíná prvním vzorkem, blíží ustálenému, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v rozsahu ±1e6

## param.sample_rate

vzorků za sekundu, 1 až 1e7

## param.cutoff

kde je zesílení odmocnina z poloviny, od 0,001 do 0,499 vzorkovací frekvence

## param.order

počet pólů, 1 až 8: každý 6 dB na oktávu

## param.highpass

true nechá to, co leží nad mezní frekvencí, false to, co pod ní

## motivation

Každý, kdo měří nebo nahrává, chce zahodit, co leží nad nějakou frekvencí, a zbytek nechat, jak byl. Většina
jednoduchých filtrů zabarví i to, co nechají. Tenhle to nechá tak rovné, jak jeho počet pólů dovolí, a
proto je v tolika přístrojích výchozí.

```math
\lvert H(f) \rvert = \frac{1}{\sqrt{1 + \left( \dfrac{\tan(\pi f / f_s)}{\tan(\pi f_c / f_s)} \right)^{2n}}}
```

Zesílení na kmitočtu f je jedna lomeno odmocnina z jedné plus mocnina. Podíl obou tangent je pod mezním
kmitočtem malý a na něm je 1, takže zesílení je tam odmocnina z poloviny pro každý řád n.

## steps

1. Převeď mezní frekvenci na tangens `k` jejího úhlu, aby ji transformace vrátila na místo.
2. Pro lichý `order` udělej sekci s jedním pólem.
3. Pro každou dvojici pólů vezmi tlumení z jejího úhlu na kružnici a udělej sekci se dvěma.
4. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

```math
k = \tan \frac{\pi f_c}{f_s}, \qquad \delta_i = 2 \sin \frac{\pi (2i + 1)}{2n}
```

Zde k je tangens úhlu mezního kmitočtu a δ je tlumení dvojice pólů číslo i, vzaté z jejího úhlu
na kružnici.

```math
y_t = b_0 x_t + b_1 x_{t-1} + b_2 x_{t-2} - a_1 y_{t-1} - a_2 y_{t-2}
```

Každý výstup sekce tvoří poslední tři vstupy a poslední dva výstupy, každý vynásobený svým koeficientem.

## complexity-interpretation

Sekce stojí pět násobení na vzorek, ať je mezní frekvence jakákoli. Osm pólů jich potřebuje dvacet; filtr bez
zpětné vazby stejně strmý by potřeboval sto i víc.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/butterworth-filter) a spusť požadavek
níže, jediné lupnutí jedním pólem na čtvrtině vzorkovací frekvence. `value` je polovina, znovu polovina a
pak nic. Změň `order` na 3 a lupnutí doznívá se střídavým znaménkem.

```json input
{"samples":[1,0,0,0,0,0],"sample_rate":48000,"cutoff":12000,"order":1,"highpass":false}
```

## teaching

Vynásobte na papíře velikosti dvou sekcí čtvrtého řádu, když čtverce tlumení dají v součtu 4 a v součinu 2,
a sledujte, jak prostřední mocniny zmizí. Soubor v Leanu má týž krok jako `flat_four`. Pak ať třída hádá,
co dají na mezní frekvenci dva filtry druhého řádu za sebou, a spusťte první rozbité cvičení.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.poles-and-flatness

Vysvětlit, proč rovnoměrně rozložené póly dají zesílení bez zvlnění.

## objective.sections-of-two

Rozdělit filtr libovolného řádu na sekce o dvou pólech a říct, proč se to dělá.

## objective.cost-in-time

Předvídat, co strmější hrana stojí v čase.

## misconception.cutoff-is-the-start

Mezní frekvence není místo, kde filtr začíná působit; výkon je tam už poloviční, ať je řád jakýkoli.

## misconception.higher-is-better

Vyšší řád není prostě lepší; déle zvoní a na hraně víc překmitne.

## misconception.two-twos-are-four

Dva filtry druhého řádu za sebou nejsou jeden čtvrtého; tlumení se liší.
