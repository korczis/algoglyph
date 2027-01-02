---
schema: algoglyph.i18n/v1
id: karatsuba
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:5af8600522d42b69"
  summary: "sha256:32ac45c8b4a4fe3a"
  explanation: "sha256:902380219f0f10b9"
  complexity: "sha256:ce47ec8eb17cbc3b"
  exercise.forget-a-subtraction: "sha256:925a277f479b6223"
  exercise.drop-a-carry: "sha256:f747c60c9aeb68e9"
  exercise.check-lies: "sha256:4916b94b2f7612f7"
  precondition.factors-are-integer-lists: "sha256:b34d32950dfcbb2c"
  property.product-matches-convolution: "sha256:f391495c3b40e4ad"
  property.carried-integer-is-the-product: "sha256:d3e2d4af2593e2b7"
  property.karatsuba-depth-rows-replay: "sha256:8d8d6b94a38910ad"
  property.schoolbook-count: "sha256:fa6bddcf6f91cd7a"
  formal.scope: "sha256:0fb4130b1dbbc8a4"
  param.a: "sha256:0d65c7644645eb42"
  param.b: "sha256:0e976f28dccc9f89"
  motivation: "sha256:347c95125680a4e0"
  steps: "sha256:c61c1d6108ce5828"
  complexity-interpretation: "sha256:b5d4e70415475be6"
  experiment: "sha256:b6c801285d61d77a"
  teaching: "sha256:29101ca11562db23"
  accessibility: "sha256:c8b646c2a0961581"
  objective.three-products: "sha256:e28d43f3534d934b"
  objective.read-depths: "sha256:b59455d75912bc10"
  objective.count: "sha256:af380dfcd8802ad4"
  misconception.middle-term: "sha256:3fb4c57c0d17f31d"
  misconception.always-faster: "sha256:0d1fd89bb4445811"
  misconception.carrying: "sha256:70191b7694ccc5ed"
---

## title

Násobení polynomů metodou rozděl a panuj

## summary

Karatsubův součin dvou seznamů koeficientů: oba činitele se rozdělí na poloviny, x = x0 + x1·t^h, a
rekurzivně se spočítají tři součiny poloviční velikosti, x0·y0, x1·y1 a (x0 + x1)(y0 + y1). Prostřední
člen z nich plyne dvěma odečteními; školní metoda by potřebovala součiny čtyři.

## explanation

Koeficienty jsou zapsány od nejnižší mocniny. Oba činitele se doplní nulami na stejnou mocninu dvou
n = 2^k, takže rekurze po k úrovních dojde k jednotlivým koeficientům a stojí přesně 3^k násobení,
kdežto školní metoda len(a)·len(b). Volání na s koeficientech započítá s sčítání pro oba součty
polovin a pět na každý z s − 1 koeficientů dílčích součinů při jejich skládání, celkem 6s − 5, stejně
jako počítadlo tabule. Jsou-li koeficienty desítkové číslice (každá 0 až 9), je součin po přenosech
součinem obou celých čísel, která číslice zapisují, `integer`; v seznamech je nejméně významná číslice
první. `steps` má jeden řádek pro každou hloubku rekurze, od celých činitelů až po jednotlivé
koeficienty: volání je vždy třikrát víc a mají poloviční velikost.

## complexity

3^lg n = n^1,585 násobení pro n koeficientů

## motivation

Ruční násobení dvou dlouhých čísel nebo polynomů projde každou dvojici číslic: dvojnásobná délka
znamená čtyřnásobnou práci. Anatolij Karacuba v roce 1960 zjistil, že stačí tři součiny poloviční
velikosti tam, kde školní metoda potřebuje čtyři. Byl to první důkaz, že násobení může růst pomaleji
než druhá mocnina délky. Knihovny pro velká celá čísla tuto metodu dodnes používají v pásmu mezi
školním násobením a Fourierovými metodami.

## steps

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

## complexity-interpretation

Počet je přesný: 3^k násobení pro 2^k koeficientů, takže dvojnásobná délka práci ztrojnásobí, zatímco
školní metoda ji zčtyřnásobí. Pro 32 koeficientů je to 243 proti 1 024. Sčítání ale přibývá také,
`6s − 5` v každém volání na s koeficientech, a u krátkých činitelů úsporu převáží; proto knihovny pod
určitou délkou přecházejí na školní metodu.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/karatsuba?lang=cs) a spusťte níže
uvedený referenční požadavek, dva činitele o osmi desítkových číslicích. Čtěte `steps` odshora: 1, 3,
9 a 27 volání na 8, 4, 2 a 1 koeficientu. Potom k jednomu činiteli přidejte devátou číslici: oba se
doplní na 16 a počet násobení se naráz ztrojnásobí.

```json input
{"a":[5,2,9,5,6,2,2,4],"b":[3,5,7,7,6,9,3,7]}
```

## teaching

Nechte studenty nejdřív vynásobit 99 krát 99 pomocí čtyř součinů a pak hledat ten, který lze ušetřit.
První rozbité cvičení ponechá horní součin v prostředním členu, takže jsou špatně koeficienty i celé
číslo. Druhé ztratí jen přenos: koeficienty zůstanou správné, a je tak vidět, že přenosy jsou
samostatný krok. Lean dokazuje rekurzi pro svůj model; samotný skript ověřují testy a nezávislá
konvoluce.

## accessibility

Stopa je tabulka čísel s jedním řádkem pro každou hloubku: kolik volání, na kolika koeficientech, s
kolika násobeními a sčítáními. Nic se nesděluje jen barvou. Tabule přehrává volání v pořadí, v jakém
končí, a koeficienty každého součinu vypisuje jako čísla; počty uvádí textem. Jezdcem kroků lze
pohybovat šipkami.

## objective.three-products

Rozdělit oba činitele na poloviny a najít prostřední koeficienty ze tří součinů poloviční velikosti
místo čtyř.

## objective.read-depths

Číst každý řádek jako jednu hloubku rekurze, která má třikrát víc volání než řádek nad ní a poloviční
velikost.

## objective.count

Vysvětlit, proč je počet násobení pro 2^k koeficientů roven 3^k a že se úspora platí sčítáním.

## misconception.middle-term

Prostřední člen potřebuje dva vlastní součiny; ve skutečnosti ho dá jeden součin obou součtů a dvě
odečtení.

## misconception.always-faster

Méně násobení znamená méně práce při každé velikosti; u krátkých činitelů však sčítání navíc stojí
víc, než kolik se ušetří.

## misconception.carrying

Koeficienty jsou číslice, takže se musí přenášet; součin polynomů žádný přenos nemá a přenosy jsou
samostatný poslední krok.

## exercise.forget-a-subtraction

Ponechte horní součin v prostředním členu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí.

## exercise.drop-a-carry

Provádějte přenosy tak, že nepřičtete, co předal předchozí sloupec. Koeficienty zůstanou správné;
která vlastnost celé číslo odmítne?

## exercise.check-lies

První rozbitý součin s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku
projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.factors-are-integer-lists

a i b obsahují 1 až 256 celých čísel v rozmezí ±1 000 000 od nejnižší mocniny.

## property.product-matches-convolution

koeficienty jsou stejné jako u školní konvoluce

## property.carried-integer-is-the-product

jsou-li koeficienty desítkové číslice, je celé číslo po přenosech součinem obou čísel, jinak je
prázdné

## property.karatsuba-depth-rows-replay

každá hloubka má třikrát víc volání než předchozí na poloviční velikosti a řádky dávají v součtu
celkové počty

## property.schoolbook-count

počet násobení školní metody je součin obou délek

## formal.scope

Lean pro vlastní rekurzi nad seznamy celých čísel dokazuje, že součin má v každém celém bodě x hodnotu
součinu obou činitelů, že stojí 3^k násobení a že pro sčítání platí uzavřený vzorec, a každý referenční
případ formuluje jako větu pro jedno velké x; nic nedokazuje, že algorithm.rhai počítá právě tento
model.

## param.a

koeficienty prvního činitele od nejnižší mocniny, každý v rozmezí ±1 000 000

## param.b

koeficienty druhého činitele od nejnižší mocniny, každý v rozmezí ±1 000 000
