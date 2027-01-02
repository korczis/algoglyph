---
schema: algoglyph.i18n/v1
id: modulation-and-demodulation
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:f03a2bd1fb8ac208"
  summary: "sha256:b0900af8bbcb8991"
  explanation: "sha256:8d6c9eee631ea4d5"
  complexity: "sha256:e31992de2f8add5b"
  exercise.plain-labels: "sha256:68c2854722c57d73"
  exercise.check-lies: "sha256:0a5ebe6949dcee53"
  precondition.message-in-whole-symbols: "sha256:76da0e76581c5a2f"
  precondition.push-within-the-plane: "sha256:d4dfe4bbef7c6b54"
  property.points-are-gray-labelled: "sha256:f413c9fa1e515b10"
  property.decisions-are-the-nearest-points: "sha256:a987c3c5434e8d0d"
  property.received-bits-name-the-decisions: "sha256:41738b6c4c9e0441"
  property.table-energy-is-the-mean: "sha256:58324e3449dfaa3c"
  formal.scope: "sha256:1e11987c55837f9f"
  param.bits: "sha256:fde4310e3ebe05a9"
  param.bits_per_axis: "sha256:7bfe4597ca2727de"
  param.push_i: "sha256:229e296467b7e548"
  param.push_q: "sha256:1c2d6118b4a4cefd"
  motivation: "sha256:c8da718d1a7bc208"
  steps: "sha256:d0cb2b104b78b47b"
  complexity-interpretation: "sha256:c85633f7c24f371e"
  experiment: "sha256:cfacfe3669a16237"
  teaching: "sha256:efd413630ee7df85"
  accessibility: "sha256:01209f7b1c5dcd9c"
  objective.read-a-modulation: "sha256:902bb45c3eca3b96"
  objective.price-of-points: "sha256:61a335daa322125d"
  objective.given-or-found: "sha256:a1971beb55a0642b"
  misconception.count-is-not-shape: "sha256:9651c44d43c9f9a5"
  misconception.spreading-is-gain: "sha256:7c1626003eb26b12"
---

## title

Modulace a demodulace

## summary

Bity se stanou body čtvercové tabulky, kanál každý bod posune a přijímač přečte nejbližší bod zpátky na bity: kvadraturní amplitudová modulace v celých číslech.

## explanation

Symbol vezme 2·`bits_per_axis` bitů, první polovinu na místo vodorovně a druhou na výšku. Každá polovina je Grayovo označení, takže dvě sousední úrovně se liší v jednom bitu a nejpravděpodobnější chyba stojí jeden bit. Úrovně jsou lichá čísla od −(`levels` − 1) do `levels` − 1, takže sousedi jsou od sebe 2 a střední energie je `mean_energy`. `push_i` a `push_q` jsou to, co kanál ke každému bodu přičte, v setinách poloviny té vzdálenosti; pod 100 na obě strany se vrátí každý bit. `steps` drží každý vyslaný bod a bod, za který byl přečten, `received` bity a `bit_errors` kolik z nich je špatně. Čtyři body jsou QPSK, šestnáct 16-QAM, 1024 bodů 1024-QAM.

## complexity

O(N) vzorků každým směrem; rozhodnutí o symbolu stojí O(1) na čtvercové mřížce, O(M) na jakékoli jiné tabulce a O(počet stavů) u nejpravděpodobnější posloupnosti

## exercise.plain-labels

Nech vysílač číslovat úrovně obyčejně dvojkově, zatímco přijímač dál čte Grayova označení, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každý bod se přečte správně, a přesto se čtyři bity vrátí špatně; obě strany se musí shodnout na jménech, nejen na bodech.

## exercise.check-lies

Stejná obyčejná označení a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript to přesto odmítne.

## precondition.message-in-whole-symbols

bits_per_axis je celé číslo od 1 do 5 a bits je seznam 1 až 640 nul a jedniček, jehož délka je násobkem dvojnásobku bits_per_axis.

## precondition.push-within-the-plane

push_i a push_q jsou celá čísla od -6400 do 6400, setiny poloviny vzdálenosti dvou úrovní.

## property.points-are-gray-labelled

na každý symbol připadá jeden krok, v pořadí, a jeho bod stojí na úrovních, které jeho dvě poloviny jmenují v zrcadlené Grayově posloupnosti

## property.decisions-are-the-nearest-points

žádná úroveň tabulky neleží posunutému bodu blíž než ta, za kterou byl přečten

## property.received-bits-name-the-decisions

přijaté bity jsou Grayova označení bodů, pro které se přijímač rozhodl, a bit_errors počítá ty, které se liší od zprávy

## property.table-energy-is-the-mean

levels je dvě na bits_per_axis a mean_energy průměr druhých mocnin vzdáleností bodů tabulky od středu

## formal.scope

Lean dokazuje pro vlastní model nad celými čísly, že skládání posunů vrátí každé Grayovo označení, které tabulky používají, že se dvě sousední označení liší v jednom bitu, že přečtená úroveň není při žádném posunutí dál než jiná, že posunutí menší než polovina vzdálenosti dvou úrovní nezmění žádné rozhodnutí a že každý referenční případ má uvedenou tabulku, energii, počet chybných bitů a poslední bod. Nic nedokazuje o filtrech, obnově hodin nebo nosné ani o chybovosti v šumu, ani že skript v Rhai nebo jádro počítá tento model.

## param.bits_per_axis

bitů v každé polovině symbolu: 1 je QPSK, 2 je 16-QAM, 5 je 1024-QAM

## param.bits

zpráva, nuly a jedničky, v celých symbolech

## param.push_i

co kanál přičte vodorovně, v setinách poloviny vzdálenosti dvou úrovní

## param.push_q

co kanál přičte svisle, ve stejných setinách

## motivation

Rádiová vlna unese číslo jen tím, že se změní, a každou změnu je vidět skrz šum. Které změny použít
a jaké bity každá z nich znamená, rozhoduje o tom, kolik kanál unese a jak často se přečte špatně.
Televize, mobilní sítě i bezdrátové spoje na to odpovídají stejnou čtvercovou tabulkou: dvě osy,
rovnoměrně rozložené úrovně a označení zvolená tak, aby nejpravděpodobnější chyba stála jeden bit.

## steps

1. Vezmi na symbol `2 · bits_per_axis` bitů: první polovinu na místo vodorovně, druhou na výšku.
2. Přečti každou polovinu jako Grayovo označení a převeď ji zpět; vyjde úroveň od 0 do `levels - 1`.
3. Vyšli bod: každá úroveň má na ose své místo a sousedé jsou od sebe 2.
4. Kanál přičte `push_i` a `push_q`, v setinách poloviny té vzdálenosti.
5. Na každé ose přečti nejbližší úroveň, hodnotu za okrajem jako okraj, a její Grayovo označení zapiš jako bity.
6. Do `bit_errors` spočítej bity, které se liší od zprávy.

```math
c_l = 2l - (L - 1)
```

Při L úrovních na osu stojí úroveň l na dvojnásobku svého čísla minus L minus jedna, takže místa leží
souměrně kolem nuly a sousedé jsou od sebe 2.

## complexity-interpretation

Protože je tabulka čtvercová, přijímač rozhodne každou osu jedním dělením, ať je bodů kolik chce.
Tabulka bez tohoto tvaru, třeba kruhy, potřebuje prohledat všechny své body. Jeden bit na osu navíc
zdvojnásobí počet úrovní a při stejné vzdálenosti zvětší střední energii asi čtyřikrát, o šest
decibelů; to je cena dvou bitů navíc v symbolu.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation) a spusť
požadavek níže. Každý symbol se posune o 0,6 doprava a o 0,8 dolů, a přesto se přečte správně, protože
obojí je pod 1, polovinou vzdálenosti. Nastav `push_i` na 101: `bit_errors` stoupne, o jeden bit za
každý symbol, který už není na pravém okraji.

```json input
{"bits_per_axis":2,"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"push_i":60,"push_q":-80}
```

## teaching

Zeptej se studentů, proč jsou označení v pořadí úrovní 00, 01, 11, 10, a ne 00, 01, 10, 11. Rozbité
cvičení dá vysílači druhé pořadí a přijímači nechá první. Obrázek ukazuje každý bod přečtený správně,
a bity se přesto vracejí špatně: obě strany musí sdílet jména. Řekni nahlas, že posunutí je tu jeden stálý posun zvolený ručně. Skutečný šum je náhodný a jeho chybovost
se na stránce měří, v Leanu se nedokazuje.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na symbol s vyslaným a přečteným bodem, takže chybné
rozhodnutí se čte jako dvě různá čísla. `bit_errors`, `levels` a `mean_energy` jsou jednotlivé
hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází symboly šipkami.

## objective.read-a-modulation

Přečíst modulaci jako tabulku bodů, krok fáze, tón, pulz nebo vlnu z nich složenou.

## objective.price-of-points

Říct, co stojí víc bodů na symbol, podle šumu, při kterém každá tabulka dosáhne stejné chybovosti.

## objective.given-or-found

Rozlišit přijímač, který nosnou a hodiny dostal, od toho, který je hledá, a ztracený od špatného.

## misconception.count-is-not-shape

Samotný počet bodů modulaci neurčuje; 16-QAM, 16-PSK a 16-APSK snášejí šum různě.

## misconception.spreading-is-gain

Rozprostření signálu ho proti bílému šumu nezesílí; DSSS při stejné energii na symbol chybuje jako BPSK.
