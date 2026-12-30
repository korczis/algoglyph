---
schema: algoglyph.i18n/v1
id: stooge-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
identical:
  - title
translates:
  title: "sha256:e53e5bae73f503dc"
  summary: "sha256:207ae62c3020c87f"
  explanation: "sha256:09cbe2d9152e0f30"
  complexity: "sha256:b2b087526799c56e"
  exercise.sorted-costs-the-same: "sha256:89142deec6532b7c"
  exercise.round-the-thirds-up: "sha256:71781a88f337e20e"
  exercise.swap-equal-keys: "sha256:3cc6bfe8a552b8d4"
  exercise.check-lies: "sha256:b1cfe43e3aaf5653"
  precondition.stooge-keys-integers-32: "sha256:383e6223a7fee872"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.stooge-comparisons-recurrence: "sha256:c8af015301f784bc"
  property.stooge-depth-recurrence: "sha256:b8af7b5d13409b94"
  property.stooge-swaps-remove-inversions: "sha256:5ae253ac89f997f4"
  property.stooge-swap-rows-replay: "sha256:c10517afa5418f60"
  formal.scope: "sha256:00aa424b3709f7c3"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:b452457c4768e671"
  steps: "sha256:8b3506a354311c9a"
  complexity-interpretation: "sha256:6bd9e9b09dc5bf46"
  experiment: "sha256:178a8c064b7d3d13"
  teaching: "sha256:39453588dd362f7e"
  accessibility: "sha256:bb6a08d3a3908e5f"
  objective.comparisons-at-24: "sha256:4f2ed9bcbace14ee"
  objective.sorted-does-all-the-work: "sha256:6aef1648e68d89d9"
  objective.growth-exponent: "sha256:76d454c75bd1e1a0"
  misconception.thirds-like-halves: "sha256:ec0a7eb5804d281e"
---

## title

Stooge sort

## summary

Seřadí seznam celočíselných klíčů na místě řazením stooge sort: vymění první a poslední klíč úseku, pokud nejsou v pořadí; pak u tří a více klíčů seřadí první dvě třetiny, poslední dvě třetiny a znovu první dvě třetiny, přičemž třetinu zaokrouhlí dolů.

## explanation

Každé volání udělá právě jedno srovnání, svého prvního a posledního klíče, takže `comparisons` je počet volání, C(n) = 1 + 3·C(n − ⌊n/3⌋) pro n ≥ 3 klíčů a 1 pro dva, ať jsou klíče jakékoli: 3 280 na 24 klíčích, zhruba n^2,71. Rekurze běží na explicitním zásobníku v pořadí volání. Každý řádek `steps` je jedna výměna: volání, které ji provedlo (`call_no`, číslováno od 1), jeho úsek `lo`..`hi`, jeho hloubka (první volání má hloubku 0) a dva klíče, které dalo do pořadí. Každá výměna odstraní aspoň jednu inverzi, takže výměn nikdy není víc než inverzí vstupu a už seřazený vstup nemá žádnou. `max_depth` je nejhlubší volání.

## complexity

n^2,71 v každém případě; pomocná paměť log n

## exercise.sorted-costs-the-same

Než to spustíš, odhadni počet srovnání, výměn a hloubku nejhlubšího volání na deseti klíčích, které už jsou v pořadí; pak to spusť a porovnej s referenčním požadavkem, jehož klíče jsou zamíchané.

## exercise.round-the-thirds-up

Zaokrouhli třetinu nahoru místo dolů, takže každé volání pracuje s méně než dvěma třetinami svého úseku; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.swap-equal-keys

Nech volání vyměnit své krajní klíče i tehdy, když jsou stejné. Výstup je stále seřazený; spusť to na stejných klíčích a přečti, které vlastnosti orákulum odmítne.

## exercise.check-lies

Tytéž třetiny zaokrouhlené nahoru, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.stooge-keys-integers-32

keys je seznam nejvýše 32 celých čísel, tedy deklarovaná mez balíčku: 9 841 volání na 32 klíčích.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.stooge-comparisons-recurrence

jedno srovnání na volání: C(n) = 1 + 3·C(n − ⌊n/3⌋) srovnání pro n ≥ 3 klíčů, 1 pro dva, ať jsou klíče jakékoli

## property.stooge-depth-recurrence

nejhlubší volání je v hloubce D(n) = 1 + D(n − ⌊n/3⌋), pod třemi klíči 0

## property.stooge-swaps-remove-inversions

každá výměna dá ostře větší klíč za menší, takže výměn nikdy není víc než inverzí, spočtených půlením seznamu

## property.stooge-swap-rows-replay

jeden typovaný řádek na každou výměnu, shodný s výměnami referenčního stooge sortu napsaného jako obyčejná rekurze, a swaps a writes jsou jejich počet a jeho dvojnásobek

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model stooge sortu vrací permutaci vstupu, že jeho počet srovnání je rekurence C(n) = 1 + 3·C(n − ⌊n/3⌋), a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, a že je výstup modelu vzestupný na každém vstupu, dokázáno není, jen na referenčních případech.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Stooge sort je ve sbírce proto, že je správný a příšerný, a obojí je poučné. Jeho správnost je
krátký důkaz indukcí, který závisí na správném zaokrouhlení třetin; jeho cena je rekurence
T(n) = 3T(2n/3) + 1, jejíž exponent log 3 / log 1,5 ≈ 2,71 leží nad každým kvadratickým řazením. Tři
volání na překrývajících se dvou třetinách vypadají jako rozděl a panuj, a přesto prohrávají s
řazeními, která nedělí vůbec, a kontrast se dvěma voláními mergesortu na polovinách je ta lekce.
Jeho srovnání nezávisejí na ničem jiném než na n, takže každý počet, který hlásí, lze ověřit jen
podle rekurence.

## steps

1. Porovnej první a poslední klíč úseku a vyměň je, pokud je první větší.
2. Pokud úsek obsahuje méně než tři klíče, skonči.
3. Nech t je třetina délky úseku, zaokrouhlená dolů.
4. Seřaď první dvě třetiny, tedy úsek bez jeho posledních t klíčů, stejným pravidlem.
5. Seřaď poslední dvě třetiny, úsek bez jeho prvních t klíčů; největších t klíčů teď leží na konci.
6. Seřaď znovu první dvě třetiny; celý úsek je teď vzestupný.

## complexity-interpretation

Mez počítá srovnání, jedno na volání, a výměny. Úsek o n ≥ 3 klíčích udělá jedno srovnání a tři
volání na n − ⌊n/3⌋ klíčích, takže srovnání je přesně C(n) = 1 + 3·C(n − ⌊n/3⌋) s C(2) = 1: 364 na
deseti klíčích, 3 280 na 24 a 9 841 na mezi balíčku 32 klíčů, na každém vstupu. Mistrovská věta dává
Θ(n^(log 3 / log 1,5)), zhruba n^2,71, a pro sudé n stojí 1,5n klíčů přesně 3·C(n) + 1. Každá
výměna dá ostře větší klíč za menší, takže výměn nikdy není víc než inverzí vstupu a Already sorted
jich neudělá vůbec žádnou.

```math
C(n) = 1 + 3\,C \left( n - \left\lfloor \frac{n}{3} \right\rfloor \right), \qquad C(2) = 1
```

Porovnání C pro n klíčů jsou jedno vlastní a porovnání tří volání na tom, co zbude bez třetiny.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/stooge-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každou výměnu: volání, které ji provedlo, jeho úsek a hloubku a dva
klíče, které dalo do pořadí. Potom klíče nejdřív seřaď a spusť znovu: srovnání zůstane 364 a žádná
výměna nezbude. Nakonec spusť 24 klíčů v libovolném pořadí a ověř, že srovnání je 3 280.

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

## teaching

Nech žáky spočítat C(n) ručně pro n = 2, 3, 4 a 10, než cokoli spustí, a všimnout si, že vstup do
toho vůbec nevstupuje. Pokažená cvičení jsou vybraná tak, aby jedno selhalo hlasitě a jedno tiše:
zaokrouhlení třetiny nahoru vynechá klíče z každého druhého volání a stačí čtyři klíče, aby prostřední
dvojice zůstala neseřazená, kdežto výměna stejných krajních klíčů nechá seznam seřazený a prozradí ji
jen počet výměn a jejich řádky. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový
model vrací permutaci vstupu, že srovnání se řídí rekurencí a že na referenčních případech model
řadí správně; ne že model seřadí každý vstup a ne že toto Rhai počítá tento model; Rhai je ověřeno
shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na výměnu: šedý pruh nad úsekem volání, které ji provedlo, a zelenou
značku na každém z jeho dvou konců, kam vyměněné klíče dopadnou. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí číslo výměny, volání, jeho hloubku, jeho úsek a dva klíče, které dalo do
pořadí, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat výměnu po výměně. Posuvník Step se ovládá šipkami.

## objective.comparisons-at-24

Přečti comparisons, počítané živě na konci běhu na 24 klíčích: 3 280 z 3 280, C(n) = 1 + 3·C(n − ⌊n/3⌋), ať je tvar vstupu jakýkoli.

## objective.sorted-does-all-the-work

Zvol Already sorted: všechna srovnání a žádná výměna.

## objective.growth-exponent

Porovnej exponent růstu proložený počty jádra s exponentem mistrovské věty log 3 / log 1,5 = 2,7095 vedle něj; pro sudé n stojí 1,5n klíčů přesně 3·C(n) + 1.

## misconception.thirds-like-halves

Rekurze na překrývajících se třetinách je stejně dobrá jako poloviny mergesortu; tři volání na dvou třetinách dávají n^2,7095, hůř než každé kvadratické řazení.
