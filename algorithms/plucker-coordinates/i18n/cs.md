---
schema: algoglyph.i18n/v1
id: plucker-coordinates
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:32d6551d0e452a92"
  summary: "sha256:77ded0c7930f64c1"
  explanation: "sha256:489e888e0c9083f1"
  complexity: "sha256:cb8b2e7554978f5a"
  exercise.half-the-product: "sha256:5aa74c350624da62"
  exercise.zero-means-meet: "sha256:d56414e25dddc205"
  exercise.turned-moment: "sha256:2d4e8f4f9ca3ac15"
  exercise.check-lies: "sha256:67d95c3f5c2002e8"
  precondition.lines-on-the-grid: "sha256:0e2e264ec8c2dae7"
  property.coordinates-hold-both-points: "sha256:f368816dc03cefac"
  property.sides-are-volumes: "sha256:552e0a42c98a0b8f"
  property.relations-by-rank: "sha256:2f0c4f505cde7f1f"
  property.counts-are-the-closed-form: "sha256:f12ec013a75027d1"
  formal.scope: "sha256:6b5f570821986e7e"
  param.lines: "sha256:8899138875dec7f9"
  motivation: "sha256:ab17f76c1ff460fe"
  steps: "sha256:742087ff4b5d1919"
  complexity-interpretation: "sha256:b1b2426235d7d734"
  experiment: "sha256:f8c591d34f550ef2"
  teaching: "sha256:88f2c919a4a5ac52"
  accessibility: "sha256:6f48330c9001a615"
  objective.six-numbers: "sha256:5339ea4802a763a8"
  objective.sign-is-a-side: "sha256:0ad3ce58a19e6e9a"
  objective.three-zeros: "sha256:4715d5c5af460eb7"
  misconception.lines-usually-meet: "sha256:ee464dde24725747"
  misconception.zero-means-meet: "sha256:f497d9e27b18209e"
  misconception.numbers-of-the-points: "sha256:cfc07536552ff033"
---

## title

Plückerovy souřadnice přímky

## summary

Šest čísel pro přímku v prostoru a z nich to, jak se dvě přímky míjejí: jeden součet šesti součinů, smíšený součin, bez výpočtu průsečíku a bez dělení.

## explanation

Přímka je `[x1, y1, z1, x2, y2, z2]`, orientovaná od prvního bodu a k druhému bodu b, na celočíselných
souřadnicích o velikosti nejvýš 50 000. Jejími souřadnicemi jsou směr b − a a moment a × b. Smíšený
součin dvou přímek je směr každé z nich krát moment té druhé. Vede-li první přímka z bodu a do b a druhá
z c do d, je to totéž číslo jako smíšený součin tří vektorů b − a, c − a a d − a. Kladný je, když druhá přímka míjí první
proti směru hodinových ručiček, díváme-li se tak, že první míří na pozorovatele, a záporný, když ji
míjí po směru. Nulový je právě tehdy, když přímky leží v jedné rovině: protínají se v jednom bodě
(`meet`), jsou rovnoběžné (`parallel`), nebo jde o tutéž přímku (`same`), a který z těchto případů
nastal, se přečte z týchž šesti čísel. Každé číslo zůstává pod 2^53, takže se nic nezaokrouhluje tady
ani v programu, který odpověď čte jako čísla typu double.

## complexity

O(n) na převod n přímek na šest čísel, pak jeden součet šesti součinů pro každou z n(n − 1)/2 dvojic

## exercise.half-the-product

Vynásob jen směr první přímky momentem druhé a druhou polovinu vynech. Spusť to a zjisti, proč teď odpověď závisí na tom, kde leží počátek.

## exercise.zero-means-meet

Tvrď, že se přímky protínají, kdykoli je smíšený součin nulový, a na směry se nedívej. Spusť to a najdi dvojice, které leží v jedné rovině, a přece se neprotínají v jednom bodě.

## exercise.turned-moment

Vezmi moment jako b × a místo a × b. Každý smíšený součin změní znaménko; přečti si, které vlastnosti si toho všimnou a která čísla zůstala stejná.

## exercise.check-lies

Znovu moment jako b × a, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## precondition.lines-on-the-grid

lines je seznam 2 až 60 přímek [x1, y1, z1, x2, y2, z2] z celých čísel o velikosti nejvýš 50 000, každá prochází dvěma různými body; přímky se smějí protínat, být rovnoběžné i opakovat se.

## property.coordinates-hold-both-points

každá přímka má šest souřadnic: směr od prvního bodu k druhému a moment p × směr, který vychází v obou bodech stejně

## property.sides-are-volumes

pairs obsahuje každou dvojici i < j jednou a po řadě a side je determinant čtyř bodů, šestinásobek orientovaného objemu jejich čtyřstěnu

## property.relations-by-rank

relation odpovídá hodnosti čtyř bodů: 4 a znaménko objemu, 3 pro přímky, které se protínají nebo jsou rovnoběžné, 2 pro tutéž přímku

## property.counts-are-the-closed-form

n(n − 1)/2 smíšených součinů, rozdělených na dvojice míjející se a ležící v jedné rovině, a 6 násobení na přímku, 6 na dvojici, dalších 6 na dvojici v jedné rovině a dalších 6 na rovnoběžnou

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu na celočíselných bodech. Smíšený součin je šestinásobek orientovaného objemu čtyř bodů, jeho znaménko nezávisí na tom, kterými body je orientovaná přímka zadaná, nulový je právě tehdy, když obě přímky leží v jedné rovině, každá z pěti odpovědí padne právě tehdy, když je pravdivá, protínající se přímky mají jen jeden společný bod a při souřadnicích do 50 000 žádný součin ani součet nedosáhne 2^53. Není dokázáno, že tento model počítá algorithm.rhai nebo soudce, ani uvedené počty; shodu Rhai ověřuje soudce, referenční případy a rozbité varianty.

## param.lines

přímky [x1, y1, z1, x2, y2, z2] procházející dvěma body z celých čísel o velikosti nejvýš 50 000

## motivation

Paprsek zasáhne trojúhelník, když všechny tři jeho hrany míjí na stejné straně. Paprsky kamery, osy
kloubů robota i hrany scény jsou přímky v prostoru a milionkrát se u nich ptáme na totéž: na které
straně jedna míjí druhou. Kdo nejdřív počítá nejbližší body, potřebuje dělení, které u rovnoběžek
selže a u skoro rovnoběžných přímek zaokrouhluje. Šest čísel na přímku odpoví jedním součtem součinů.

## steps

1. Vezmi přímku procházející body a a b, orientovanou od a k b. Zapiš její směr u = b − a a moment a × b.
2. U dvou přímek vynásob směr každé z nich momentem té druhé, souřadnici po souřadnici, a šest součinů sečti. To je smíšený součin.
3. Kladný součet znamená, že druhá přímka míjí první proti směru hodinových ručiček, když první míří na tebe; záporný znamená po směru.
4. Je-li součet nulový, leží přímky v jedné rovině. Porovnej směry: nejsou-li úměrné, přímky se protínají v jednom bodě.
5. Jsou-li směry úměrné, porovnej týmž poměrem momenty: když souhlasí, jde o jedinou přímku, jinak jsou přímky rovnoběžné.

## complexity-interpretation

Převod přímky stojí šest násobení a dělá se jednou. Každá dvojice pak stojí šest násobení a pět
sčítání a jen dvojice v jedné rovině o něco víc. Dvojic ale přibývá s druhou mocninou počtu přímek,
takže se ve scéně neporovnává všechno se vším; nejdřív strom krabic rozhodne, ke kterým hranám se
paprsek vůbec může přiblížit. Smíšený součin má asi třikrát tolik číslic co souřadnice. Proto jsou
tu souřadnice omezené na 50 000: do této velikosti je každé číslo celé a double ho uloží přesně.

## experiment

1. Spusť referenční zadání a najdi přímku 0, osu. U každé další přímky odhadni, na které straně ji míjí, a pak si přečti prvních pět dvojic.
2. Spusť `unit-turn`, `turned-around` a `both-reversed`. Řekni, co se znaménkem udělá obrácení jedné přímky a co obrácení obou.
3. Spusť `longer-pieces`: jsou to přímky z `unit-turn`, zadané body vzdálenými 3 a 5. Odkud se bere násobek 15?
4. Spusť `meet-off-the-grid`. Přímky se protínají v bodě (1/2, 1/2, 1/2), ale žádný krok skriptu ten bod nepočítá. Jak to tedy ví?
5. Spusť `miss-by-one-at-the-bound` a `meet-at-the-bound`, které se liší o jednotku v jediné souřadnici velké 50 000, a porovnej oba smíšené součiny.
6. Spusť rozbité varianty a přečti si, co o každé dvojici říká nezávislý soudce.

## teaching

Drž jednu tužku tak, aby ti mířila do oka: vidíš z ní jen bod. Druhou tužkou kolem ní projeď a řekni,
zda bod obchází po směru hodin, nebo proti němu. Otoč první tužku a zeptej se znovu, pak otoč i druhou.
Znaménko se mění s každým otočením, ale prohození obou tužek ho nezmění. Teprve pak napiš šest čísel.
Nulu nech nakonec a nech třídu najít všechny tři způsoby, jak mohou dvě tužky ležet v jedné rovině.

## accessibility

Výsledkem je seznam dvojic, u každé jedno číslo a jedno slovo, takže se dá číst i bez obrázku. Každý
krok má popisek, který jmenuje obě přímky, řekne, jak vůči sobě leží, a uvede smíšený součin. Druhá
přímka dvojice je nejen barevná, ale i čárkovaná a rovnoběžka je kroužek tam, kde míjející přímka má
šipku, takže se nic nesděluje jen barvou. Posuvník Krok se ovládá šipkami.

## objective.six-numbers

Zapsat přímku v prostoru šesti čísly, směrem od prvního bodu k druhému a momentem, a říct, proč moment vychází stejně v každém bodě přímky.

## objective.sign-is-a-side

Ze znaménka jednoho součtu šesti součinů přečíst, na které straně druhá přímka míjí první, a spojit to číslo s objemem čtyřstěnu ze čtyř bodů.

## objective.three-zeros

Z týchž šesti čísel rozlišit tři způsoby, jak může být součet nulový: přímky, které se protínají, rovnoběžky a jednu přímku zadanou dvakrát.

## misconception.lines-usually-meet

Dvě přímky v prostoru se většinou někde protnou; v prostoru se ale většinou míjejí a průsečík je zvláštní případ, kdy je smíšený součin přesně nula.

## misconception.zero-means-meet

Nulový smíšený součin znamená, že se přímky protínají; znamená ale jen, že leží v jedné rovině, a to platí i pro rovnoběžky, které společný bod nemají.

## misconception.numbers-of-the-points

Šest čísel patří těm dvěma bodům; jiné body téže přímky ale vynásobí všech šest čísel jedním činitelem a s nimi i smíšený součin, takže znaménko zůstane, dokud se směr neobrátí.
