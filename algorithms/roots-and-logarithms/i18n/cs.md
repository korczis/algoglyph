---
schema: algoglyph.i18n/v1
id: roots-and-logarithms
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:d30c30a763c9eb69"
  summary: "sha256:91c9bd67e16ca36e"
  explanation: "sha256:d72b17cbd3411f69"
  complexity: "sha256:786bb510499c6b19"
  exercise.lean-on-the-old-guess: "sha256:1ccf50bf7ff800b0"
  exercise.subtract-the-rung: "sha256:89f8353081d762ae"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.number-and-precision-in-range: "sha256:c5fa21f1a6bb5baa"
  property.root-found-in-exact-integers: "sha256:c923c69b2e8349df"
  property.iterates-computed-without-overflow: "sha256:1a45844a1dff2de2"
  property.ladder-climbed-rung-by-rung: "sha256:9b7fc4245dbfb3a4"
  property.digits-and-rates-measured: "sha256:5fdc5e1fc847ddb2"
  property.steps-trace-repeats-the-iterates: "sha256:42d721e0afcb26ae"
  formal.scope: "sha256:ff6d2ae137d0dc6f"
  param.a: "sha256:c5aa3e9edeacd441"
  param.digits: "sha256:a59c9010d643c85e"
  param.iterations: "sha256:1f6005b53cd56bb9"
  param.rungs: "sha256:ea2cc2f9d20b751c"
  param.steps: "sha256:8ebbfb47579a3cd0"
  motivation: "sha256:e69dec409291ac05"
  steps: "sha256:dc14e0c35cbf8432"
  complexity-interpretation: "sha256:bb0c052bf4e9334b"
  experiment: "sha256:f252145b43965800"
  teaching: "sha256:f78b53309706a8e9"
  accessibility: "sha256:7f08628b5a862fc9"
  objective.digits-double: "sha256:3a99e7236635b6a5"
  objective.measure-the-order: "sha256:6b13c524a135a48e"
  objective.build-a-logarithm: "sha256:9ff522ecdca8287b"
  objective.ln10-appears: "sha256:1d9be3e23961cafd"
  misconception.fixed-gain-per-step: "sha256:55100d9056c9cc56"
  misconception.secant-is-slow-newton: "sha256:7249b051485eba11"
  misconception.logarithm-needs-a-series: "sha256:fd16008c553ed750"
---

## title

Odmocniny a logaritmy ručně

## summary

√a a log₁₀ a jen z celočíselné aritmetiky: Newtonova iterace, metoda sečen a půlení intervalu pro x² = a
proti odmocnině získané tužkovou metodou a Feynmanův žebřík odmocnin z 10, jeden bit log₁₀ a na příčku,
proti řadě pro atanh.

## explanation

Každé číslo je celé číslo násobené S = 10^digits (pevná řádová čárka), přesně jak je drží tabule, ale
v 64bitových celých číslech, takže `digits` je nejvýš 8, zatímco tabule jich nese 200 a 120: iterace jsou
při této přesnosti stejné jako na tabuli. Odmocniny: x² = a je X² = T pro X = x·S a T = a·S²; Newton
počítá X ← (X + T/X)/2 od S, metoda sečen od S a a·S, půlení drží interval [S, a·S] po `steps` půlení;
referencí je ⌊√T⌋ tužkovou metodou, po dvou číslicích, a `reference_holds` říká, že r² ≤ T < (r + 1)².
Správné číslice jsou log₁₀ r − log₁₀ |X − r|, nejvýš `digits`, ve dvojité přesnosti; poměry a rychlosti se
čtou stejně jako na tabuli. Žebřík: příčka k je ⌊√(r_{k−1}·S)⌋ od r_0 = 10·S, takže r_k ≈ 10^(1/2^k);
každou příčkou, která se vejde pod to, co z a zbývá, se vydělí a přičte se bit 1/2^k; `ladder_corrected`
přičítá Feynmanovo δ/ln 10, kde ln 10 ≈ 2^k(r_k − S) pochází ze samotného žebříku. `steps` staví Newtona
a metodu sečen vedle sebe: každou iteraci s jejími správnými číslicemi.

Správné číslice, poměry a rychlosti se zaokrouhlují na devět desetinných míst, takže poslední bit log₁₀
na dané platformě nikdy nezmění zaznamenaný výsledek.

Při 8 číslicích se údaje, které tabule čte hluboko ve svých 200 (rychlost půlení přes stovky kroků, poměry
číslic před stropem, poměr chyb ln 10 na poslední příčce), nasytí: jsou to čísla tabule při této
přesnosti, ne její údaje na 200 číslic.

## complexity

O(log D) Newtonových iterací pro D číslic, každá s jedním dělením D-ciferných čísel; půlení potřebuje asi
3,3 D kroků

## motivation

Odmocninu i logaritmus lze spočítat pouhou aritmetikou a celý příběh je v tom, jak rychle číslice
přibývají. Před kapesními kalkulačkami se tak dělaly logaritmické tabulky, lidmi, kteří roky sčítali a
dělili. Richard Feynman ve svých přednáškách takovou tabulku znovu postaví z deseti odmocnin z 10,
počítaných jedna z druhé.

## steps

1. Chcete-li √a, hádejte 1. Je-li odhad malý, a dělené odhadem je velké, takže vezměte střed obou a opakujte: to je Newtonův způsob.
2. Metoda sečen vede posledními dvěma odhady přímku a jde tam, kde přímka protne nulu.
3. Půlení drží kolem odmocniny interval, dělí ho napůl a špatnou polovinu zahodí.
4. Pro log₁₀ a vezměte odmocninu z 10, pak odmocninu z ní a tak dál: to je 10 na ½, ¼, ⅛…
5. Vydělte a každou z nich, která se ještě vejde. Každá taková přidá k logaritmu svůj exponent.
6. Zbytek je blízko 1 a jeho logaritmus je přibližně přebytek dělený ln 10: přičtěte i ten.

```math
x \leftarrow \frac{1}{2} \left( x + \frac{a}{x} \right)
```

Newtonův krok je střed mezi odhadem x a číslem a děleným tímto odhadem.

```math
\log_{10} a \approx \sum_k 2^{-k} + \frac{q - 1}{\ln 10}
```

Logaritmus a sčítá exponenty odmocnin, které se vešly, a to málo, o co je poslední podíl q větší než 1,
děleno přirozeným logaritmem 10.

## complexity-interpretation

Newton každým krokem zdvojnásobí počet správných číslic, takže dvojnásobná přesnost stojí o krok víc.
Metoda sečen je násobí asi 1,6. Půlení a žebřík získají jeden bit na krok, tedy asi tři kroky na každou
desetinnou číslici, ať je číslo jakékoli.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?lang=cs) a
spusťte níže uvedený požadavek. Newtonovy iterace jdou 1,5, 1,416666, 1,414215 a 1,414213, zatímco půlení
je po čtyřech krocích teprve na 1,375. Potom nastavte `a` na 4: odmocnina je celé číslo a Newton na ni
dopadne přesně.

```json input
{"a":2,"digits":6,"iterations":8,"steps":30,"rungs":12}
```

## teaching

Nechte třídu najít √2 na papíře se zlomky: 3/2, 17/12, 577/408. Tři dělení dají pět správných desetinných
míst, což překvapí každého. První rozbité cvičení změní v průměru jedinou váhu; metoda se pořád ustálí, ale
na špatném čísle. Druhé odčítá tam, kde logaritmus chce dělení.

## accessibility

Stopa je tabulka s jedním řádkem na iteraci: obě iterace a jejich správné číslice jako čísla. Tabule uvádí
poměry číslic, rychlosti i reference jako údaje v textu vedle křivek. Pokus i číslo se volí v nabídkách,
které fungují z klávesnice.

## objective.digits-double

Spustit Newtonovu iteraci x ← (x + a/x)/2 a sledovat, jak se správné číslice √a s každým krokem zdvojnásobí,
jakmile jich je několik.

## objective.measure-the-order

Změřit řád konvergence jako poměr správných číslic dvou po sobě jdoucích iterací a porovnat Newtonovu 2,
1,618 metody sečen a jediný bit půlení.

## objective.build-a-logarithm

Sestavit log₁₀ a z postupných odmocnin z 10, jeden bit na příčku, a vidět, jak oprava δ/ln 10 zdvojnásobí
počet číslic získaných na příčku.

## objective.ln10-appears

Vidět, jak se samo objeví ln 10 jako 2ᵏ(10^(1/2ᵏ) − 1).

## misconception.fixed-gain-per-step

Newtonova metoda nezískává s každým krokem pevný počet číslic; zdvojnásobí počet, který má, takže první
kroky ze špatného začátku nepřinesou skoro nic.

## misconception.secant-is-slow-newton

Metoda sečen není Newton pomalejší o konstantu; její řád je zlatý řez, takže se číslice s každým krokem
násobí 1,618.

## misconception.logarithm-needs-a-series

Logaritmus na začátku nepotřebuje řadu; stačí odmocniny a dělení a přibývá po jednom bitu.

## exercise.lean-on-the-old-guess

Dejte v Newtonově průměru staré iteraci dvojnásobnou váhu, jako by šlo o třetí odmocninu, výpočet spusťte a
přečtěte si, které vlastnosti nezávislé orákulum označí. Kde se iterace ustálí a jak rychle číslice
přibývají?

## exercise.subtract-the-rung

Každou příčku, která se vejde, od čísla odečtěte, místo abyste jí dělili. Logaritmus mění součiny na
součty; co teď dávají bity dohromady?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.number-and-precision-in-range

a je celé číslo od 2 do 9, digits od 2 do 8, iterations od 1 do 30, steps od 1 do 400 a rungs od 2 do
trojnásobku digits.

## property.root-found-in-exact-integers

referencí je největší celé číslo, jehož druhá mocnina je nejvýš a · 10^(2 · digits)

## property.iterates-computed-without-overflow

iterace Newtonovy metody, metody sečen i půlení odpovídají stejným pravidlům v neomezených celých číslech

## property.ladder-climbed-rung-by-rung

příčky, bity, součty, opravy a odhady ln 10 odpovídají žebříku v neomezených celých číslech a reference
jsou logaritmy platformy

## property.digits-and-rates-measured

správné číslice všech hodnot, jejich poměry a rychlosti odpovídají novému změření z uvedených hodnot

## property.steps-trace-repeats-the-iterates

kroky staví iterace Newtonovy metody a metody sečen vedle sebe, každou s jejími správnými číslicemi

## formal.scope

Lean dokazuje, že mez pro referenční odmocninu určuje jediné celé číslo, že žádná Newtonova iterace po
první pod ni neklesne a že půlení drží svůj interval, a formuluje odmocninu i oba seznamy iterací každého
referenčního případu; řády konvergence ani logaritmy dokázané nejsou a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## param.a

číslo, jehož odmocnina a logaritmus se počítají

## param.digits

nesené desetinné číslice, S = 10^digits

## param.iterations

iterace Newtonovy metody a metody sečen

## param.steps

kroky půlení

## param.rungs

příčky žebříku, nejvýš 3·digits
