---
# Derived by `node scripts/i18n.mjs --write` from algorithms/roots-and-logarithms (i18n/*.md, algorithm.rhai, contract.json), algorithms/roots-and-logarithms/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: roots-and-logarithms
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Odmocniny a logaritmy ručně

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?file=algorithms%2Froots-and-logarithms%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

√a a log₁₀ a jen z celočíselné aritmetiky: Newtonova iterace, metoda sečen a půlení intervalu pro x² = a
proti odmocnině získané tužkovou metodou a Feynmanův žebřík odmocnin z 10, jeden bit log₁₀ a na příčku,
proti řadě pro atanh.

## Proč na tom záleží

Odmocninu i logaritmus lze spočítat pouhou aritmetikou a celý příběh je v tom, jak rychle číslice
přibývají. Před kapesními kalkulačkami se tak dělaly logaritmické tabulky, lidmi, kteří roky sčítali a
dělili. Richard Feynman ve svých přednáškách takovou tabulku znovu postaví z deseti odmocnin z 10,
počítaných jedna z druhé.

## Jak to funguje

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

### Krok za krokem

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

## Předpoklady

- a je celé číslo od 2 do 9, digits od 2 do 8, iterations od 1 do 30, steps od 1 do 400 a rungs od 2 do trojnásobku digits.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | celé číslo | `2` | od 2, do 9 | číslo, jehož odmocnina a logaritmus se počítají |
| `digits` | celé číslo | `8` | od 2, do 8 | nesené desetinné číslice, S = 10^digits |
| `iterations` | celé číslo | `14` | od 1, do 30 | iterace Newtonovy metody a metody sečen |
| `rungs` | celé číslo | `24` | od 2, do 24 | příčky žebříku, nejvýš 3·digits |
| `steps` | celé číslo | `30` | od 1, do 400 | kroky půlení |

## Výstup

| Pole | Typ |
|---|---|
| `bisection` | seznam celých čísel |
| `bisection_rate` | číslo |
| `bits_rate` | číslo |
| `corrected_rate` | číslo |
| `digits_bisection` | seznam čísel |
| `digits_bits` | seznam čísel |
| `digits_corrected` | seznam čísel |
| `digits_newton` | seznam čísel |
| `digits_secant` | seznam čísel |
| `ladder_bits` | seznam celých čísel |
| `ladder_corrected` | seznam celých čísel |
| `ladder_ln10` | seznam celých čísel |
| `ladder_rungs` | seznam celých čísel |
| `ladder_sums` | seznam celých čísel |
| `ln10_error_ratio` | číslo |
| `ln10_reference` | celé číslo |
| `log10_reference` | celé číslo |
| `newton` | seznam celých čísel |
| `newton_ratio` |  |
| `reference` | celé číslo |
| `reference_holds` | ano, nebo ne |
| `scale` | celé číslo |
| `secant` | seznam celých čísel |
| `secant_ratio` |  |
| `steps` | seznam záznamů (k, newton, newton_digits, secant, secant_digits) |

## Složitost

**O(log D) Newtonových iterací pro D číslic, každá s jedním dělením D-ciferných čísel; půlení potřebuje asi
3,3 D kroků**

Newton každým krokem zdvojnásobí počet správných číslic, takže dvojnásobná přesnost stojí o krok víc.
Metoda sečen je násobí asi 1,6. Půlení a žebřík získají jeden bit na krok, tedy asi tři kroky na každou
desetinnou číslici, ať je číslo jakékoli.

## Cíle učení

- Spustit Newtonovu iteraci x ← (x + a/x)/2 a sledovat, jak se správné číslice √a s každým krokem zdvojnásobí, jakmile jich je několik.
- Změřit řád konvergence jako poměr správných číslic dvou po sobě jdoucích iterací a porovnat Newtonovu 2, 1,618 metody sečen a jediný bit půlení.
- Sestavit log₁₀ a z postupných odmocnin z 10, jeden bit na příčku, a vidět, jak oprava δ/ln 10 zdvojnásobí počet číslic získaných na příčku.
- Vidět, jak se samo objeví ln 10 jako 2ᵏ(10^(1/2ᵏ) − 1).

## Časté omyly

- Newtonova metoda nezískává s každým krokem pevný počet číslic; zdvojnásobí počet, který má, takže první kroky ze špatného začátku nepřinesou skoro nic.
- Metoda sečen není Newton pomalejší o konstantu; její řád je zlatý řez, takže se číslice s každým krokem násobí 1,618.
- Logaritmus na začátku nepotřebuje řadu; stačí odmocniny a dělení a přibývá po jednom bitu.

## Cvičení

- **lean-on-the-old-guess** · Dejte v Newtonově průměru staré iteraci dvojnásobnou váhu, jako by šlo o třetí odmocninu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Kde se iterace ustálí a jak rychle číslice přibývají?
- **subtract-the-rung** · Každou příčku, která se vejde, od čísla odečtěte, místo abyste jí dělili. Logaritmus mění součiny na součty; co teď dávají bity dohromady?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?lang=cs) a
spusťte níže uvedený požadavek. Newtonovy iterace jdou 1,5, 1,416666, 1,414215 a 1,414213, zatímco půlení
je po čtyřech krocích teprve na 1,375. Potom nastavte `a` na 4: odmocnina je celé číslo a Newton na ni
dopadne přesně.

```json input
{"a":2,"digits":6,"iterations":8,"steps":30,"rungs":12}
```

## Co kontroluje nezávislé orákulum

- `root-found-in-exact-integers`: referencí je největší celé číslo, jehož druhá mocnina je nejvýš a · 10^(2 · digits)
- `iterates-computed-without-overflow`: iterace Newtonovy metody, metody sečen i půlení odpovídají stejným pravidlům v neomezených celých číslech
- `ladder-climbed-rung-by-rung`: příčky, bity, součty, opravy a odhady ln 10 odpovídají žebříku v neomezených celých číslech a reference jsou logaritmy platformy
- `digits-and-rates-measured`: správné číslice všech hodnot, jejich poměry a rychlosti odpovídají novému změření z uvedených hodnot
- `steps-trace-repeats-the-iterates`: kroky staví iterace Newtonovy metody a metody sečen vedle sebe, každou s jejími správnými číslicemi

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že mez pro referenční odmocninu určuje jediné celé číslo, že žádná Newtonova iterace po
první pod ni neklesne a že půlení drží svůj interval, a formuluje odmocninu i oba seznamy iterací každého
referenčního případu; řády konvergence ani logaritmy dokázané nejsou a nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## Poznámky pro výuku

Nechte třídu najít √2 na papíře se zlomky: 3/2, 17/12, 577/408. Tři dělení dají pět správných desetinných
míst, což překvapí každého. První rozbité cvičení změní v průměru jedinou váhu; metoda se pořád ustálí, ale
na špatném čísle. Druhé odčítá tam, kde logaritmus chce dělení.

## Přístupnost

Stopa je tabulka s jedním řádkem na iteraci: obě iterace a jejich správné číslice jako čísla. Tabule uvádí
poměry číslic, rychlosti i reference jako údaje v textu vedle křivek. Pokus i číslo se volí v nabídkách,
které fungují z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":2,"digits":8,"iterations":14,"rungs":24,"steps":30}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.roots-and-logarithms) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/roots-and-logarithms) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/roots-and-logarithms?file=algorithms%2Froots-and-logarithms%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":2,"digits":8,"iterations":14,"rungs":24,"steps":30}' \| just capabilities invoke algoglyph.roots-and-logarithms -` |
| HTTP | `POST /capabilities/algoglyph.roots-and-logarithms/invoke` (`just capabilities http`) |
| MCP | `algoglyph_roots-and-logarithms` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:95e4b0352029eedc7023832ce092998e0b9eaa25fa7f11b116e08bc98a2e5056` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/roots-and-logarithms/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:41012d86717160fcee6329a3050ce7f345e9a885434a80284666c481794c2acb` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
