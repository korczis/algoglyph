---
schema: algoglyph.i18n/v1
id: ziggurat
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:65a8dc287f5ad6fa"
  summary: "sha256:7e5d26018a546d64"
  explanation: "sha256:6fbbefabc782c39a"
  complexity: "sha256:810a5c60e3008439"
  exercise.no-look-at-the-curve: "sha256:c5284755616ec936"
  exercise.check-lies: "sha256:5e24983172a1c868"
  precondition.curve-and-layers: "sha256:5bd962819a428aaf"
  precondition.numbers-for-the-tries: "sha256:0b0add65493e575b"
  property.layers-of-one-area: "sha256:7485b9b7e824abd7"
  property.tries-under-the-curve: "sha256:753039b64ccffdd6"
  property.taken-in-order: "sha256:3130830d87fb3a5e"
  formal.scope: "sha256:34e15b4940319621"
  param.layers: "sha256:94fce0486464372f"
  param.shape: "sha256:6aa06f7c17abf78d"
  param.uniforms: "sha256:9e3de53d2d75aae2"
  motivation: "sha256:1b96d9c3b8cff3fb"
  steps: "sha256:51a9ce3f371934c6"
  complexity-interpretation: "sha256:22cd1302cb6e2977"
  experiment: "sha256:33063a91a9d562fe"
  teaching: "sha256:a7d562a0c5068444"
  accessibility: "sha256:567335a325bd64dc"
  objective.equally-likely: "sha256:bf3785c809e32510"
  objective.three-endings: "sha256:efcc49526a9222b3"
  objective.more-layers: "sha256:3ad5a66e564c92d9"
  misconception.stairs-are-coarse: "sha256:d13d2dacdb2bf0e6"
  misconception.tail-cut-off: "sha256:0dcc3f09807abc5b"
  misconception.one-height: "sha256:a37081467a53cb9f"
---

## title

Algoritmus zikkurat

## summary

Normální nebo exponenciální čísla za cenu jednoho součinu: křivku pokryjí vrstvy o stejné ploše.

## explanation

Klesající polovina křivky se rozřeže na `layers` plochých vrstev, které mají všechny stejnou plochu; nejnižší v sobě drží i nekonečný ocas. Její vnější konec `r` se hledá půlením: se správným se poslední vrstva uzavře právě na vrcholu křivky. Při losování vybere jedno číslo vrstvu (a u normální křivky stranu), druhé místo v ní. Leží-li místo vlevo od konce další vrstvy, je určitě pod křivkou a hned se bere. Když ne, třetí číslo vybere výšku a rozhodne sama křivka. V nejnižší vrstvě leží takové místo v ocasu a tam se losuje logaritmy. Čísla se berou z `uniforms` jedno po druhém; losování, na které nestačí, se zahodí. `edges` drží konce vrstev od paty k vrcholu, `area` plochu každé, `steps` každý pokus a `drawn` to, co se vzalo.

## complexity

O(n) na stavbu tabulky pro n vrstev, v průměru O(1) na každé číslo

## exercise.no-look-at-the-curve

Ber každý bod vrstvy a křivky se neptej, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Ve vylosovaných číslech jsou pak vidět schody.

## exercise.check-lies

Nech si i minuté pokusy a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.curve-and-layers

shape je normal nebo exponential a layers celé číslo od 4 do 256.

## precondition.numbers-for-the-tries

uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## property.layers-of-one-area

každá vrstva má uvedenou plochu, nejnižší i s ocasem, a poslední se uzavře na vrcholu

## property.tries-under-the-curve

každý pokus je bod, který dají jeho čísla, a skončil podle toho, kde ten bod leží

## property.taken-in-order

drawn drží místo každého pokusu kromě minutých, v pořadí

## formal.scope

Lean dokazuje pro vlastní model, že mezi vrstvami o stejné ploše má každý bod stejnou šanci, že na celých číslech drží stoh, který křivku pokrývá, nad každým místem právě tolik bodů pod křivkou, jak je tam křivka vysoká, že se pod klesající křivkou bod vlevo od konce další vrstvy křivky ptát nemusí a že tabulky referenčních případů mají vrstvy o uvedené ploše s přesností na desetimiliontinu, přičemž exponenciála je prvních čtyřicet členů její řady a normální ocas šedesát kroků jeho řetězového zlomku. Nic nedokazuje, jak blízko ty jsou, že čísla za posledním koncem sledují ocas, cokoli o zaokrouhlování nebo o zdroji náhodných čísel ani to, že skript v Rhai počítá tento model.

## param.shape

křivka: normal, e^(-x²/2) na obě strany, nebo exponential, e^(-x) od 0 dál

## param.layers

kolik vrstev o stejné ploše, 4 až 256

## param.uniforms

rovnoměrná čísla, ze kterých se losuje, od 0 těsně pod 1, nejvýš 4096; většina losování vezme dvě

## motivation

Šum v rádiovém kanálu, chvění částice, první váhy sítě: programy chtějí normální čísla bez konce. Tady se
skoro každé získá bez odmocniny, logaritmu i kosinu.

## steps

1. Jednou: najdi vnější konec, při kterém se vrstvy o stejné ploše uzavřou na vrcholu křivky.
2. Ať jedno číslo vybere vrstvu a u normální křivky i stranu.
3. Druhé ať vybere místo ve vrstvě. Vlevo od konce další vrstvy se bere.
4. Jinak ať třetí vybere výšku. Pod křivkou se místo bere, nad ní začni znovu od 2.
5. V nejnižší vrstvě losuj místo toho z ocasu.

## complexity-interpretation

Tabulka se staví jednou, jeden krok na vrstvu a kolo hledání. Pak číslo stojí pořád stejně, ať je vrstev
kolik chce; víc jich jen zdlouhavou cestu dělá vzácnější, dokud se tabulka vejde do nejrychlejší paměti.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/ziggurat) a spusť požadavek níže: osm
vrstev a pět pokusů, skoro od každého druhu jeden. První se bere hned na 0,991. Třetí leží nad křivkou a je
minutý. Čtvrtý padne do nejnižší vrstvy za její roh na 2,338 a vezme se z ocasu. Pět pokusů tak dá čtyři čísla.

```json input
{"shape":"normal","layers":8,"uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

## teaching

Nakreslete na čtverečkovaný papír klesající křivku a ať ji skupiny odspodu pokryjí obdélníky o stejné ploše.
Poslední se napoprvé neuzavře nikdy. Zjistit proč a měnit první, dokud se neuzavře, je právě to hledání,
které dělá skript.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na pokus s vrstvou, místem a slovem, jak skončil. V obrázku je
minutý pokus křížek a vzatý tečka, takže nic nezávisí na barvě. Posuvník kroků prochází pokusy šipkami.

## objective.equally-likely

Vysvětlit, proč má ve vrstvách o stejné ploše každý bod stejnou šanci.

## objective.three-endings

Vyjmenovat tři způsoby, jak pokus může skončit, a co který stojí.

## objective.more-layers

Říct, co víc vrstev přinese a co stojí.

## misconception.stairs-are-coarse

Schody výsledek nezhrubí; při každém počtu vrstev sledují losovaná čísla křivku samu.

## misconception.tail-cut-off

Ocas není uříznutý; nejnižší vrstva zastupuje celý.

## misconception.one-height

Vrstvy nemají stejnou výšku; mají stejnou plochu, takže široké jsou ploché.
