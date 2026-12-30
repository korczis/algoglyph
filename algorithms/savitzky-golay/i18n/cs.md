---
schema: algoglyph.i18n/v1
id: savitzky-golay
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:b53e1a7c55b45113"
  summary: "sha256:2772043a6a5280a5"
  explanation: "sha256:a7ffc59950b43791"
  complexity: "sha256:8dac41c19a940535"
  exercise.forgotten-share: "sha256:a2421d5c6c3ce9a9"
  exercise.check-lies: "sha256:907594ca199ac503"
  precondition.samples-that-fill-a-window: "sha256:703dd1249bccf6ef"
  precondition.degree-below-the-width: "sha256:57e132904cc72cf6"
  property.values-of-the-best-fit: "sha256:5e6d1b05d80be6f4"
  property.weights-of-one-click: "sha256:84c55892bc71f9f8"
  formal.scope: "sha256:9ead04988cda8b84"
  param.degree: "sha256:89fb77694bbc099c"
  param.half: "sha256:e59629925a600b84"
  param.samples: "sha256:5dcc5a7b1c7d3884"
  motivation: "sha256:612c5a2a5ae47649"
  steps: "sha256:eb4cfa7425973cb9"
  complexity-interpretation: "sha256:6c434503cfece04e"
  experiment: "sha256:7f725bc862cbde70"
  teaching: "sha256:6b99a9d02ea8d7e5"
  accessibility: "sha256:51dfbf2f16e93b49"
  objective.fit-is-a-sum: "sha256:06f0e0d772fffd5f"
  objective.window-for-a-peak: "sha256:3ebb4736716d747f"
  objective.noise-from-weights: "sha256:d43eb615b64ad1a9"
  misconception.one-polynomial: "sha256:ed9b90143916be08"
  misconception.three-beats-two: "sha256:1060dcd913cf7b1b"
  misconception.ends-as-good: "sha256:609ae67baa5df5d1"
---

## title

Savitzkého–Golayův filtr

## summary

Šum vyhlazený parabolou nebo jiným mnohočlenem proloženým sousedy každého vzorku.

## explanation

Kolem každého vzorku leží okno o `half` vzorcích na každou stranu. Proloží se jimi mnohočlen stupně `degree`, který jim odpovídá nejlépe ve smyslu nejmenších čtverců, a jeho hodnota v místě vzorku je odpověď. Ta hodnota je vždycky týž vážený součet, ať okno leží kdekoli, takže se nikdy nic neřeší: váhy vzniknou jednou, z mnohočlenů na sebe v okně kolmých, každý ze dvou předchozích. U konce poslouží poslední celé okno a váhy toho místa, kde v něm vzorek stojí. `weights` drží ty pro prostředek a `noise` říká, kolik z výkonu šumu nechají, součet jejich čtverců. `steps` drží pro každý vzorek začátek jeho okna, hodnotu a o kolik se vzorek posunul.

## complexity

O(n · w) pro n vzorků a okno šířky w, po O(w² · stupeň) na váhy

## exercise.forgotten-share

Vynech podíl předchozího mnohočlenu, spusť to se stupněm 2 a přečti, kterou vlastnost nezávislé orákulum jmenuje. Mnohočleny už na sebe nejsou kolmé a proložení není žádné.

## exercise.check-lies

Konce obsloužené vahami prostředku a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-that-fill-a-window

samples je 3 až 1024 čísel v rozsahu ±1e6, half je od 1 do 25 a okno 2 half + 1 se do signálu vejde.

## precondition.degree-below-the-width

degree je celé číslo od 0 do 6 a menší než šířka okna.

## property.values-of-the-best-fit

každá hodnota je hodnotou mnohočlenu proloženého jejím oknem v místě vzorku

## property.weights-of-one-click

váhy jsou to, co proložení udělá z jednoho lupnutí na každém místě, a noise součet jejich čtverců

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, který tvoří váhy jako skript, pro každé okno a každý stupeň menší než jeho šířka: že mnohočleny, které smyčka tvoří, jsou nad oknem navzájem kolmé, že to, co hodnoty z okna nechají, je kolmé na každý mnohočlen do daného stupně, takže žádný takový mnohočlen nemine okno o méně a o stejně málo ho mine jen ten se stejnými hodnotami, a to na každém místě okna včetně míst u krajů; že okno, které samo je takovým mnohočlenem, vyjde tak, jak vešlo; že uprostřed jsou váhy stupně 2 ty v uzavřeném tvaru, které nad celými čísly zachovají každý mnohočlen do třetího stupně a sčítají se přes dva signály; a že běh dává hodnoty každého referenčního případu. Nic nedokazuje, kolik šumu ubude, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 3 až 1024 hodnot v rozsahu ±1e6

## param.half

vzorků na každou stranu od prostředku, 1 až 25; celé okno se musí do signálu vejít

## param.degree

stupeň mnohočlenu, 0 až 6 a pod šířkou okna; 0 je klouzavý průměr

## motivation

Výška vrcholu říká, kolik látky tu je, a jeho šířka, v jakém je stavu. Šum obojí skrývá. Průměr sousedů šum
sníží a vrchol s ním, takže odpověď je hladce špatně. Když se jde po křivce vrcholu samého, zůstane stát.

## steps

1. Nad místy okna postav mnohočleny na sebe kolmé, každý ze dvou předchozích.
2. Z nich vezmi váhy, které dají proloženou hodnotu v každém místě okna.
3. Pro každý vzorek uvnitř signálu vynásob jeho okno vahami prostředku a sečti.
4. U konce použij poslední celé okno a váhy místa, kde v něm vzorek stojí.

```math
y_n = \sum_{i=-h}^{h} w_i x_{n+i}
```

Uvnitř signálu je každá hodnota součtem okna, h vzorků na každé straně, krát váhy prostředku.

## complexity-interpretation

Proložení se zaplatí jednou. Potom stojí každý vzorek jedno násobení za každý vzorek okna, stejně jako
vážený klouzavý průměr.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/savitzky-golay) a spusť požadavek níže,
čtverce od 0 do 64, z nichž ten na pátém místě je o deset vyšší. `value` je tam 29,857 místo 35: parabola
pěti vzorky vrátí z chyby 17 dílů z 35. Nastav `degree` na 0 a ohnou se i samy čtverce.

```json input
{"samples":[0,1,4,9,16,35,36,49,64],"half":2,"degree":2}
```

## teaching

Proložte na papíře přímku třemi vzorky, jednou s čísly a jednou s písmeny. Písmena ukážou, že hodnota
uprostřed je průměr, ať jsou čísla jakákoli. Udělejte totéž s parabolou a pěti vzorky a objeví se váhy
z tabulky roku 1964. Soubor v Leanu je má pro každé okno.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se začátkem jeho okna, hodnotou a posunem, a váhy
jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.fit-is-a-sum

Vysvětlit, proč je proložení nejmenšími čtverci v klouzavém okně jeden pevný vážený součet.

## objective.window-for-a-peak

Zvolit okno a stupeň pro vrchol známé šířky.

## objective.noise-from-weights

Přečíst z vah, kolik šumu nechají.

## misconception.one-polynomial

Mnohočlen se neprokládá celým signálem; každý vzorek má svůj a použije se z něj jediná hodnota.

## misconception.three-beats-two

Stupeň tři dá uprostřed tytéž hodnoty jako dva; liché mocniny uprostřed nic nepřidají.

## misconception.ends-as-good

Konce nejsou vyhlazené tak dobře jako zbytek; okno tam leží na jednu stranu.
