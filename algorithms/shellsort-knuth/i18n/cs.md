---
schema: algoglyph.i18n/v1
id: shellsort-knuth
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:570d331e11647ba1"
  summary: "sha256:7ea293a26879c2de"
  explanation: "sha256:900559d39d9dff62"
  complexity: "sha256:a3f2d455b6b904d1"
  exercise.count-the-sorted-case: "sha256:1e9028ebe6fdd080"
  exercise.lose-the-key: "sha256:cb52d6433ee0e125"
  exercise.doubling-increments: "sha256:e6b927f676e671c9"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.shellsort-knuth-keys-are-integers-1024: "sha256:3e5337f8ecaf25aa"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.shellsort-knuth-gaps-are-sequence: "sha256:891cac38bb6d5d55"
  property.shellsort-knuth-shifts-equal-chain-inversions: "sha256:5961cd052a0f2d71"
  property.shellsort-knuth-comparisons-predicted: "sha256:fd6119ba6fbf1ff7"
  property.shellsort-knuth-writes-are-shifts-plus-moved: "sha256:52c70b2e69e6297a"
  property.shellsort-knuth-rows-consistent: "sha256:c118ddd5da85868e"
  formal.scope: "sha256:7d9471c661a7d189"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:e1db20f3a171069e"
  steps: "sha256:dbe0211caf79dfc2"
  complexity-interpretation: "sha256:6752b9d4a8608268"
  experiment: "sha256:382e52d468c2ca54"
  teaching: "sha256:74e75603e2ec3b48"
  accessibility: "sha256:61811ce7f5450c83"
  objective.long-moves: "sha256:da077f6b4af3295b"
  objective.sorted-cost: "sha256:ad6cabf8a97d39e6"
  objective.measure-growth: "sha256:b11840f6761e39df"
  misconception.average-proved: "sha256:21090c1891203430"
---

## title

Shellovo řazení, přírůstky 3h + 1

## summary

Seřadí seznam celočíselných klíčů řazeními vkládáním přes klíče vzdálené h, pro klesající přírůstky 1, 4, 13, 40, 121, … (h = 3h + 1, Knuthova posloupnost) menší než n: každý průchod uspořádá klíče vzdálené h a poslední, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## explanation

`gaps` vypisuje přírůstky v pořadí, v jakém se použijí. Srovnání je jeden klíč proti klíči o h míst dříve; posun i vložení jsou po jednom zápisu do pole. Seřazený vstup nezapíše nic a udělá n − h srovnání na každý přírůstek h. Posloupnost dává v nejhorším případě O(n^(3/2)) srovnání. Dlouhé přesuny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod pro jeden přírůstek h menší než n: přírůstek, srovnání jeho h-řazení, klíče, které posunul o h míst, a jeho zápisy do pole (posuny a vložení). Součty řádků jsou celkové počty.

## complexity

O(n^(3/2)) v nejhorším případě pro tuto posloupnost

## exercise.count-the-sorted-case

Než to spustíš, odhadni přírůstky, počet srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý průchod stopy.

## exercise.lose-the-key

Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.doubling-increments

Tvoř přírůstky podle h = 2h + 1 místo h = 3h + 1. Výstup je stále seřazený, protože poslední průchod je úplné řazení vkládáním; spusť to a přečti, které vlastnosti nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.shellsort-knuth-keys-are-integers-1024

keys je seznam nejvýše 1024 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.shellsort-knuth-gaps-are-sequence

přírůstky jsou Knuthovy (3^k − 1)/2 menší než n, od největšího, a končí jedničkou

## property.shellsort-knuth-shifts-equal-chain-inversions

posuny jsou inverze každého h-řetězce, průchod po průchodu, přičemž každý řetězec se poté seřadí

## property.shellsort-knuth-comparisons-predicted

srovnání jsou v každém h-řetězci jeho inverze plus jedno zastavení za každý klíč, který není menší než všechny klíče před ním

## property.shellsort-knuth-writes-are-shifts-plus-moved

zápisy do pole jsou posuny plus jedno vložení za každý klíč, před nímž v jeho řetězci stojí větší klíč

## property.shellsort-knuth-rows-consistent

jeden typovaný řádek na každý přírůstek menší než n, v pořadí, každý přehraný proti předpovězenému průchodu: jeho přírůstek, srovnání, posuny a zápisy; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model Shellova řazení s Knuthovými přírůstky 3h + 1 vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho přírůstky a počty srovnání, posunů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení vkládáním je pomalé na seznamu, který má daleko k seřazení, protože každý klíč se posouvá
o jedno místo. Shellovo řazení, které Donald Shell publikoval v roce 1959, nechá klíče nejdřív
cestovat daleko: řadí vkládáním klíče vzdálené h pro klesající posloupnost přírůstků, takže když
přírůstek klesne na 1, poslední průchod (obyčejné řazení vkládáním) najde skoro každý klíč blízko
jeho místa. Metoda má pár řádků, řadí na místě a nepotřebuje rekurzi, a proto se dodnes objevuje
ve vestavěném kódu a ve standardních knihovnách malých systémů. Její cena závisí na přírůstcích;
Knuthovy 1, 4, 13, 40, 121, …, každý trojnásobek předchozího plus jedna, se snadno tvoří a mají
dokázaný nejhorší případ O(n^(3/2)) srovnání.

## steps

1. Vytvoř přírůstky h = 1, 4, 13, 40, … menší než n a použij je od největšího.
2. Pro jeden přírůstek h projdi klíče od pozice h do konce; každý klíč vyjmi.
3. Porovnej ho s klíčem o h míst dříve; dokud je ten větší, posuň ho o h míst doprava (jeden zápis) a vrať se o h míst zpět.
4. Vlož klíč do mezery, u které se zastavil (ještě jeden zápis, pokud se nepohnul, odpadá): klíče vzdálené h jsou teď seřazené, řetězec po řetězci.
5. Opakuj s dalším menším přírůstkem; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Na seřazeném vstupu každý průchod porovná každý klíč jednou
s klíčem o h míst dříve a nic nepřesune, takže cena je Σ (n − h) srovnání přes přírůstky menší než
n: 461 na 128 klíčích. Na obráceném vstupu odvedou většinu práce velké přírůstky: na 512 klíčích
udělá řazení 4 098 srovnání a 3 106 zápisů, zatímco přímé řazení vkládáním posouvá 130 816krát.
V rámci průchodu jsou posuny inverze každého h-řetězce; průchod nemůže zničit uspořádání, které
vytvořil dřívější, větší průchod, a proto se průchody sčítají na tak málo. Mez O(n^(3/2)) je
nejhorší případ; důkaz průměrného případu této posloupnosti není znám.

```math
C(n) = \sum_{h < n} (n - h)
```

Na seřazených klíčích se porovnání C sčítají jako n minus h přes všechny přírůstky h.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth), zvol **Krok** a
spusť referenční požadavek níže, pak čti každý průchod: jeho přírůstek, srovnání, klíče posunuté
o h míst a zápisy. Potom obrať seznam 14 klíčů a spusť znovu: do posloupnosti přibude přírůstek
13 a jeho jediné srovnání přenese největší klíč přes celý seznam najednou. Nakonec seznam nejdřív
seřaď a ověř, že každý průchod udělá n − h srovnání.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky rozdělit seznam ručně na jeho h-řetězce pro h = 4 a každý řetězec seřadit; pak ať
spustí průchod a porovnají. Nezávislé orákulum předpovídá každý průchod přesně takto, řetězec po
řetězci, z inverzí každého řetězce, bez spuštění h-řazení. Pokažená cvičení jsou vybraná tak, aby
výstup mohl stále vypadat správně: přírůstky tvořené podle h = 2h + 1 stále seřadí, protože
poslední průchod je úplné řazení vkládáním, a přesto orákulum odmítne přírůstky i každý řádek
průchodu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací
vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný seznam;
ne že toto Rhai počítá tento model, ani jeho počty.

## accessibility

Obrázek kreslí jeden řádek na průchod: přírůstek zapsaný jako h = …, šedý pruh pro srovnání jeho
h-řazení a tenčí jantarový pruh pro klíče, které posunul, oba v měřítku nejpracovitějšího
průchodu. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo průchodu, jeho
přírůstek a počty srovnání, posunů a zápisů slovy a čísly. `steps` ve výsledku drží tytéž řádky
jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Krok se
ovládá šipkami.

## objective.long-moves

Sleduj, jak každé h-řazení přesouvá klíče o h míst najednou, takže závěrečnému 1-řazení zbývá málo práce.

## objective.sorted-cost

Napočítej Σ(n − h) srovnání přes přírůstky h < n a žádný zápis na vstupu Already sorted.

## objective.measure-growth

Změř v laboratoři růst počitadel, poctivou zkoušku posloupnosti přírůstků.

## misconception.average-proved

Průměrný případ posloupnosti 3h + 1 je dokázaný; ve skutečnosti dokázaný není, dokázaný je jen nejhorší případ.
