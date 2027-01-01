---
schema: algoglyph.i18n/v1
id: running-median-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:6e5dcc68efd9befe"
  summary: "sha256:ca10d1cf2822df60"
  explanation: "sha256:e3abd2656fa1dcce"
  complexity: "sha256:dbfa3bde7a77108e"
  exercise.one-place-off: "sha256:2cc655c948ac9834"
  exercise.check-lies: "sha256:cc6f48aa9d2ab49e"
  precondition.samples-to-smooth: "sha256:3ae6fdf44490caab"
  precondition.odd-width: "sha256:cd2278c903da7ffe"
  property.middle-of-the-sorted-window: "sha256:71d0c49171b79eee"
  property.one-out-one-in: "sha256:c58274c806353e79"
  property.changes-and-shifts-counted: "sha256:7d01751b99e11fbf"
  formal.scope: "sha256:953b82d77d472f60"
  param.samples: "sha256:a19fcecfaf0b88f1"
  param.width: "sha256:9f0e7e617f145b92"
  motivation: "sha256:87feb636f6ff45fd"
  steps: "sha256:1b308dfb3dbb9811"
  complexity-interpretation: "sha256:82b6bf9576a84cc5"
  experiment: "sha256:c6909294947c6e41"
  teaching: "sha256:f30b29fdc9aeb7bf"
  accessibility: "sha256:3a590e30517c0d66"
  objective.one-vote-each: "sha256:76df28143cb0f31f"
  objective.longest-click: "sha256:07543243fcd6f9f2"
  objective.keep-it-sorted: "sha256:c97a5b460c2fa7d3"
  misconception.smooths-everything: "sha256:957d9b14d0132c69"
  misconception.has-a-response: "sha256:b3d19422c5a8bf49"
  misconception.wider-is-better: "sha256:d77bb93a47254d56"
---

## title

Klouzavý medián

## summary

Každý vzorek nahrazený prostředním ze svých sousedů, takže lupance zmizí a hrany zůstanou.

## explanation

Kolem každého vzorku leží okno o `width` vzorcích, polovina před ním a polovina za ním; za konci se opakuje první a poslední vzorek. Hodnota je ta, která je uprostřed, když se okno seřadí. Lupanec kratší než polovina okna je přehlasován, ať je jakkoli vysoký, zatímco průměr by ho rozmazal. Okno se mezi vzorky drží seřazené: nejstarší hodnota se najde půlením a vyndá, nejnovější se půlením najde místo a vloží. `steps` drží pro každý vzorek hodnotu, která odešla, a tu, která přišla, nejnižší a nejvyšší hodnotu okna a medián. `changed` říká, kolik vzorků filtr změnil, `moved`, kolik hodnot se posunulo, aby okno zůstalo seřazené.

## complexity

O(n · w) pro n vzorků a okno šířky w, z toho hledání jen O(n log w)

## exercise.one-place-off

Vezmi hodnotu těsně pod prostředkem okna, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.check-lies

Odcházející vzorek vzatý o místo později a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-to-smooth

samples je 1 až 1024 čísel v rozsahu ±1e9.

## precondition.odd-width

width je liché číslo od 1 do 63.

## property.middle-of-the-sorted-window

každá hodnota je prostřední ze svého seřazeného okna a vedle ní stojí nejnižší a nejvyšší

## property.one-out-one-in

každý krok vyndá z okna nejstarší vzorek a vloží nejnovější

## property.changes-and-shifts-counted

changed počítá vzorky, které filtr změnil, moved místa mezi hodnotami, které odešly a přišly

## formal.scope

Lean dokazuje pro vlastní model nad celými čísly, který udržuje seřazené okno stejně jako skript, tedy půlením, vyjmutím a vložením, a pro každý signál a každou lichou šířku: že půlení skončí na prvním místě, jehož hodnota není menší než hledaná, že okno zůstává seřazené a drží vždy právě vzorky kolem toho současného, přičemž za okraji se opakuje první a poslední, a že každý krok uvádí hodnotu, která odešla, tu, která přišla, a nejnižší hodnotu, nejvyšší hodnotu a medián tohoto okna; že `changed` počítá vzorky, které se od svého mediánu liší, a `moved` je na každý vzorek nejvýš šířka bez jedné; že okno má jen jeden medián; že výstup leží v každém rozsahu, do kterého padnou všechna místa okna až na nejvýš polovinu, ať je na těch ostatních cokoli, přičemž krajní vzorek se počítá za každé místo, které zaplní; že medián jde s každou rostoucí funkcí a v okně, které jen roste, je to prostřední hodnota; a že běh dá hodnoty každého referenčního případu. Nic nedokazuje, že vzorek vedle lupnutí dostane zpět hodnotu, kterou by měl bez něj, cokoli o hodnotách v plovoucí čárce ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v rozsahu ±1e9

## param.width

kolik vzorků okno drží, liché číslo od 1 do 63

## motivation

Stará deska praská. Mezi praskáním je hudba celá a zničených je jen pár vzorků z tisíce. Zprůměrovat je se
sousedy znamená zničit i sousedy. Zeptat se sousedů, která hodnota je tu obvyklá, prasknutí opraví a zbytek
nechá být.

## steps

1. Naplň seřazené okno vzorky kolem prvního, s opakovanými konci.
2. Pro každý další vzorek vyndej ten, který z okna vypadl; najdeš ho půlením.
3. Nový vlož na jeho místo, také nalezené půlením.
4. Hodnota uprostřed okna je odpověď.

## complexity-interpretation

Hledání stojí pár porovnání. Víc stojí hodnoty, které se posunou, aby se jedna mezera zavřela a jiná
otevřela, nejvýš šířka okna na krok; počítá je `moved`.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/running-median-filter) a spusť požadavek
níže, schod z 1 na 9 s jedním lupancem 30 a jedním -20. Oba zmizí a schod je tam, kde byl. Nastav `width` na
1 a nezmění se vůbec nic.

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

## teaching

Ať se sedm lidí seřadí podle výšky, a zeptejte se na výšku toho prostředního. Pak postavte nejvyššího na
židli a zeptejte se znovu. To je `outvoted`, které soubor v Leanu dokazuje pro každé okno. Pak ať na židle
vylezou čtyři ze sedmi.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co z okna odešlo a co přišlo, s jeho nejnižší,
nejvyšší a prostřední hodnotou, takže nic nezávisí na barvě. `changed` a `moved` jsou jednotlivé hodnoty,
které čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## objective.one-vote-each

Vysvětlit, proč hodnota, která je úplně mimo, neváží v mediánu víc než ta, která je mimo trochu.

## objective.longest-click

Říct, jak dlouhý lupanec okno dané šířky odstraní.

## objective.keep-it-sorted

Udržet okno seřazené, zatímco klouže, místo aby se řadilo znovu.

## misconception.smooths-everything

Medián nevyhladí všechno; rampa a hrana jím projdou beze změny.

## misconception.has-a-response

Není to filtr s frekvenční charakteristikou; součet dvou signálů nedá součet jejich mediánů.

## misconception.wider-is-better

Širší okno není vždy lepší; co je kratší než jeho polovina, zmizí, ať to chceme, nebo ne.
