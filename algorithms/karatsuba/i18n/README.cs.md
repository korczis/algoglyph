---
# Derived by `node scripts/i18n.mjs --write` from algorithms/karatsuba (i18n/*.md, algorithm.rhai, contract.json), algorithms/karatsuba/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: karatsuba
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Násobení polynomů metodou rozděl a panuj

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/karatsuba?file=algorithms%2Fkaratsuba%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Karatsubův součin dvou seznamů koeficientů: oba činitele se rozdělí na poloviny, x = x0 + x1·t^h, a
rekurzivně se spočítají tři součiny poloviční velikosti, x0·y0, x1·y1 a (x0 + x1)(y0 + y1). Prostřední
člen z nich plyne dvěma odečteními; školní metoda by potřebovala součiny čtyři.

## Proč na tom záleží

Ruční násobení dvou dlouhých čísel nebo polynomů projde každou dvojici číslic: dvojnásobná délka
znamená čtyřnásobnou práci. Anatolij Karacuba v roce 1960 zjistil, že stačí tři součiny poloviční
velikosti tam, kde školní metoda potřebuje čtyři. Byl to první důkaz, že násobení může růst pomaleji
než druhá mocnina délky. Knihovny pro velká celá čísla tuto metodu dodnes používají v pásmu mezi
školním násobením a Fourierovými metodami.

## Jak to funguje

Koeficienty jsou zapsány od nejnižší mocniny. Oba činitele se doplní nulami na stejnou mocninu dvou
n = 2^k, takže rekurze po k úrovních dojde k jednotlivým koeficientům a stojí přesně 3^k násobení,
kdežto školní metoda len(a)·len(b). Volání na s koeficientech započítá s sčítání pro oba součty
polovin a pět na každý z s − 1 koeficientů dílčích součinů při jejich skládání, celkem 6s − 5, stejně
jako počítadlo tabule. Jsou-li koeficienty desítkové číslice (každá 0 až 9), je součin po přenosech
součinem obou celých čísel, která číslice zapisují, `integer`; v seznamech je nejméně významná číslice
první. `steps` má jeden řádek pro každou hloubku rekurze, od celých činitelů až po jednotlivé
koeficienty: volání je vždy třikrát víc a mají poloviční velikost.

### Krok za krokem

1. Doplňte oba činitele nulami na stejnou mocninu dvou, n = 2^k.
2. Činitele o jednom koeficientu vynásobte přímo.
3. Jinak oba rozdělte na poloviny `x0`, `x1` a `y0`, `y1`.
4. Rekurzivně spočítejte tři součiny: `x0·y0`, `x1·y1` a `(x0 + x1)·(y0 + y1)`.
5. Prostřední člen je třetí součin bez obou prvních; všechny tři části sečtěte na pozicích 0, h a 2h.
6. Jsou-li koeficienty desítkové číslice, proveďte přenosy a získejte celé číslo.

Třetí součin obsahuje všechny čtyři součiny polovin, takže po odečtení prvních dvou zbude přesně
prostřední člen.

```math
x = x_0 + x_1 t^h, \qquad y = y_0 + y_1 t^h
```

Každý činitel je dolní polovina a horní polovina, která stojí o h míst výš.

```math
(x_0 + x_1)(y_0 + y_1) - x_0 y_0 - x_1 y_1 = x_0 y_1 + x_1 y_0
```

Třetí součin bez obou prvních je prostřední člen.

## Předpoklady

- a i b obsahují 1 až 256 celých čísel v rozmezí ±1 000 000 od nejnižší mocniny.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | seznam celých čísel | `[5, 2, 9, 5, … 8 položek]` | nejvýše 256 položek | koeficienty prvního činitele od nejnižší mocniny, každý v rozmezí ±1 000 000 |
| `b` | seznam celých čísel | `[3, 5, 7, 7, … 8 položek]` | nejvýše 256 položek | koeficienty druhého činitele od nejnižší mocniny, každý v rozmezí ±1 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `additions` | celé číslo |
| `integer` | text |
| `levels` | celé číslo |
| `multiplications` | celé číslo |
| `n` | celé číslo |
| `product` | seznam celých čísel |
| `schoolbook` | celé číslo |
| `steps` | seznam záznamů (additions, calls, depth, multiplications, size) |

## Složitost

**3^lg n = n^1,585 násobení pro n koeficientů**

Počet je přesný: 3^k násobení pro 2^k koeficientů, takže dvojnásobná délka práci ztrojnásobí, zatímco
školní metoda ji zčtyřnásobí. Pro 32 koeficientů je to 243 proti 1 024. Sčítání ale přibývá také,
`6s − 5` v každém volání na s koeficientech, a u krátkých činitelů úsporu převáží; proto knihovny pod
určitou délkou přecházejí na školní metodu.

## Cíle učení

- Rozdělit oba činitele na poloviny a najít prostřední koeficienty ze tří součinů poloviční velikosti místo čtyř.
- Číst každý řádek jako jednu hloubku rekurze, která má třikrát víc volání než řádek nad ní a poloviční velikost.
- Vysvětlit, proč je počet násobení pro 2^k koeficientů roven 3^k a že se úspora platí sčítáním.

## Časté omyly

- Prostřední člen potřebuje dva vlastní součiny; ve skutečnosti ho dá jeden součin obou součtů a dvě odečtení.
- Méně násobení znamená méně práce při každé velikosti; u krátkých činitelů však sčítání navíc stojí víc, než kolik se ušetří.
- Koeficienty jsou číslice, takže se musí přenášet; součin polynomů žádný přenos nemá a přenosy jsou samostatný poslední krok.

## Cvičení

- **forget-a-subtraction** · Ponechte horní součin v prostředním členu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **drop-a-carry** · Provádějte přenosy tak, že nepřičtete, co předal předchozí sloupec. Koeficienty zůstanou správné; která vlastnost celé číslo odmítne?
- **check-lies** · První rozbitý součin s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/karatsuba?lang=cs) a spusťte níže
uvedený referenční požadavek, dva činitele o osmi desítkových číslicích. Čtěte `steps` odshora: 1, 3,
9 a 27 volání na 8, 4, 2 a 1 koeficientu. Potom k jednomu činiteli přidejte devátou číslici: oba se
doplní na 16 a počet násobení se naráz ztrojnásobí.

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

## Co kontroluje nezávislé orákulum

- `product-matches-convolution`: koeficienty jsou stejné jako u školní konvoluce
- `carried-integer-is-the-product`: jsou-li koeficienty desítkové číslice, je celé číslo po přenosech součinem obou čísel, jinak je prázdné
- `karatsuba-depth-rows-replay`: každá hloubka má třikrát víc volání než předchozí na poloviční velikosti a řádky dávají v součtu celkové počty
- `schoolbook-count`: počet násobení školní metody je součin obou délek

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro vlastní rekurzi nad seznamy celých čísel dokazuje, že součin má v každém celém bodě x hodnotu
součinu obou činitelů, že stojí 3^k násobení a že pro sčítání platí uzavřený vzorec, a každý referenční
případ formuluje jako větu pro jedno velké x; nic nedokazuje, že algorithm.rhai počítá právě tento
model.

## Poznámky pro výuku

Nechte studenty nejdřív vynásobit 99 krát 99 pomocí čtyř součinů a pak hledat ten, který lze ušetřit.
První rozbité cvičení ponechá horní součin v prostředním členu, takže jsou špatně koeficienty i celé
číslo. Druhé ztratí jen přenos: koeficienty zůstanou správné, a je tak vidět, že přenosy jsou
samostatný krok. Lean dokazuje rekurzi pro svůj model; samotný skript ověřují testy a nezávislá
konvoluce.

## Přístupnost

Stopa je tabulka čísel s jedním řádkem pro každou hloubku: kolik volání, na kolika koeficientech, s
kolika násobeními a sčítáními. Nic se nesděluje jen barvou. Tabule přehrává volání v pořadí, v jakém
končí, a koeficienty každého součinu vypisuje jako čísla; počty uvádí textem. Jezdcem kroků lze
pohybovat šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.karatsuba) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/karatsuba) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/karatsuba?file=algorithms%2Fkaratsuba%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}' \| just capabilities invoke algoglyph.karatsuba -` |
| HTTP | `POST /capabilities/algoglyph.karatsuba/invoke` (`just capabilities http`) |
| MCP | `algoglyph_karatsuba` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:34d0906384616b7df5e45282e2c28b9aaf4e1c5cbb6f82625ea82b464ddc1f67` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/karatsuba/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:b6d9b6c035a16dacc3a53e93897a92d300a649fd135823e9e1fd4dbfa5a50ab4` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
