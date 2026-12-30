---
schema: algoglyph.i18n/v1
id: spectral-subtraction
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:58ee539b2a77cf2e"
  summary: "sha256:d48760193f9383ae"
  explanation: "sha256:6f40bbe2774f1c2f"
  complexity: "sha256:e8f751fc4919cdce"
  exercise.no-floor: "sha256:5a5daf07883eb927"
  exercise.check-lies: "sha256:4cba3f0fad4f14b8"
  precondition.samples-with-a-quiet-start: "sha256:d639a61c98c1e91f"
  precondition.frame-and-what-is-taken: "sha256:da54361160d01a99"
  property.noise-from-the-quiet-start: "sha256:7a9632393abddc28"
  property.values-less-the-noise: "sha256:4f63cd09aa358aad"
  property.energy-of-every-frame: "sha256:3b8c67c49cb71c7a"
  formal.scope: "sha256:cbbfb98d17940aa0"
  param.floor: "sha256:49a5ce0b16ff8a4f"
  param.frame: "sha256:c739afc02d5d7c6b"
  param.over: "sha256:a639de058ca0ab3b"
  param.quiet: "sha256:2d0ea304246fab1d"
  param.samples: "sha256:a5612760a65546b4"
  motivation: "sha256:4b36fec36c8162c6"
  steps: "sha256:1a0e891e73ff6dd2"
  complexity-interpretation: "sha256:7c8ebb3e999f5028"
  experiment: "sha256:9aacc31fc1d96ff4"
  teaching: "sha256:fca2e81e22e5b74b"
  accessibility: "sha256:e1ee97d792fde2d0"
  objective.learn-in-the-pause: "sha256:e0ac82b5b666a356"
  objective.halves-add-to-one: "sha256:0c1723d2777dff8c"
  objective.noise-against-voice: "sha256:a71811dc02b00cd6"
  misconception.once-is-not-all: "sha256:fd5d151375c40ba0"
  misconception.phase-stays: "sha256:673da1d738f2bbf0"
  misconception.more-is-better: "sha256:96f8d6e8807c3e9a"
---

## title

Spektrální odečítání

## summary

Chvíli poslouchej samotný šum a pak jeho sílu odečti od každé frekvence.

## explanation

Signál se čte po rámcích délky `frame`, každý o půl rámce později než předchozí, pod oknem, které stoupá a klesá; FFT převede každý na frekvence. Rámce, které leží v prvních `quiet` vzorcích, obsahují jen šum: průměr jejich velikostí je `noise`. Potom se každá frekvence každého rámce zeslabí o `over` násobek toho průměru, nikdy však pod podíl `floor` toho, čím byla, a fázi si nechá. Rámce se převedou zpět a překrývající se poloviny se sečtou; okna dvou sousedů dají dohromady jedničku, takže s `over` rovným 0 se signál vrátí. `values` je vyčištěný signál. `steps` drží pro každý rámec, kde začíná, jeho energii pod oknem a co z ní zbylo.

## complexity

O(n log f) pro n vzorků v rámcích délky f

## exercise.no-floor

Odstraň spodní mez, aby frekvence mohla klesnout pod nulu, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Frekvence slabší než šum se vrátí převrácené.

## exercise.check-lies

Tvrď o každém rámci, že se z něj nic neodečetlo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-with-a-quiet-start

samples je 4 až 2048 čísel v rozsahu ±1e6 a prvních quiet z nich, aspoň jeden rámec, je samotný šum.

## precondition.frame-and-what-is-taken

frame je mocnina dvou od 4 do 256, over je od 0 do 10 a floor od 0 do 1.

## property.noise-from-the-quiet-start

noise je průměrná velikost každé frekvence přes rámce uvnitř tichého začátku

## property.values-less-the-noise

každá hodnota je to, co dají dva rámce nad ní, když se z jejich frekvencí odečte šum

## property.energy-of-every-frame

rámce leží půl rámce od sebe, každý se svou energií před odečtením a po něm

## formal.scope

Lean dokazuje pro vlastní model celého běhu nad libovolným uspořádaným tělesem, tedy i pro reálná čísla, že vrátí tolik hodnot, kolik je vzorků; že s over rovným 0 vrátí každý signál přesně, pro každou délku rámce, která je mocninou dvou, a každou délku signálu; že ať najde jakýkoli šum, žádnou frekvenci nezeslabí pod floor ani nezesílí, a kde se na floor nedojde, zbude z velikosti velikost bez over násobku šumu; že signál, který z nalezeného šumu nikde nevyčnívá, vyjde vzorek po vzorku jako svůj floor násobek, třeba jediné lupnutí, které je samo sobě šumem; že šum je průměrná velikost prostých součtů přes rámce tichého začátku; že se frekvence i její zrcadlový obraz násobí jedním číslem, takže jejich fáze zůstane; že to, co rámec vrátí, nemá víc energie, než měl rámec pod oknem; že převod motýlky je prostý součet a zpětný převod jej zruší; že before je energie rámce; a že každý referenční případ, s rámci o čtyřech vzorcích, má uvedený šum i hodnoty. Otáčivé činitele, okno a velikost komplexního čísla dostane model zvenčí s vlastnostmi, které potřebuje. Nic nedokazuje, že sinus, kosinus a odmocnina skriptu jsou až na zaokrouhlení taková čísla, co zbude ze signálu, který z šumu vyčnívá jen na některých frekvencích, že hlas přežije, kolik zbude z náhodného šumu, ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 4 až 2048 hodnot v rozsahu ±1e6; začíná samotným šumem

## param.frame

délka rámce, mocnina dvou od 4 do 256

## param.quiet

kolik vzorků na začátku je samotný šum, aspoň jeden rámec

## param.over

kolikrát se šum odečte, 0 až 10

## param.floor

podíl frekvence, který vždy zůstane, 0 až 1

## motivation

Větrák, šum pásky, motor: takový hluk zůstává stejný, zatímco hlas přichází a odchází. Dá se naučit v pauze a
odečíst ze všeho, co následuje.

## steps

1. Rozřež signál na rámce překryté o polovinu, každý nech zesílit a zeslábnout a transformuj ho.
2. Zprůměruj velikost každé frekvence přes rámce, ve kterých nikdo nemluví.
3. Zeslab každou frekvenci každého rámce o tento průměr, nikdy však pod spodní mez, a fázi nech být.
4. Transformuj zpět a sečti překrývající se poloviny.

```math
G_k = \max \left( \beta, 1 - \gamma\,\frac{N_k}{\lvert X_k \rvert} \right)
```

Zisk G frekvence je jedna minus podíl šumu na její velikosti, vzatý γ-krát (`over`), nikdy však pod
spodní mezí β. N je tu průměrná velikost šumu.

## complexity-interpretation

Každý vzorek leží ve dvou rámcích a každý rámec projde transformací tam a zpět. Vzorek tedy stojí asi čtyřnásobek
logaritmu délky rámce, ať je nahrávka jakkoli dlouhá.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction) a spusť požadavek níže.
Prvních osm vzorků je stálé hučení a každá jeho frekvence má velikost 2. S over rovným 1 a bez spodní meze z jeho
prvních šesti hodnot nezbude nic a hlasité za ním projdou o něco slabší.

```json input
{"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18,4,12,0,14],"frame":4,"quiet":8,"over":1,"floor":0}
```

## teaching

Nahrajte větrák a pak vedle něj větu. Ať třída volí, kolikrát se šum odečte, a hlasuje, co zní nejlépe. Změřená
chyba a hlasování se nemusí shodnout, a o tom stojí za to mluvit.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na rámec se začátkem a energií před odečtením a po něm, takže nic
nezávisí na barvě. Posuvník kroků prochází rámce šipkami.

## objective.learn-in-the-pause

Vysvětlit, proč se šum učí tam, kde nikdo nemluví.

## objective.halves-add-to-one

Říct, proč rámce pod oknem překryté o polovinu vrátí signál, když se nic neodečítá.

## objective.noise-against-voice

Zvážit šum, který zůstane, proti hlasu, který zmizí.

## misconception.once-is-not-all

Odečíst průměr šumu jednou ho neodstraní; jeho velikost kolem průměru kolísá a co je nad ním, zůstane.

## misconception.phase-stays

Fáze se nečistí; každá frekvence si nechá fázi zašuměného signálu.

## misconception.more-is-better

Odečíst víc není vždy lepší; od jisté míry se ztrácí víc hlasu než šumu.
