---
schema: algoglyph.i18n/v1
id: lms-adaptive-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:c2a2cfe369e54ae5"
  summary: "sha256:433fc723058c9dcc"
  explanation: "sha256:91fdf72fac88097f"
  complexity: "sha256:4fa749e7f10561ed"
  exercise.wrong-way: "sha256:47412c7ade6a099c"
  exercise.check-lies: "sha256:37cb300bc0967ae9"
  precondition.samples-and-wanted: "sha256:5b560ec683c98b70"
  precondition.taps-and-rate: "sha256:45f11f17c5cd509a"
  property.errors-from-the-errors-before: "sha256:f7d0f3b12db2e0d7"
  property.weights-from-the-errors: "sha256:b8881632b75beb28"
  formal.scope: "sha256:43e1de1fb709aec7"
  param.normalised: "sha256:8de81397b65e411e"
  param.rate: "sha256:7abcd27657750b36"
  param.samples: "sha256:f08168610da8c108"
  param.taps: "sha256:5c07a3a23b63429e"
  param.wanted: "sha256:f7d9bcc88838f295"
  motivation: "sha256:c8073e9c7a384269"
  steps: "sha256:175ca893e168821e"
  complexity-interpretation: "sha256:c750f1d39b29f464"
  experiment: "sha256:a376d1701963951e"
  teaching: "sha256:aeef3e550a8be1e0"
  accessibility: "sha256:439e307241239246"
  objective.which-way: "sha256:6c6489edbc9dba4c"
  objective.choose-a-rate: "sha256:34ad749b7e2ff3c8"
  objective.running-away: "sha256:18435d86e2774665"
  misconception.error-to-nothing: "sha256:e48c7198749b8e65"
  misconception.more-weights: "sha256:af1c98c9fcbaefd1"
  misconception.knows-the-path: "sha256:999493af9e8a592c"
---

## title

Adaptivní filtr LMS

## summary

Filtr, který si váhy najde sám: po každém vzorku je posune kousek k menší chybě.

## explanation

Filtr drží posledních `taps` vzorků, nejnovější první, a odpovídá jejich váženým součtem `guess`. Žádaná hodnota pak ukáže, o kolik to bylo špatně. Každá váha se posune o `rate` krát chyba krát vzorek, u kterého stála: vzorku, který byl velký a odpověď svedl, se příště věří méně. Všechny váhy začínají na 0. Je-li žádaný signál ozvěna nebo brum vzniklý ze vstupu, stanou se váhy cestou, kterou prošel, a chyba tím, co po jeho odečtení zbude. S `normalised` se krok dělí výkonem držených vzorků, takže hlasitý vstup váhami nehází; `rate` pak může být od 0 do 2 pro jakýkoli signál. `steps` drží odhad, chybu a výkon pro každý vzorek, `weights` váhy na konci.

## complexity

O(n · t) pro n vzorků a t vah

## exercise.wrong-way

Posouvej váhy opačně, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Chyba s každým vzorkem roste.

## exercise.check-lies

Nech všechny váhy učit se jen z nejnovějšího vzorku a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-and-wanted

samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000.

## precondition.taps-and-rate

taps je celé číslo od 1 do 32, rate od 0 do 2, normalised true nebo false.

## property.errors-from-the-errors-before

každý odhad je to, co dají chyby před ním, a chyba je to, co chybí do žádané hodnoty

## property.weights-from-the-errors

poslední váhy jsou součet všech posunů

## formal.scope

Lean dokazuje pro vlastní model nad zlomky a pro prosté pravidlo, že hned znovu dotázaný filtr se mýlí o starou chybu krát jedna minus krok krát výkon, že když je žádaný signál sám takovým váženým součtem, klesne čtverec vzdálenosti k jeho vahám o krok krát dva minus krok krát výkon, krát čtverec chyby, že přes celý signál sama smyčka zmenší vzdálenost přesně o součet těchto hodnot, že proto nikdy neskončí dál, dokud je krok krát výkon nejvýš dva, a že každý referenční případ má uvedené chyby a poslední váhy. Nic nedokazuje, jak rychle váhy dorazí, co s nimi dělá šum, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

vstup, 1 až 2048 hodnot v rozsahu ±1000

## param.wanted

hodnota žádaná u každého vzorku, stejný počet, v rozsahu ±1000

## param.taps

kolik posledních vzorků se váží, 1 až 32

## param.rate

velikost kroku, 0 až 2; při příliš velkém váhy utečou

## param.normalised

zda se krok dělí výkonem držených vzorků

## motivation

Cesta od reproduktoru k mikrofonu, od antény k anténě, ze sítě do kabelu se pořád mění a nikdo ji nezapisuje.
Co jde dovnitř a co vychází, se obojí změřit dá. Filtr, který se učí jen z těch dvou, změně stačí.

## steps

1. Dej nový vzorek dopředu a nejstarší zahoď.
2. Odhadni: každá váha krát vzorek, u kterého stojí, všechno sečtené.
3. Chyba je žádaná hodnota minus odhad.
4. Posuň každou váhu o krok krát chyba krát její vzorek; normalizovaně ještě děleno výkonem vzorků.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n, \qquad w_i \leftarrow w_i + \mu\,e_n x_{n-i}
```

Odhad y je součet všech vah krát jejich vzorky; chyba e je žádaná hodnota d minus odhad. Každá váha se
pak posune o krok μ krát chyba krát její vzorek. Normalizovaně se μ dělí součtem čtverců držených
vzorků.

## complexity-interpretation

Na každou váhu jeden součin na odhad a jeden na učení, takže učení práci filtru zdvojnásobí a víc ne. Žádná
statistika signálu se nedrží a žádné rovnice se neřeší.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter) a spusť požadavek
níže. Každá žádaná hodnota je dvojnásobek vzorku plus vzorek před ním. První odhad je 0 a chyba 2; u posledního
vzorku je chyba 0,09. Nastav `rate` na 1 a filtr má od třetího vzorku pravdu. Nastav ho na 2 a poslední chyba
je 27: krok krát výkon přesáhl dvě.

```json input
{"samples":[1,0,-1,2,1,-1],"wanted":[2,1,-2,3,4,-1],"taps":2,"rate":0.25,"normalised":false}
```

## teaching

Začněte s jednou vahou a stálým vstupem, na papíře. Chyba se pokaždé zmenší týmž dílem. Ať třída najde krok,
při kterém zmizí hned, krok, při kterém jen mění znaménko, a co je za ním.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s odhadem, chybou a výkonem, a váhy jako seznam, takže
nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.which-way

Vysvětlit, proč chyba krát vzorek říká, kam posunout váhu toho vzorku.

## objective.choose-a-rate

Zvolit krok mezi pomalým učením a neklidným koncem.

## objective.running-away

Poznat z kroku a výkonu vstupu, kdy váhy utečou.

## misconception.error-to-nothing

Chyba nezmizí; co filtr vysvětlit neumí, zůstane a kroky k tomu přidají.

## misconception.more-weights

Víc vah není lépe; každá, která nemá co dělat, se přesto třese.

## misconception.knows-the-path

Filtr cestu znát nemusí; potřebuje hodnotu, se kterou svůj odhad porovná.
