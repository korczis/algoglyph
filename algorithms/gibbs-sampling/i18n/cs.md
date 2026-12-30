---
schema: algoglyph.i18n/v1
id: gibbs-sampling
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:39ef328763c2a831"
  summary: "sha256:a9a66a08328ca559"
  explanation: "sha256:e6d7132c2217238d"
  complexity: "sha256:8e091258e02088c8"
  exercise.always-a-column: "sha256:cb7c5fa5fa6d722f"
  exercise.check-lies: "sha256:9fd3cb79c4b38813"
  precondition.table-of-weights: "sha256:4c6ded80650d36db"
  precondition.begins-on-a-weight: "sha256:7d5ec2100143d050"
  precondition.one-number-a-draw: "sha256:de61b4295545b7cc"
  property.coordinates-in-turn: "sha256:7b55453b0989a726"
  property.drawn-from-its-line: "sha256:2405a9f767b6dccb"
  property.visits-count-the-draws: "sha256:2587a14619f11498"
  formal.scope: "sha256:206156eec3790b89"
  param.col: "sha256:ed5f603f53cc0b7b"
  param.row: "sha256:b7ac77d04359fef5"
  param.table: "sha256:5c615cf5a364be32"
  param.uniforms: "sha256:740b557a81c1ec6e"
  motivation: "sha256:42c719652611d628"
  steps: "sha256:ce85335ea46eec60"
  complexity-interpretation: "sha256:60d1e5b62e4a30c9"
  experiment: "sha256:f600e71699747764"
  teaching: "sha256:7e7e21e301ad2846"
  accessibility: "sha256:b64603e5c6f5ab60"
  objective.one-coordinate: "sha256:a6fe307de0e05b83"
  objective.table-stays: "sha256:83b2f11d9ba98fff"
  objective.slow-by-the-bond: "sha256:fc02415f96475e9d"
  misconception.never-refused: "sha256:a29414bc3a0a7551"
  misconception.sum-of-all: "sha256:08a13035ae879f54"
  misconception.every-table: "sha256:a9bb9a0657f67b72"
---

## title

Gibbsovo vzorkování

## summary

Losuj vždy jednu souřadnici z toho, co ostatní nechávají otevřené, a procházka navštíví celou tabulku podle vah.

## explanation

`table` drží váhu pro každý řádek a sloupec; součet vah nemusí být 1. Procházka začíná na buňce v `row` a `col`. První z `uniforms` vylosuje nový sloupec: dívá se jen na řádek, ve kterém stojí, a buňku z něj vezme s jejím podílem na tom řádku. Druhé vylosuje ze sloupce nový řádek, třetí zase sloupec a tak dál střídavě. Žádný los se neodmítá a součet celé tabulky není nikdy potřeba. `steps` drží pro každý los, kdo byl na řadě, buňku, ke které vedl, a podíl `share`, který ta buňka měla na své řadě; `visits` počítá pro každou buňku, kolikrát v ní los skončil.

## complexity

O(k) na los z řady k buněk; kolik losů stačí, záleží na tabulce a předem se to neví

## exercise.always-a-column

Losuj jen sloupce, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Procházka pak nikdy neopustí svůj řádek.

## exercise.check-lies

Losuj všechny buňky řady stejně, ať váží cokoli, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.table-of-weights

table má 1 až 64 řádků po stejných 1 až 64 sloupcích, každá váha je 0 nebo od 1e-6 do 1e6.

## precondition.begins-on-a-weight

row a col určují buňku tabulky s vahou nad 0.

## precondition.one-number-a-draw

uniforms je nejvýš 1024 čísel od 0 těsně pod 1.

## property.coordinates-in-turn

losy mění střídavě sloupec a řádek a druhou souřadnici nechávají, jak byla

## property.drawn-from-its-line

každé číslo padne na vylosovanou buňku a share je to, co buňka má ze své řady

## property.visits-count-the-draws

visits počítá pro každou buňku losy, které v ní skončily

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, který losuje, střídá tahy a prochází tabulku stejně jako skript, a pro každou tabulku bez záporných vah: že tah vybere buňku právě pro čísla z jednoho úseku, který je tak dlouhý, jaký má buňka podíl na své řadě; že tah pro sloupce, tah pro řádky i libovolný počet střídavých tahů nechají váhy celé tabulky, jak byly, včetně řad bez váhy; že z buňky s váhou udělá procházka za každé číslo jeden krok a stojí jen na buňkách tabulky, které váhu mají; že visits počítá kroky; a že každý referenční případ projde uvedenými buňkami s uvedenými podíly. Nic nedokazuje, že procházka z jednoho pevného začátku k tabulce dojde nebo jak dlouho jí to potrvá, že jsou čísla rovnoměrná a nezávislá, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.table

řádky vah, 1 až 64 řádků po 1 až 64 číslech, každé 0 nebo od 1e-6 do 1e6

## param.row

řádek, ve kterém procházka začíná, počítáno od 0

## param.col

sloupec, ve kterém začíná, počítáno od 0; buňka má váhu nad 0

## param.uniforms

jedno číslo od 0 těsně pod 1 na každý los, první pro sloupec; nejvýš 1024

## motivation

Model se stovkou neznámých dává jedno velké společné rozdělení a to, co chceme vědět, je po něm rozeseté. Zeptat se
na jednu neznámou, když ostatní stojí, je malá otázka s malou odpovědí. Dlouhá řada malých odpovědí nahradí tu
velkou.

## steps

1. Vezmi řádek, ve kterém procházka stojí, a sečti jeho váhy.
2. Vylosuj z něj sloupec, každý podle jeho podílu na řádku.
3. Vezmi ten sloupec, sečti jeho váhy a stejně z něj vylosuj řádek.
4. Po každém losu započítej buňku a začni znovu.

```math
P(j \mid i) = \frac{w_{ij}}{\sum_k w_{ik}}
```

V řádku i se sloupec j losuje podle svého podílu: jeho váha w lomeno součet vah řádku. Ve sloupci se
stejně losuje řádek.

## complexity-interpretation

Los se podívá jednou na každou buňku jedné řady. Tabulka s tisícem řádků a sloupců má milion buněk, ale los jich
potřebuje jen tisíc. Kolik losů trvá, než se zapomene začátek, je jiná věc: záleží na tom, jak těsně jsou souřadnice
svázané.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/gibbs-sampling) a spusť požadavek níže, tabulku s
váhou podél úhlopříčky. První číslo, 0,875, padne do druhé buňky řádku 4, 1, 0 a má podíl 0,2. Další losy jdou po
úhlopříčce dolů, vždy jednou souřadnicí. Dej do pravého horního rohu 9 a sleduj, jak teď procházka umí skočit.

```json input
{"table":[[4,1,0],[1,2,2],[0,1,5]],"row":0,"col":0,"uniforms":[0.875,0.5,0.75,0.625,0.25,0.125]}
```

## teaching

Rozložte na podlahu tabulku z bonbonů a postavte na jednu buňku žáka. Podle lístku se posune po řádku, pak po
sloupci. Třída zapisuje. Pak vyprázdněte všechny buňky kromě dvou v protějších rozích a zeptejte se, proč se žák
už nedostane pryč.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na los s tím, kdo byl na řadě, s buňkou a jejím podílem, a `visits` jako
tabulku čísel, takže nic nezávisí na barvě. Posuvník kroků prochází losy šipkami.

## objective.one-coordinate

Vylosovat jednu souřadnici z řady tabulky, zatímco druhá stojí.

## objective.table-stays

Vysvětlit, proč takový los nechá tabulku, jak je, když jsou chodci rozestavení podle vah.

## objective.slow-by-the-bond

Říct z vazby mezi dvěma hodnotami, jak pomalu se procházka hýbe.

## misconception.never-refused

Žádný los se neodmítá, ale losy proto nejsou nezávislé; při silné vazbě se každý podobá minulému.

## misconception.sum-of-all

Součet celé tabulky není potřeba, jen součet řady, která je na řadě.

## misconception.every-table

Ne každou tabulku lze projít; buňka, ke které nevede řetěz společných řádků a sloupců, zůstane nedosažená.
