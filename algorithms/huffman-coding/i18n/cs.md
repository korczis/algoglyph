---
schema: algoglyph.i18n/v1
id: huffman-coding
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:39e073ecea71cdf4"
  summary: "sha256:75e0a39938533915"
  explanation: "sha256:f2ce75fef5e55616"
  complexity: "sha256:5a65a8eda239fd68"
  exercise.rise-past-lighter-parents: "sha256:ee1108e5bce194bd"
  exercise.one-bit-for-both-children: "sha256:8cce0df8d858da72"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.weighted-alphabet-and-its-text: "sha256:ef0970a73d9a87bc"
  property.codes-are-prefix-free: "sha256:c8aabae092155476"
  property.encoded-length-is-least: "sha256:f023e2eedc08ccd0"
  property.lightest-trees-merged: "sha256:f0f1de3f1f548adb"
  property.message-reads-back: "sha256:581a84e6bf7964e3"
  property.comparisons-replayed: "sha256:b224aa675e9680d1"
  formal.scope: "sha256:e77336f21695e597"
  param.message: "sha256:f4777f43a9bb11cb"
  param.symbols: "sha256:4ef875d3304eb339"
  param.weights: "sha256:1bc0b1a3086fde12"
  motivation: "sha256:d1a69bd051ca07c6"
  steps: "sha256:333bda88e5605650"
  complexity-interpretation: "sha256:5b9062b3b0d42036"
  experiment: "sha256:e14d166762826ae7"
  teaching: "sha256:14bf5cae2f103d10"
  accessibility: "sha256:ea853100a26a7387"
  objective.join-lightest: "sha256:2ecf25a1f7885ce4"
  objective.path-is-code: "sha256:33923bfda32b4e9e"
  objective.entropy-bound: "sha256:81938b86296535ff"
  misconception.needs-separators: "sha256:1bd636d55c4b8cb1"
  misconception.one-huffman-code: "sha256:94f511162f8710fe"
  misconception.best-possible: "sha256:9f88950babbf7258"
---

## title

Huffmanovo kódování

## summary

Sestaví prefixový kód z vah symbolů: dva nejlehčí stromy spojí pod nového rodiče, dokud nezbude jediný,
a kódem symbolu je jeho cesta od kořene, 0 doleva a 1 doprava.

## explanation

Fronta je binární halda stromů seřazených podle váhy a `comparisons` počítá její porovnání vah, stejně
jako tabule. Každý řádek `merges` je jedno spojení, první vybraný strom je vlevo. `encoded_length` je
součet váhy krát délky kódu přes všechny symboly: tolik bitů kód spotřebuje na text, ve kterém se každý
symbol vyskytuje tolikrát, kolik udává jeho váha. `message` je libovolný text nad symboly; `bits` je
tento text zakódovaný a `decoded` text přečtený zpátky jen z bitů průchodem stromem. Jediný symbol je
jeden list s prázdným kódem, který žádnou zprávu nenese. Mez danou entropií, kterou ukazuje tabule,
balíček neuvádí: potřebuje logaritmus, jehož poslední bity závisejí na platformě.

## complexity

n lg n pro n symbolů s binární haldou

## motivation

Některá písmena jsou v textu častá a jiná téměř chybějí, a přesto jim prosté kódování dává stejný počet
bitů. Morse dal častým písmenům krátké značky a potřeboval mezi nimi mezery. David Huffman v roce 1952
ještě jako student přišel na to, jak se bez mezer obejít a o nic nepřijít: jeho kódy jsou dodnes uvnitř
formátů ZIP, PNG, JPEG a MP3.

## steps

1. Z každého symbolu udělejte strom o jednom listu, který váží tolik, kolikrát se symbol vyskytuje.
2. Vyberte z fronty dva nejlehčí stromy.
3. Spojte je pod nového rodiče, jehož váha je jejich součtem, a vraťte ho do fronty.
4. Opakujte, dokud nezbude jediný strom.
5. Kód každého symbolu přečtěte cestou od kořene k jeho listu: 0 doleva, 1 doprava.

Vzácné symboly se spojují první a skončí hluboko ve stromu, takže dostanou dlouhé kódy.

```math
L = \sum_s w_s d_s
```

Délka zakódovaného textu L je součet přes všechny symboly s: počet výskytů krát hloubka listu.

## complexity-interpretation

Spojení je n − 1, každé vybere z haldy dva stromy a jeden do ní vrátí, takže práce roste jako n lg n
s počtem symbolů, ne s délkou textu. Abeceda bývá malá; spočítat symboly a zapsat bity, po jednom
průchodu textem, stojí víc než strom.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/huffman-coding?lang=cs) a spusťte
níže uvedený požadavek. Váhy se zdvojnásobují, takže strom je cestou a `e` dostane jeden bit. Potom
nastavte všechny váhy na 1: kódy mají dva nebo tři bity a `encoded_length` klesne na 12, nejmenší
možnou hodnotu pro pět stejných symbolů.

```json input
{"symbols":"abcde","weights":[1,2,4,8,16],"message":"decade"}
```

## teaching

Nechte třídu posílat slova zvedáním levé a pravé ruky, nejdřív vlastním kódem a potom Huffmanovým.
První rozbité cvičení pokazí pořadí ve frontě: text se přečte zpátky dál, jen je delší, takže test,
který dekóduje, by prošel. Druhé rozbije samo čtení. Orákulum hledá nejmenší délku metodou
package-merge, která žádný strom nestaví, takže tutéž chybu zopakovat nemůže.

## accessibility

Stopa je tabulka s jedním řádkem na spojení: váhy obou stromů a jejich rodiče. Kódy jsou zapsané
číslicemi, nikdy se nesdělují jen barvou. Tabule popisuje každý list textem, symbolem a vahou. Četnosti
se volí v seznamu a počet symbolů jezdcem ovladatelným šipkami.

## objective.join-lightest

Spojovat dva nejlehčí stromy pod nového rodiče, dokud nezbude jediný strom.

## objective.path-is-code

Číst kód symbolu jako jeho cestu a vidět, proč žádný kód není začátkem jiného.

## objective.entropy-bound

Porovnat zakódovanou délku, součet váhy krát hloubky, s mezí danou entropií.

## misconception.needs-separators

Kód bez oddělovačů se nedá přečíst zpátky; dá, když žádný kód není začátkem jiného, protože první kód,
který sedí, je potom jediný možný.

## misconception.one-huffman-code

Huffmanův kód je jen jeden; prohození dvou potomků uzlu nebo jiné rozhodnutí při shodě však dá jiné
kódy se stejnou zakódovanou délkou.

## misconception.best-possible

Huffmanovo kódování je nejlepší možná komprese; je nejlepší z těch, které dávají každému symbolu
vlastní celý počet bitů, a metoda, která kóduje mnoho symbolů dohromady, může být lepší.

## exercise.rise-past-lighter-parents

Obraťte porovnání, podle kterého nový strom stoupá v haldě, výpočet spusťte a přečtěte si, které
vlastnosti nezávislé orákulum označí. Kód se dá pořád dekódovat; co ztratil?

## exercise.one-bit-for-both-children

Dejte oběma potomkům uzlu bit 0. Který slib se poruší první a proč se text nedá přečíst zpátky?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.weighted-alphabet-and-its-text

symbols obsahuje 1 až 64 různých znaků, weights ke každému jedno celé číslo od 1 do 10 000 000 000 000
a message nejvýše 1 000 těchto znaků, při jediném symbolu žádný.

## property.codes-are-prefix-free

každý symbol má svou váhu a kód z bitů, žádný kód není začátkem jiného a žádný další by se nevešel

## property.encoded-length-is-least

součet váhy krát délky kódu je nejmenší ze všech prefixových kódů, nalezený metodou package-merge

## property.lightest-trees-merged

každé spojení bere dva nejlehčí stromy, lehčí vlevo, dokud jediný nenese celou váhu

## property.message-reads-back

bity jsou kódy zprávy za sebou a zprávu z nich přečte samotná tabulka

## property.comparisons-replayed

porovnání je tolik, kolik jich udělá přehraná binární halda samotných vah

## formal.scope

Lean dokazuje, že kód stromu je prefixový a dá se přečíst zpátky, že jeho Kraftův součet je 1 a že
zakódovaná délka je součtem vah spojení, a tento součet formuluje pro každý referenční případ; že žádný
prefixový kód není kratší, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.symbols

abeceda, 1 až 64 různých znaků, ke každému jedna váha

## param.weights

jak často se každý symbol vyskytuje, v pořadí symbolů, celá čísla od 1 do 10 000 000 000 000

## param.message

text nad symboly k zakódování a dekódování, nejvýše 1 000 znaků; při jediném symbolu prázdný
