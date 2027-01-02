---
schema: algoglyph.i18n/v1
id: nlms-adaptive-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:8b96abb6e41c5fbf"
  summary: "sha256:b81cda4df0725993"
  explanation: "sha256:a22ea8f19691a2cf"
  complexity: "sha256:4fa749e7f10561ed"
  exercise.forget-the-power: "sha256:2d6449e2e58ecda1"
  exercise.check-lies: "sha256:c2d518579ae7156a"
  precondition.as-many-wanted: "sha256:5b560ec683c98b70"
  precondition.taps-rate-and-small: "sha256:672d06eb1cf42378"
  property.one-equation-a-sample: "sha256:1fd6eb1b95a1faca"
  property.a-share-of-the-error-gone: "sha256:b3e3ec5a8826dad2"
  property.weights-of-all-moves: "sha256:b8881632b75beb28"
  formal.scope: "sha256:0fb1d0bdfedc5674"
  param.rate: "sha256:28e3802a8eb7f071"
  param.samples: "sha256:f08168610da8c108"
  param.small: "sha256:38ceedf2480db6b5"
  param.taps: "sha256:5c07a3a23b63429e"
  param.wanted: "sha256:f7d9bcc88838f295"
  motivation: "sha256:fc91dbfca067a992"
  steps: "sha256:ed58db483c0f8c4e"
  complexity-interpretation: "sha256:cd95940462b7bbe7"
  experiment: "sha256:27ea52d8603c61bc"
  teaching: "sha256:5b38d31beb750270"
  accessibility: "sha256:bf6e726e3508fa22"
  objective.loudness-out: "sha256:7061dac1b85a8aad"
  objective.share-of-the-error: "sha256:298e7cb108f52f37"
  objective.small-number: "sha256:2e8ea7e557a38976"
  misconception.changes-the-volume: "sha256:279eea0ab1427d16"
  misconception.above-one: "sha256:1e980340941c6806"
  misconception.any-signal: "sha256:3f329976ded39196"
---

## title

Normalizovaný LMS

## summary

Filtr LMS, jehož krok se dělí výkonem držených vzorků, takže se z šepotu učí stejně rychle jako z křiku.

## explanation

Filtr drží posledních `taps` vzorků, nejnovější první, a odhaduje jejich vážený součet `guess`. Chyba `error` je žádaná hodnota minus odhad a každá váha se posune podél vzorku, u kterého stála. Prosté pravidlo LMS posouvá o pevný krok krát chyba krát vzorek: dvakrát hlasitější signál pak posune váhy čtyřikrát dál, a co vyhovuje tichému, nechá je na hlasitém utéct. Tady se posun dělí `power`, součtem čtverců držených vzorků. Zbude podíl chyby, `rate`, a ten je pro každou hlasitost stejný: s hodnotou 1 by filtr měl u tohoto vzorku pravdu, s polovinou by se mýlil o polovinu méně. `after` je právě tato chyba, dotázaná znovu po posunu. `small` se přičítá k výkonu, aby pauza s trochou šumu váhami neházela; má ležet hluboko pod výkonem signálu. Váhy začínají na 0 a `weights` je drží na konci.

## complexity

O(n · t) pro n vzorků a t vah

## exercise.forget-the-power

Vynech dělení, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Signál je na prosté pravidlo desetkrát příliš hlasitý a chyba s každým vzorkem roste.

## exercise.check-lies

Děl jen nejnovějším vzorkem, ne všemi drženými, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.as-many-wanted

samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000.

## precondition.taps-rate-and-small

taps je celé číslo od 1 do 32, rate od 0 do 2, small od 0 do 1000.

## property.one-equation-a-sample

každá chyba dá s posuny vzorků před ní žádanou hodnotu

## property.a-share-of-the-error-gone

každému vzorku zbude při dotazu po jeho posunu jedna minus podíl z jeho chyby

## property.weights-of-all-moves

poslední váhy jsou součet všech posunů

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že nahrávka zesílená jakýmkoli násobkem kromě nuly, s malým číslem zvětšeným o jeho čtverec, skončí u stejných vah a každá chyba je větší právě o tento násobek, že hned znovu dotázaný filtr se mýlí o starou chybu krát jedna minus podíl, že podíl je roven kroku, když se žádné malé číslo nepřičítá, a nikdy neleží mimo rozsah od nuly do kroku, že když je žádaný signál sám takovým váženým součtem, žádný vzorek váhy od jeho vah nevzdálí při žádném kroku do dvou, ať je vzorek jakkoli hlasitý, a že každý referenční případ má uvedené chyby a poslední váhy. Nic nedokazuje, jak rychle váhy dorazí, co s nimi dělá šum, cokoli o zaokrouhlování nebo o výkonu, pod kterým skript váhy neposouvá, ani to, že skript v Rhai počítá tento model.

## param.samples

vstup, 1 až 2048 hodnot v rozsahu ±1000

## param.wanted

hodnota žádaná u každého vzorku, stejný počet, v rozsahu ±1000

## param.taps

kolik posledních vzorků se váží, 1 až 32

## param.rate

podíl chyby, který jeden posun odebere, 0 až 2; při 1 celá

## param.small

přičte se k výkonu před dělením, 0 až 1000

## motivation

Řeč mění výkon mezi šepotem a křikem tisíckrát a rádiový signál při pohybu přijímače mnohem víc. Pravidlo, jehož
rychlost na tom výkonu závisí, by se muselo pořád znovu ladit. Dělení výkonem, který si filtr sečte ze vzorků,
jež stejně drží, to ladění udělá.

## steps

1. Dej nový vzorek dopředu a nejstarší zahoď.
2. Odhadni: každá váha krát vzorek, u kterého stojí, všechno sečtené. Chyba je žádaná hodnota minus odhad.
3. Sečti čtverce držených vzorků a přičti malé číslo.
4. Posuň každou váhu o krok krát chyba krát její vzorek, děleno tím součtem.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n
```

Odhad y je součet všech vah krát jejich vzorky; chyba e je žádaná hodnota d minus odhad.

```math
w_i \leftarrow w_i + \frac{\mu\,e_n x_{n-i}}{\varepsilon + \sum_j x_{n-j}^2}
```

Každá váha se posune o krok μ krát chyba krát její vzorek, děleno malým číslem ε plus čtverci držených
vzorků.

## complexity-interpretation

Na každou váhu jeden součin na odhad, jeden na učení a jeden na výkon, a jediné dělení. Výkon se dá i držet od
vzorku ke vzorku, přičíst nejnovější čtverec a odečíst nejstarší; pak stačí součiny dva.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter) a spusť požadavek
níže. Podívej se na `error` a `after`: druhá je vždy polovina první, protože krok je polovina. Teď vyděl každý
vzorek i každou žádanou hodnotu deseti. Chyby jsou desetinové a váhy na konci stejné, 1,75 a 0,75. Nastav
`small` na 100 a zkus obojí znovu: teď se liší.

```json input
{"samples":[10,0,-10,20,10,-10],"wanted":[20,10,-20,30,40,-10],"taps":2,"rate":0.5,"small":0}
```

## teaching

Vezměte dvě váhy a nakreslete je jako bod na čtverečkovaný papír. Každý vzorek nakreslí přímku: všechny váhy,
které by u něj měly pravdu. S krokem 1 jde bod k té přímce nejkratší cestou. Ať třída přijde na to, proč na
hlasitosti vzorku nezáleží: v obrázku není.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s odhadem, chybou, chybou při novém dotazu a výkonem, a
váhy jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.loudness-out

Ukázat, proč dělení drženým výkonem odstraní z pravidla hlasitost.

## objective.share-of-the-error

Číst krok jako podíl chyby, který jeden posun odebere.

## objective.small-number

Říct, k čemu je malé číslo vedle výkonu a co stojí.

## misconception.changes-the-volume

Normalizace nemění hlasitost signálu; dělí se jen velikost kroku.

## misconception.above-one

Krok nad 1 neučí rychleji; jde za odpověď a při 2 skončí stejně daleko na druhé straně.

## misconception.any-signal

Nezávislost na úrovni není nezávislost na signálu; ten, který je silný jen na některých kmitočtech, se na
ostatních pořád učí pomalu.
