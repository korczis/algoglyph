---
schema: algoglyph.i18n/v1
id: horner-evaluation
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:992c60695d6070f9"
  summary: "sha256:4e237c7bddaf5661"
  explanation: "sha256:720627fe31bf452e"
  complexity: "sha256:9a52daefbca1292d"
  exercise.add-before-multiplying: "sha256:90fde144ae7d52cc"
  exercise.wrong-count: "sha256:abb9a5185d40e58c"
  exercise.check-lies: "sha256:581a5cfcf8b81d79"
  precondition.polynomial-is-integers: "sha256:4d8b9a22b98f3d43"
  precondition.values-stay-exact: "sha256:60ed607e89c850e2"
  property.values-match-power-sum: "sha256:44dd40f0440bcf4e"
  property.nested-rows-replay: "sha256:761e8c9da8d858f1"
  property.methods-agree: "sha256:7e17f08b962c928d"
  property.operation-counts: "sha256:b17d4560053db810"
  formal.scope: "sha256:84030e1bccf60277"
  param.coefficients: "sha256:57f4c2ef3fdc8d3e"
  param.points: "sha256:20dcb97548adad9b"
  motivation: "sha256:77d71acb30d94437"
  steps: "sha256:b247330f81c8df70"
  complexity-interpretation: "sha256:708e9c6b84c221e5"
  experiment: "sha256:b61713a53e8433d8"
  teaching: "sha256:9017b4814e726440"
  accessibility: "sha256:3d76662f111cf12d"
  objective.nesting: "sha256:5d1e630d72f293d6"
  objective.partial-values: "sha256:202608b0a0382daa"
  objective.compare-counts: "sha256:2947bdcef8b23bab"
  misconception.powers-first: "sha256:2046bd50dfc5dc3b"
  misconception.different-result: "sha256:2123e05a64a657a8"
  misconception.reading-order: "sha256:fc0cc26a5f3eb796"
---

## title

Hornerovo schéma

## summary

Vyhodnotí p(x) = a0 + a1·x + … + an·x^n v každém bodě postupným vytýkáním od nejvyššího
koeficientu: b_n = a_n, b_k = b_{k+1}·x + a_k a p(x) = b_0. Jedno vyhodnocení stojí n násobení a
n sčítání. Když se mocniny počítají průběžně, je to 2n − 1 násobení, a když se každá počítá znovu
od začátku, n(n + 1)/2. Sčítání je ve všech třech případech n.

## explanation

Koeficienty i body jsou celá čísla, takže je každá metoda přesná a všechny se shodnou do poslední
číslice. Požadavek je odmítnut, pokud by některá hodnota mohla překročit 2^53: nad touto mezí by ji
čtečka JSONu s dvojitou přesností zaokrouhlila. `values` obsahuje p v každém bodě, `nested` hodnoty
b_n … b_0 pro každý bod a počty operací platí pro jedno vyhodnocení i pro všechna dohromady.

## complexity

n násobení a n sčítání pro stupeň n

## motivation

Polynom se vyhodnocuje všude, kde se kreslí křivka, aproximuje funkce nebo čte číslo zapsané
číslicemi. Rozepsaný tvar `a₀ + a₁·x + … + aₙ·xⁿ` svádí k tomu počítat každou mocninu znovu, což
stojí n(n + 1)/2 násobení. Když se x opakovaně vytkne před závorku, zbude na každý koeficient jedno
násobení a jedno sčítání. Čtení čísla 4096 po číslicích, `((4·10 + 0)·10 + 9)·10 + 6`, je totéž
schéma pro x = 10.

## steps

1. Začněte vedoucím koeficientem: `b = aₙ`.
2. Pro k od n − 1 dolů k 0 vynásobte hodnotu x a přičtěte další koeficient: `b = b·x + aₖ`.
3. Po přičtení absolutního členu je `b` rovno p(x).
4. Opakujte pro každý bod. Balíček navíc každý bod vyhodnotí s průběžnými mocninami i s mocninami počítanými od začátku, aby bylo možné počty porovnat.

Po kroku pro aₖ jsou v hodnotě všechny koeficienty od aₖ výš, takže když k dojde k nule, nic nezbývá.

```math
b_n = a_n, \qquad b_k = b_{k+1}\,x + a_k
```

Hodnota začíná vedoucím koeficientem; každý krok ji vynásobí x a přičte další koeficient a.

```math
b_k = a_k + a_{k+1} x + \ldots + a_n x^{n-k}
```

Tolik hodnota obsahuje po kroku pro koeficient k; při k = 0 je to p(x).

## complexity-interpretation

Počet je přesný, nejde o mez: polynom stupně n stojí v každém bodě n násobení a n sčítání bez ohledu
na koeficienty. Pro stupeň 16 je to 16 násobení, zatímco s průběžnými mocninami 31 a s mocninami
počítanými od začátku 136. Počet bodů násobí všechny tři hodnoty stejně.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?lang=cs) a
spusťte níže uvedený referenční požadavek: x³ − 6x² + 11x − 6 je nulové v bodech 1, 2 a 3. Řádek
pole `nested` čtěte zleva doprava jako hodnoty postupného vytýkání. Potom přidejte koeficient a
sledujte, jak Hornerův počet vzroste o jednu, kdežto počet při mocninách od začátku o nový stupeň.

```json input
{"coefficients":[-6,11,-6,1],"points":[0,1,2,3,4]}
```

## teaching

Nechte studenty pro stupeň 3 nejdřív roznásobit závorky ručně, teprve potom ukažte cyklus a zeptejte
se, kam se poděly mocniny x. První rozbité cvičení přičítá dřív, než násobí: některé hodnoty vyjdou
náhodou správně (v bodě x = 0 vyjde vždy nula), takže jediný zkušební bod by chybu nemusel odhalit.
Druhé nechá všechny hodnoty správné a ohlásí špatný počet, a ukazuje tak, proč se výsledek posuzuje
pole po poli. Celá čísla tu udržují výpočet přesný; v plovoucí čárce se metody zaokrouhlují různě.

## accessibility

Výsledkem je tabulka čísel: jeden řádek pro každý bod s hodnotami od vedoucího koeficientu až po
p(x). Nic se nesděluje jen barvou. Tabule kreslí křivku a vedle ní jako čísla hodnoty vytýkání pro
právě zpracovaný bod; počty násobení a sčítání uvádí textem. Jezdcem kroků lze pohybovat šipkami.

## objective.nesting

Vytýkat x od vedoucího koeficientu tak, aby každý další koeficient stál jedno násobení a jedno
sčítání.

## objective.partial-values

Číst řádek b_n … b_0 jako mezivýsledky tohoto vytýkání, z nichž poslední je p(x).

## objective.compare-counts

Porovnat n násobení s 2n − 1 při průběžných mocninách a s n(n + 1)/2, když se každá mocnina počítá
znovu.

## misconception.powers-first

Mocniny x je nutné znát dřív, než lze členy sečíst; vytýkání přitom samostatnou mocninu x nikdy
nevytvoří.

## misconception.different-result

Méně násobení znamená jiný výsledek; nad celými čísly dají všechny tři metody totéž číslo.

## misconception.reading-order

Koeficienty se čtou od absolutního členu nahoru; cyklus začíná vedoucím koeficientem a končí
absolutním členem.

## exercise.add-before-multiplying

Přičtěte další koeficient před vynásobením x místo po něm, výpočet spusťte a přečtěte si, které
vlastnosti nezávislé orákulum označí.

## exercise.wrong-count

Vydávejte počet násobení metody počítané od začátku za Hornerův. Všechny hodnoty zůstanou správné;
která vlastnost výsledek přesto odmítne?

## exercise.check-lies

První rozbitý cyklus s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku
projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.polynomial-is-integers

coefficients obsahuje 1 až 17 celých čísel od nejnižší mocniny a points 1 až 256 celých čísel.

## precondition.values-stay-exact

Součet absolutních hodnot koeficientů krát max(1, |x|)^n nepřekročí v žádném bodě 2^53, takže je
každý mezivýsledek přesný.

## property.values-match-power-sum

hodnota v každém bodě je součet a_k krát x^k, přičemž se každá mocnina počítá samostatně

## property.nested-rows-replay

každý řádek začíná vedoucím koeficientem, každá další hodnota je předchozí krát x plus další
koeficient a řádek končí hodnotou p(x)

## property.methods-agree

tři metody se nikde neliší: výpočet je přesný

## property.operation-counts

n násobení a n sčítání na jedno vyhodnocení, proti 2n − 1 s průběžnými mocninami a n(n + 1)/2 od
začátku, a součty přes všechny body

## formal.scope

Lean pro vlastní cyklus nad celými čísly dokazuje, že Hornerovo schéma dává v každém bodě součet
mocnin a že stojí n násobení a n sčítání, a každý referenční případ formuluje jako větu; nic
nedokazuje, že algorithm.rhai počítá právě tento model.

## param.coefficients

a0 … an od nejnižší mocniny, stupeň nejvýše 16

## param.points

celočíselné body x, ve kterých se p vyhodnotí
