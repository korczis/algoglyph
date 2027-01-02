---
# Derived by `node scripts/i18n.mjs --write` from algorithms/strassen (i18n/*.md, algorithm.rhai, contract.json), algorithms/strassen/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: strassen
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Strassenovo násobení matic

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/strassen?file=algorithms%2Fstrassen%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

C = A·B pro dvě celočíselné matice n × n, kde n je mocnina dvou. Místo osmi součinů kvadrantů se
počítá Strassenových sedm součinů jejich součtů, a to rekurzivně až k jednotlivým prvkům, bez
předčasného ukončení.

## Proč na tom záleží

Násobení dvou matic podle definice stojí n³ násobení a dlouho se nečekalo, že by to šlo lépe. Volker
Strassen v roce 1969 ukázal, že dvě matice 2 × 2 potřebují sedm součinů, ne osm, a že jejich prvky
mohou být samy maticemi. Opakovaným použitím na bloky vychází n^2,807. Tím začalo hledání skutečného
exponentu, který dodnes neznáme.

## Jak to funguje

Sedm součinů: M1 = (A11 + A22)(B11 + B22), M2 = (A21 + A22) B11, M3 = A11 (B12 − B22),
M4 = A22 (B21 − B11), M5 = (A11 + A12) B22, M6 = (A21 − A11)(B11 + B12),
M7 = (A12 − A22)(B21 + B22); potom C11 = M1 + M4 − M5 + M7, C12 = M3 + M5, C21 = M2 + M4 a
C22 = M1 − M2 + M3 + M6.

Pro n = 2^k je to přesně 7^k násobení čísel, kdežto trojitý cyklus jich potřebuje n³, a 6(7^k − 4^k)
sčítání a odčítání: každá úroveň vytvoří deset součtů činitelů a osm skládacích součtů kvadrantů
poloviční velikosti, stejně jako je počítá tabule. Výpočet je přesný, celočíselný, takže se `c` prvek
po prvku rovná součinu z trojitého cyklu. `steps` má jeden řádek pro každou hloubku rekurze: volání
je vždy sedmkrát víc a pracují s bloky poloviční strany.

### Krok za krokem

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

## Předpoklady

- a i b jsou čtvercové matice stejné strany, která je mocninou dvou nejvýše 32, s celočíselnými prvky v rozmezí ±1 000 000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | [array] | `[[1, -4, 8, 0], [3, -4, -5, -2], [-3, 2, 4, 5], [2, 9, -3, 5]]` | nejvýše 32 položek | čtvercová matice zapsaná po řádcích, její strana je mocnina dvou; každý prvek v rozmezí ±1 000 000 |
| `b` | [array] | `[[7, -6, 3, -7], [-6, -5, -7, -6], [-7, -6, -1, -1], [1, 0, 8, -3]]` | nejvýše 32 položek | čtvercová matice stejné strany zapsaná po řádcích; každý prvek v rozmezí ±1 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `additions` | celé číslo |
| `c` | [array] |
| `levels` | celé číslo |
| `multiplications` | celé číslo |
| `n` | celé číslo |
| `steps` | seznam záznamů (additions, calls, depth, multiplications, size) |
| `triple_loop` | celé číslo |

## Složitost

**7^lg n = n^2,807 násobení, ale víc sčítání než trojitý cyklus**

Počty jsou přesné: 7^k násobení a 6(7^k − 4^k) sčítání pro stranu 2^k. Pro matice 32 × 32 je to
16 807 násobení proti 32 768 u trojitého cyklu, ale také 94 698 sčítání. Dvojnásobná strana stojí
sedmkrát víc násobení, ne osmkrát; vyplatí se to až u velkých bloků.

## Cíle učení

- Vytvořit sedm součinů ze součtů kvadrantů a složit z nich čtyři kvadranty matice C.
- Číst každý řádek jako jednu hloubku rekurze, která má sedmkrát víc volání než řádek nad ní a poloviční stranu.
- Vysvětlit, proč sedm součinů místo osmi dává n^2,807 násobení a co stojí 18 sčítání bloků navíc.

## Časté omyly

- Činitele součinu lze prohodit jako u čísel; násobení matic ale komutativní není, takže v každém součinu zůstává A vlevo.
- Méně násobení znamená rychlejší výpočet při každé velikosti; u malých bloků je převáží sčítání, proto praktické programy rekurzi ukončí dřív.
- Metoda je jen přibližná; nad celými čísly dává přesně stejné prvky jako trojitý cyklus.

## Cvičení

- **wrong-sign** · Přičtěte M5 k levému hornímu kvadrantu místo odečtení, výpočet spusťte a přečtěte si, kterou vlastnost nezávislé orákulum označí.
- **missed-additions** · Počítejte 17 sčítání bloků na volání místo 18. Matice zůstane správná; která vlastnost výsledek odmítne?
- **check-lies** · Znovu špatné znaménko, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/strassen?lang=cs) a spusťte níže
uvedený referenční požadavek. `steps` má dva řádky: jedno volání na straně 2 s 18 sčítáními a potom
sedm násobení jednotlivých prvků. Prohoďte `a` a `b`: matice se změní, protože násobení matic není
komutativní, kdežto počty zůstanou stejné.

```json input
{"a":[[1,2],[3,4]],"b":[[5,6],[7,8]]}
```

## Co kontroluje nezávislé orákulum

- `matrix-matches-row-by-column`: každý prvek je součin řádku matice A a sloupce matice B
- `strassen-depth-rows-replay`: každá hloubka má sedmkrát víc volání než předchozí na poloviční straně a řádky dávají v součtu celkové počty
- `triple-loop-count`: trojitý cyklus by provedl tolik násobení, kolik je třetí mocnina strany

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že vzorec se sedmi součiny se rovná obyčejnému součinu blokových matic 2 × 2 nad
libovolným okruhem, dále uzavřené vzorce obou počtů a každý referenční případ celou rekurzí; že je
rekurze správná pro každou velikost, dokázáno není a nic nedokazuje, že algorithm.rhai počítá právě
tento model.

## Poznámky pro výuku

Rozepište jeden kvadrant ručně, třeba C12 = M3 + M5, a nechte studenty vidět, jak se členy vyruší, než
uvěří zbytku. První rozbité cvičení otočí jedno znaménko a nezávislý součin řádku a sloupce matici
odmítne. Druhé nechá matici správnou, ale špatně spočítá sčítání, takže si toho všimne jen přehrání
řádků. Lean dokazuje vzorec se sedmi součiny pro bloky nad libovolným okruhem.

## Přístupnost

Stopa je tabulka čísel s jedním řádkem pro každou hloubku: kolik volání, na jaké straně, s kolika
násobeními a sčítáními. Nic se nesděluje jen barvou. Tabule počítá sedm součinů po jednom na krok,
obrysem označí kvadranty, které součin používá, a pojmenuje ho textem; počty uvádí v údajích. Jezdcem
kroků lze pohybovat šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":[[1,-4,8,0],[3,-4,-5,-2],[-3,2,4,5],[2,9,-3,5]],"b":[[7,-6,3,-7],[-6,-5,-7,-6],[-7,-6,-1,-1],[1,0,8,-3]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.strassen) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/strassen) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/strassen?file=algorithms%2Fstrassen%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":[[1,-4,8,0],[3,-4,-5,-2],[-3,2,4,5],[2,9,-3,5]],"b":[[7,-6,3,-7],[-6,-5,-7,-6],[-7,-6,-1,-1],[1,0,8,-3]]}' \| just capabilities invoke algoglyph.strassen -` |
| HTTP | `POST /capabilities/algoglyph.strassen/invoke` (`just capabilities http`) |
| MCP | `algoglyph_strassen` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:d7824ab4482500089b849e5c47c33ff70d15c1273520e213fea4c29dbbf1c99b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/strassen/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:d8a52c5094d30bf4d62d10e604c95cab4aaf8e26dc37255810d365e849769b33` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
