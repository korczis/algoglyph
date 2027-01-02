---
schema: algoglyph.i18n/v1
id: evenly-spaced-lines
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:29df207ca3c1ba4d"
  summary: "sha256:36dac3ff7aae425c"
  explanation: "sha256:9b45732c53031136"
  complexity: "sha256:1f98758421cc971c"
  exercise.five-are-always-enough: "sha256:82d105ffc5a64923"
  exercise.check-lies: "sha256:0302b1045c037972"
  precondition.lines-in-order: "sha256:91bc69d5794e079d"
  precondition.tolerance-in-hertz: "sha256:e276de25c3348422"
  precondition.rasters-four-tolerances-wide: "sha256:8ff5bf98f4543524"
  property.given-lines-near-even-places: "sha256:515ff7824c606d95"
  property.enough-lines-few-gaps-no-channels: "sha256:ca35bdaf18c05100"
  property.best-row-of-the-search: "sha256:1501e056a62308cb"
  property.each-step-a-better-row: "sha256:37d88efb0ab8de8f"
  formal.scope: "sha256:3d5570c56ba8879f"
  param.lines: "sha256:37abcb336a1c9bb8"
  param.rasters: "sha256:10233fd66916cb24"
  param.tolerance: "sha256:a10f16cf7cfc3199"
  motivation: "sha256:47b4675c742b39ed"
  steps: "sha256:00c80060f8836d15"
  complexity-interpretation: "sha256:00e772b5a502febb"
  experiment: "sha256:a2d03955c02cc871"
  teaching: "sha256:0c13dbf95d3b6c0a"
  accessibility: "sha256:f837d0df22af55e0"
  objective.two-lines-suggest-a-row: "sha256:fca30f179e3e76a4"
  objective.how-many-lines-are-enough: "sha256:8b0aef079667fb19"
  objective.what-spacing-cannot-tell: "sha256:c1bafd00a106d887"
  misconception.even-means-a-supply: "sha256:5979142aac3776e9"
  misconception.smallest-gap: "sha256:a3e024cf41342023"
  misconception.fullest-there-is: "sha256:6e0f8ac8fb0e785b"
---

## title

Pravidelně rozmístěné čáry

## summary

Nejplnější řada pravidelně rozmístěných čar, kterou hledání najde mezi čarami spektra, nebo žádná.

## explanation

`lines` jsou místa úzkých, stálých čar v celých hertzech od nejnižší. Dvě z nich a počet kroků mezi nimi navrhnou rozestup. Kde čáry od jedné ke druhé obsadí dost jeho míst, dá přímka proložená všemi čarami na místech nový začátek a rozestup, metodou nejmenších čtverců a v celých hertzech, a druhá přímka, už bez cizích čar z prvního kola, ty konečné. Místo je obsazené, když do `tolerance` od něj stojí čára, a z několika čar na jednom místě se počítá jen nejbližší, ze dvou stejně blízkých ta nižší. Čáry na obsazených místech jsou řada, bez těch daleko na kraji, kvůli nimž by zůstalo příliš mnoho míst prázdných. Řada obsadí od prvního místa do posledního čtyři z každých pěti a celkem aspoň pět, a víc, když je víc čar v záběru: jejich šestinu a čtyři. Kde jsou místa blíž než dvacet tolerancí, potřebuje o jedno víc a nikdy ne méně než sedm. Čáry, které od první čáry řady dál drží některý z rastrů v `rasters`, jsou kanály, a ne řada. Z nalezených řad zůstane ta s nejvíc čarami a ze dvou stejně plných ta širší; dvě čáry, mezi kterými jich je méně, než má nejlepší řada, se přeskočí. `spacing` je krok řady, nebo 0; `start` její první místo; `at` její čáry, na každém místě jedna; `places` počet míst od prvního obsazeného do posledního. `steps` drží každou řadu, která byla zatím nejlepší, se dvěma čarami, které ji navrhly.

## complexity

Nejvýš O(n⁴) porovnání čáry s místem pro n čar; 42 náhodných čar potřebuje asi 2 miliony kroků skriptu

## exercise.five-are-always-enough

Nech stačit pět čar, ať je jich v záběru kolik chce, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Šest z těchto patnácti čar stojí zhruba po 100 kHz; mezi tolika čarami se to stane náhodou.

## exercise.check-lies

Odpověď rozbitá tak, že rozestup je o hertz větší, a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.lines-in-order

lines obsahuje nejvýš 42 celých čísel od -1e10 do 1e10, žádné z nich -0, každé větší než předchozí.

## precondition.tolerance-in-hertz

tolerance je celé číslo od 1 do 1000000.

## precondition.rasters-four-tolerances-wide

rasters obsahuje nejvýš 8 celých čísel, každé aspoň čtyři tolerance a nejvýš 1e10.

## property.given-lines-near-even-places

at obsahuje zadané čáry v jejich pořadí, každou nejbližší k vlastnímu místu a nejvýš toleranci od něj; místa jdou od start po jednom rozestupu

## property.enough-lines-few-gaps-no-channels

řada obsadí tolik míst, kolik jich mezi tolika čarami potřebuje, čtyři z každých pěti od prvního do posledního, a nedrží žádný rastr

## property.best-row-of-the-search

spacing, start a at patří řadě s nejvíc čarami, a ze dvou stejně plných té širší, mezi všemi, které dvě čáry navrhnou

## property.each-step-a-better-row

steps obsahuje každou řadu, která byla zatím nejlepší, se dvěma čarami, které ji navrhly

## formal.scope

Lean dokazuje pro vlastní model hledání nad celými čísly, že čáry řady stojí na místech, která jsou všechna různá a každé další je za předchozím, že jich je tolik, kolik řada s takovým rozestupem mezi tolika čarami potřebuje, a obsadí čtyři místa z každých pěti od prvního do posledního, že jsou to zadané čáry ve svém pořadí a každá do tolerance od vlastního místa, že rozestup má aspoň tři tolerance a řada nedrží žádný rastr, že ze zadaných čar do tolerance od některého místa řady je označená ta nejbližší, ze dvou stejně blízkých ta nižší, že méně než pět čar, v záběru nebo po druhé přímce, nedá nic a víc čar v záběru nikdy nežádá méně, že čáry na jmenovaném rastru, každá do poloviny tolerance, se nikdy neoznačí, že přeskočit to, co už se zkusilo, odpověď nezmění a každý krok je lepší než předchozí, že čáry přesně na místech vzdálených aspoň devět tolerancí, čtyři z pěti obsazená, dost na řadu a na žádném jmenovaném rastru, se označí všechny, když v záběru nic jiného není, a je-li čára na každém místě, pak s vlastním rozestupem, nebo s takovým, který se přes celou řadu liší nejvýš o dvě tolerance, že přijímač posunutý všude o totéž najde tutéž řadu a že každý referenční případ má uvedený rozestup, začátek, místa a čáry. Nic nedokazuje, že řada je nejplnější možná, že přímka má nejmenší čtverce ze všech, že se najde každá řada, jejíž čáry stojí do tolerance od nějakých pravidelných míst, že kroky obsahují každou řadu, která byla zatím nejlepší, že se řada mezi cizími čarami nebo mimo svá místa najde i jinde než v těchto případech, jak zřídka řadu vytvoří náhoda, že se čísla vejdou do 64 bitů skriptu nebo do čísla s plovoucí čárkou v kresbě, ani to, že skript v Rhai, jádro v Rustu nebo kresba počítá tento model.

## param.lines

kde čáry stojí, v celých hertzech do ±1e10, od nejnižší, nejvýš 42

## param.tolerance

jak daleko od svého místa smí čára stát, v celých hertzech, 1 až 1e6

## param.rasters

rozestupy kanálů, které řadu netvoří, v celých hertzech, každý aspoň čtyři tolerance

## motivation

Zapoj levnou nabíječku a tiché rádiové pásmo se zaplní nosnými, které nic neříkají. Každá zvlášť by mohla
být stanice. Dohromady se prozradí: zdroj spíná a vypíná asi stotisíckrát za sekundu a každý násobek
toho kmitočtu dopadne do spektra, takže čáry stojí pravidelně. Přijímač, který tu řadu vidí, umí potíž
pojmenovat a nemusí se zastavovat u každé její čáry.

## steps

1. Vezmi dvě z `lines` a počet kroků mezi nimi; tím máš odhad, kde jsou všechna místa.
2. Spočítej místa, která čáry od jedné ke druhé obsadí; je-li jich málo, odhad zahoď.
3. Všemi čarami na místech prolož přímku, která dá nový začátek a rozestup, a udělej to ještě jednou.
4. Z čar do `tolerance` od místa nech tu nejbližší, na každém místě jednu, bez těch daleko na kraji, a zeptej se,
   jestli jsou řada: dost obsazených míst, čtyři z pěti od prvního do posledního a žádný rastr kanálů.
5. Ze dvou řad nech tu s víc čarami a ze dvou stejně plných tu širší: `spacing`, `start`, `at`, `places`.

## complexity-interpretation

Každé dvě čáry se zkusí s každým počtem kroků, při kterém zůstane dost míst obsazených, a každý odhad
projde čáry mezi nimi. V nejhorším případě je to čtvrtá mocnina počtu čar. Většina odhadů skončí po několika
čarách, takže 42 náhodných čar stojí asi dva miliony kroků skriptu. Nejdražší požadavek, který cílené
hledání našlo, stojí asi 3,5 milionu a stránka jich dovolí pět.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines) a spusť požadavek
níže. Pět čar stojí na šesti místech po 96 kHz; páté místo je prázdné. Vyndej ze seznamu 288000 a spusť
znovu: zbudou čtyři čáry a neoznačí se nic. Vrať ji a přidej 12000 do `rasters`: každá čára je teď kanálem
toho rastru a řada zase není žádná. Vyprázdni `rasters`, vyndej znovu 288000 a přidej místo ní 95000: čar je
pět, dvě z nich na jednom místě, a to jsou pořád jen čtyři místa.

Druhá zkouška je obraz stránky: cizí čáry v něm mohou výsledek ohnout. S výchozím nastavením je nalezený rozestup
do půl kilohertzu od vyslaného u 397 ze semínek 1 až 400 a u zbylých tří nejvýš 0,7 kHz vedle.

```json input
{"lines":[0,96000,192000,288000,480000],"tolerance":3000,"rasters":[]}
```

## teaching

Napiš na tabuli osm čar zdroje a mezi ně čtyři cizí a zeptej se na rozestup. Většina zkusí nejdřív nejmenší
mezeru a ta je špatně. Pak se zeptej, kolik čar by je přesvědčilo, a nech je hledat pravidelné mezi dvanácti
náhodnými čísly. Právě to dělá první rozbité cvičení. Řekni nahlas, že důkaz mluví o tom, co se označí,
a že to, jak zřídka to udělá náhoda, je spočítané, a ne dokázané.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na nalezenou řadu, se dvěma čarami, které ji navrhly,
rozestupem, prvním místem a čarami. V kresbě jsou čáry řady delší než ostatní, takže nic nezávisí jen na barvě. Posuvník
kroků prochází řady šipkami a každá má větu, kterou čtečka obrazovky přečte.

## objective.two-lines-suggest-a-row

Vysvětlit, proč dvě čáry a počet kroků mezi nimi stačí k návrhu celé řady.

## objective.how-many-lines-are-enough

Posoudit, kolik míst musí řada obsadit, když je víc čar v záběru, a proč ten počet určuje náhoda.

## objective.what-spacing-cannot-tell

Pojmenovat, co samotný pravidelný rozestup nepozná, třeba kanály od rušení.

## misconception.even-means-a-supply

Pravidelná řada není důkaz napájecího zdroje; stanice na rastru kanálů stojí stejně pravidelně.

## misconception.smallest-gap

Nejmenší mezera mezi dvěma čarami není rozestup; cizí čára mezi dvěma místy udělá menší.

## misconception.fullest-there-is

Nejplnější řada, na kterou hledání narazí, nemusí být nejplnější možná; hledání bere jen to, co navrhnou dvě čáry.
