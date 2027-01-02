---
schema: algoglyph.i18n/v1
id: raised-cosine-pulse-shaping
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:e9d56b5942706ee5"
  summary: "sha256:fe705bb454c14931"
  explanation: "sha256:92bbd1a485f1252f"
  complexity: "sha256:421a73d54120dd1b"
  exercise.wrong-slope: "sha256:9c0c1ac1f05896b1"
  exercise.check-lies: "sha256:59d733d04f2452e1"
  precondition.symbols-to-send: "sha256:9494188e2b2600f2"
  precondition.pulse-to-send-with: "sha256:4210a9de8d5c266b"
  property.pulse-has-its-spectrum: "sha256:7b07634f368fe81e"
  property.nothing-left-of-line: "sha256:c056ecc91c5aac77"
  property.symbols-read-back: "sha256:b29e53a6f473aa9f"
  formal.scope: "sha256:87de16725d22b9e5"
  param.per_symbol: "sha256:eb6aee7351a4a684"
  param.reach: "sha256:93d6073dc6245b1a"
  param.rolloff: "sha256:a7097909237df0cb"
  param.symbols: "sha256:4f0a76ff115d7ea3"
  motivation: "sha256:f37757d81e10dbbc"
  steps: "sha256:5cef674e3a4a9874"
  complexity-interpretation: "sha256:2c4dca2c36671f59"
  experiment: "sha256:1c1b786f0687248f"
  teaching: "sha256:a45732f9418d619c"
  accessibility: "sha256:9f96b386f1bc9b24"
  objective.zero-at-the-others: "sha256:3317b171f561a75a"
  objective.cost-of-rolloff: "sha256:17f76934ca50f986"
  objective.read-the-eye: "sha256:3472f83f5954cb65"
  misconception.they-overlap: "sha256:19af39d883d0b3dd"
  misconception.cutting-off: "sha256:5f871186c14502b7"
  misconception.narrowest-not-best: "sha256:ab648cbebabbc51c"
---

## title

Tvarování pulzů zdviženým kosinem

## summary

Z řady symbolů udělá hladký průběh, ve kterém jde každý symbol stále přečíst sám.

## explanation

Každý symbol vyšle jeden pulz, `per_symbol` vzorků po předchozím, vynásobený svou velikostí, a pulzy se sečtou. Zasahují hluboko do sebe. Pulz zdviženého kosinu ale prochází nulou v okamžicích všech ostatních symbolů, takže kdo se dívá v těchto okamžicích, najde každý symbol sám. Pulz v čase t počítaném v symbolech je sin(pí t) / (pí t) krát cos(pí b t) / (1 - (2 b t)²), kde b je `rolloff`: s 0 zabírá nejužší možné pásmo a jeho konce trvají dlouho, s 1 zabírá dvojnásobek a brzy je po něm. Uřízne se `reach` symbolů na obě strany. `taps` je pulz, `values` průběh, který začíná `reach` symbolů před prvním okamžikem. `steps` drží pro každý symbol vzorek jeho okamžiku, co tam nechaly pulzy před ním a co tam stojí, když se přidá jeho vlastní.

## complexity

O(k · r · s) pro k symbolů, dosah r symbolů a s vzorků na symbol

## exercise.wrong-slope

Vynech rolloff z činitele pro sklon, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Symboly se čtou dál dobře, takže samotné okamžiky neřeknou, zda se pásmo dodrželo.

## exercise.check-lies

Tvrď, že se žádný symbol nevyslal, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.symbols-to-send

symbols je 1 až 64 čísel v rozsahu ±1e6.

## precondition.pulse-to-send-with

per_symbol je celé číslo od 1 do 16, reach celé číslo od 1 do 8 a rolloff od 0 do 1.

## property.pulse-has-its-spectrum

pulz je to, co dá součet jeho spektra, rovného a pak klesajícího jako půl vlny kosinu

## property.nothing-left-of-line

když se pulzy všech symbolů zase odečtou, z průběhu nezbude nic

## property.symbols-read-back

v okamžiku každého symbolu nestálo nic, než byl přidán, a pak symbol sám, v krocích i v průběhu

## formal.scope

Lean dokazuje pro vlastní model nad libovolným uspořádaným tělesem, tedy i pro reálná čísla, který pulz sestaví z rolloff a reach podle vzorce skriptu a za každý symbol ho jednou přičte: že pulz je uprostřed jedna a v okamžicích všech ostatních symbolů nic, ať je rolloff jakýkoli; že každý symbol najde svůj okamžik prázdný, potom v něm stojí a na konci tam stojí pořád; že každá hodnota průběhu je součet přes symboly, každý krát pulz na svém místě; že pulz je na obě strany stejný a jaký je při jednom vzorku na symbol a při dvou s nejširším rolloff; že spektrum, které se pro něj obvykle uvádí, dá se svým zrcadlovým obrazem kolem hrany nejužšího pásma jedničku; a že každý referenční případ má uvedený pulz, průběh i kroky. Číslo pí a sinus dostane model zvenčí s vlastnostmi, které potřebuje. Nic nedokazuje, že toto spektrum patří tomuto pulzu, kolik uříznutého pulzu leží mimo pásmo, cokoli mezi okamžiky nebo o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.symbols

symboly, 1 až 64 čísel v rozsahu ±1e6

## param.per_symbol

vzorků od jednoho symbolu k dalšímu, 1 až 16

## param.reach

kolik symbolů pulz trvá na každou stranu, 1 až 8

## param.rolloff

o kolik víc pásma než to nejužší se zabere, 0 až 1

## motivation

Sousedům, kteří mluví zároveň, jde pořád rozumět, když každý ztichne právě ve chvíli, kdy druhý říká slovo, na kterém
záleží. Tak se symboly dělí o úzký kanál.

## steps

1. Spočítej pulz: sinus pí t lomeno pí t krát činitel pro sklon, pro každý vzorek, kam až dosáhne.
2. Začni prázdným průběhem, dost dlouhým pro všechny symboly a půl pulzu na každém konci.
3. Pro každý symbol přičti pulz vynásobený symbolem, vždy o symbol dál než minule.
4. Čti průběh jednou za symbol, uprostřed jeho pulzu.

```math
h(t) = \frac{\sin \pi t}{\pi t} \cdot \frac{\cos \pi \alpha t}{1 - (2 \alpha t)^2}
```

Pulz v čase t, počítaném v symbolech, je sinus pí t lomeno pí t krát činitel, který sklonu dává roll-off
α.

## complexity-interpretation

Každý symbol stojí jeden součin na každý vzorek pulzu. Malý rolloff potřebuje dlouhý pulz, aby se udržel ve svém pásmu,
takže úzký kanál se platí prací i přesnějšími hodinami.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping) a spusť požadavek níže,
nejširší sklon se dvěma vzorky na symbol. Pulz je polovina, jedna a polovina, takže na půli cesty mezi dvěma symboly má
průběh jejich průměr. Nastav `rolloff` na 0 a hodnoty mezi se změní, ale ty v okamžicích ne.

```json input
{"symbols":[1,-1,-1,1],"per_symbol":2,"reach":2,"rolloff":1}
```

## teaching

Nakresli pro každý symbol jeden pulz na průsvitný papír, posuň každý o symbol a ať je třída sečte nejdřív v okamžicích
a potom mezi nimi.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na symbol se vzorkem jeho okamžiku, s tím, co tam stálo předtím a co tam
stojí teď, takže nic nezávisí na barvě. Posuvník kroků prochází symboly šipkami.

## objective.zero-at-the-others

Říct, čím musí být pulz v okamžicích ostatních symbolů a proč na jeho zbytku tam nezáleží.

## objective.cost-of-rolloff

Vysvětlit, co rolloff stojí a co se za něj koupí.

## objective.read-the-eye

Přečíst diagram oka a najít okamžik, ve kterém číst symboly.

## misconception.they-overlap

Pulzy se překrývají, a silně; na pokoji se nechávají jen v daných okamžicích.

## misconception.cutting-off

Uříznutí pulzu v okamžicích neškodí; pouští energii ven z pásma.

## misconception.narrowest-not-best

Nulový rolloff není nejlepší jen proto, že je nejužší; malá chyba hodin pak stojí nejvíc.
