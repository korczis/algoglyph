---
schema: algoglyph.i18n/v1
id: strassen
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:73383515148779e6"
  summary: "sha256:45e94ca7ac9940aa"
  explanation: "sha256:a957f9a5a0689154"
  complexity: "sha256:d0649695133f7866"
  exercise.wrong-sign: "sha256:9cd5a8cfb42a7b6b"
  exercise.missed-additions: "sha256:802c4f84ecba95fd"
  exercise.check-lies: "sha256:9bd210353f76d248"
  precondition.operands-are-square-powers-of-two: "sha256:8704dcefe5c6111d"
  property.matrix-matches-row-by-column: "sha256:ebc88dcfdc6f0465"
  property.strassen-depth-rows-replay: "sha256:c15c04c4007e6eda"
  property.triple-loop-count: "sha256:ace4bccc303f50cb"
  formal.scope: "sha256:57f73b9e56a4aaea"
  param.a: "sha256:9d09753147567040"
  param.b: "sha256:b9735fedf1a11b7b"
  motivation: "sha256:938b8cc5699d8d63"
  steps: "sha256:51d1bf3c59f77cb3"
  complexity-interpretation: "sha256:8e7c74f2e3eee246"
  experiment: "sha256:fe4c6bab85270586"
  teaching: "sha256:a9b2027189c22bbb"
  accessibility: "sha256:4101e12ed6c05e26"
  objective.seven-products: "sha256:06dc96df20afc70c"
  objective.read-depths: "sha256:bf9c0f806ec58e92"
  objective.exponent: "sha256:facfecb0b1c19621"
  misconception.commuting: "sha256:db276108483fe8d5"
  misconception.always-faster: "sha256:cf295cbaf7b9984d"
  misconception.approximate: "sha256:c7e6f41092e0be65"
---

## title

Strassenovo násobení matic

## summary

C = A·B pro dvě celočíselné matice n × n, kde n je mocnina dvou. Místo osmi součinů kvadrantů se
počítá Strassenových sedm součinů jejich součtů, a to rekurzivně až k jednotlivým prvkům, bez
předčasného ukončení.

## explanation

Sedm součinů: M1 = (A11 + A22)(B11 + B22), M2 = (A21 + A22) B11, M3 = A11 (B12 − B22),
M4 = A22 (B21 − B11), M5 = (A11 + A12) B22, M6 = (A21 − A11)(B11 + B12),
M7 = (A12 − A22)(B21 + B22); potom C11 = M1 + M4 − M5 + M7, C12 = M3 + M5, C21 = M2 + M4 a
C22 = M1 − M2 + M3 + M6.

Pro n = 2^k je to přesně 7^k násobení čísel, kdežto trojitý cyklus jich potřebuje n³, a 6(7^k − 4^k)
sčítání a odčítání: každá úroveň vytvoří deset součtů činitelů a osm skládacích součtů kvadrantů
poloviční velikosti, stejně jako je počítá tabule. Výpočet je přesný, celočíselný, takže se `c` prvek
po prvku rovná součinu z trojitého cyklu. `steps` má jeden řádek pro každou hloubku rekurze: volání
je vždy sedmkrát víc a pracují s bloky poloviční strany.

## complexity

7^lg n = n^2,807 násobení, ale víc sčítání než trojitý cyklus

## motivation

Násobení dvou matic podle definice stojí n³ násobení a dlouho se nečekalo, že by to šlo lépe. Volker
Strassen v roce 1969 ukázal, že dvě matice 2 × 2 potřebují sedm součinů, ne osm, a že jejich prvky
mohou být samy maticemi. Opakovaným použitím na bloky vychází n^2,807. Tím začalo hledání skutečného
exponentu, který dodnes neznáme.

## steps

1. Rozdělte oba operandy na čtyři kvadranty poloviční strany.
2. Vytvořte deset součtů a rozdílů kvadrantů, tedy činitele sedmi součinů.
3. Spočítejte M1 až M7, každý stejnou metodou; jednotlivé prvky vynásobte přímo.
4. Osmi dalšími sčítáními a odčítáními složte ze součinů kvadranty matice C.

Členy, které do kvadrantu nepatří, se vyruší bez ohledu na hodnoty prvků, pokud v každém součinu
zůstane činitel z A vlevo.

```math
M_3 = A_{11}(B_{12} - B_{22}), \qquad M_5 = (A_{11} + A_{12})\,B_{22}, \qquad C_{12} = M_3 + M_5 = A_{11} B_{12} + A_{12} B_{22}
```

Jeden kvadrant jako příklad: v součtu třetího a pátého součinu se oba členy s A11 a B22 vyruší a zbude
kvadrant podle definice.

## complexity-interpretation

Počty jsou přesné: 7^k násobení a 6(7^k − 4^k) sčítání pro stranu 2^k. Pro matice 32 × 32 je to
16 807 násobení proti 32 768 u trojitého cyklu, ale také 94 698 sčítání. Dvojnásobná strana stojí
sedmkrát víc násobení, ne osmkrát; vyplatí se to až u velkých bloků.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/strassen?lang=cs) a spusťte níže
uvedený referenční požadavek. `steps` má dva řádky: jedno volání na straně 2 s 18 sčítáními a potom
sedm násobení jednotlivých prvků. Prohoďte `a` a `b`: matice se změní, protože násobení matic není
komutativní, kdežto počty zůstanou stejné.

```json input
{"a":[[1,2],[3,4]],"b":[[5,6],[7,8]]}
```

## teaching

Rozepište jeden kvadrant ručně, třeba C12 = M3 + M5, a nechte studenty vidět, jak se členy vyruší, než
uvěří zbytku. První rozbité cvičení otočí jedno znaménko a nezávislý součin řádku a sloupce matici
odmítne. Druhé nechá matici správnou, ale špatně spočítá sčítání, takže si toho všimne jen přehrání
řádků. Lean dokazuje vzorec se sedmi součiny pro bloky nad libovolným okruhem.

## accessibility

Stopa je tabulka čísel s jedním řádkem pro každou hloubku: kolik volání, na jaké straně, s kolika
násobeními a sčítáními. Nic se nesděluje jen barvou. Tabule počítá sedm součinů po jednom na krok,
obrysem označí kvadranty, které součin používá, a pojmenuje ho textem; počty uvádí v údajích. Jezdcem
kroků lze pohybovat šipkami.

## objective.seven-products

Vytvořit sedm součinů ze součtů kvadrantů a složit z nich čtyři kvadranty matice C.

## objective.read-depths

Číst každý řádek jako jednu hloubku rekurze, která má sedmkrát víc volání než řádek nad ní a
poloviční stranu.

## objective.exponent

Vysvětlit, proč sedm součinů místo osmi dává n^2,807 násobení a co stojí 18 sčítání bloků navíc.

## misconception.commuting

Činitele součinu lze prohodit jako u čísel; násobení matic ale komutativní není, takže v každém
součinu zůstává A vlevo.

## misconception.always-faster

Méně násobení znamená rychlejší výpočet při každé velikosti; u malých bloků je převáží sčítání, proto
praktické programy rekurzi ukončí dřív.

## misconception.approximate

Metoda je jen přibližná; nad celými čísly dává přesně stejné prvky jako trojitý cyklus.

## exercise.wrong-sign

Přičtěte M5 k levému hornímu kvadrantu místo odečtení, výpočet spusťte a přečtěte si, kterou vlastnost
nezávislé orákulum označí.

## exercise.missed-additions

Počítejte 17 sčítání bloků na volání místo 18. Matice zůstane správná; která vlastnost výsledek
odmítne?

## exercise.check-lies

Znovu špatné znaménko, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.operands-are-square-powers-of-two

a i b jsou čtvercové matice stejné strany, která je mocninou dvou nejvýše 32, s celočíselnými prvky v
rozmezí ±1 000 000.

## property.matrix-matches-row-by-column

každý prvek je součin řádku matice A a sloupce matice B

## property.strassen-depth-rows-replay

každá hloubka má sedmkrát víc volání než předchozí na poloviční straně a řádky dávají v součtu celkové
počty

## property.triple-loop-count

trojitý cyklus by provedl tolik násobení, kolik je třetí mocnina strany

## formal.scope

Lean dokazuje, že vzorec se sedmi součiny se rovná obyčejnému součinu blokových matic 2 × 2 nad
libovolným okruhem, dále uzavřené vzorce obou počtů a každý referenční případ celou rekurzí; že je
rekurze správná pro každou velikost, dokázáno není a nic nedokazuje, že algorithm.rhai počítá právě
tento model.

## param.a

čtvercová matice zapsaná po řádcích, její strana je mocnina dvou; každý prvek v rozmezí ±1 000 000

## param.b

čtvercová matice stejné strany zapsaná po řádcích; každý prvek v rozmezí ±1 000 000
