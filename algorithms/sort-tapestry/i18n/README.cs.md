---
# Derived by `node scripts/i18n.mjs --write` from algorithms/sort-tapestry (i18n/*.md, algorithm.rhai, contract.json), algorithms/sort-tapestry/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: sort-tapestry
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Tapiserie řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?file=algorithms%2Fsort-tapestry%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Seřadí jeden řádek nezáporných celočíselných klíčů každým z algoritmů tapiserie (bublinkové, koktejlové,
vkládáním, výběrem, Shellovo s Ciurovými kroky, hřebenové, Lomutův quicksort, haldou, slučováním zdola a
radix LSD v základu 4) a postaví jejich náklady vedle sebe, počítané stejně, jako je počítá tapiserie.

## Proč na tom záleží

Pro zábavu neřadí nikdo, ale databáze, tabulky a vyhledávače to dělají celý den a volba metody záleží na
tom, co je drahé: porovnat dva klíče, nebo je přesunout. Tapiserie nechá každou metodu pracovat na stejných
zamíchaných řádcích, takže vzory se dají srovnat jako látka a účty jako čísla.

## Jak to funguje

Každý řádek `algorithms` je jeden algoritmus nad stejnými klíči: jeho porovnání a zápisy, přičemž výměna
jsou dva zápisy a umístění při slučování nebo v radixu jeden, a klíče, které zanechá. Kvadratická řazení
platí n(n − 1)/2 porovnání nebo téměř tolik, řazení typu n log n zhruba n lg n a radix vůbec žádné: jeden
průchod o n zápisech na každou číslici největšího klíče v základu 4.

### Krok za krokem

1. Vezměte jeden řádek klíčů a každé metodě dejte vlastní kopii.
2. Metodu spusťte a každé porovnání dvou klíčů počítejte jako jedno.
3. Každý klíč zapsaný do řádku počítejte jako jeden zápis, výměna jsou tedy dva.
4. Postavte účty vedle sebe: deset metod, stejný seřazený řádek, deset cen.
5. Opakujte s řádkem už seřazeným, obráceným nebo plným shod a sledujte, čí účet se změní.

## Předpoklady

- keys je seznam nejvýš 192 celých čísel, žádné není záporné.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[9, 3, 14, 0, … 16 položek]` | nejvýše 192 položek | jeden řádek nezáporných celočíselných klíčů v pořadí vstupu |

## Výstup

| Pole | Typ |
|---|---|
| `algorithms` | seznam záznamů (algorithm, comparisons, sorted, writes) |
| `n` | celé číslo |

## Složitost

**podle algoritmu**

Dvojnásobný řádek zdraží bublinkové, koktejlové řazení a řazení vkládáním na zamíchaných klíčích asi
čtyřikrát, porovnání u řazení výběrem vždy. Slučování, quicksort a řazení haldou narostou o něco víc než
dvakrát. Radix platí délkou klíčů: jeden průchod o n zápisech na každou číslici největšího z nich.

## Cíle učení

- Zvolte Radix LSD v základu 4 při 96 hodnotách na řádek: 0 porovnání a 384 zápisů na řádek, jeden průchod o n zápisech na každou číslici čísla n − 1 v základu 4, při 96 čtyři.
- Zvolte řazení výběrem při 96 hodnotách na řádek: 4 560 porovnání, tedy n(n − 1)/2 na každém řádku, a nejvýš 2(n − 1) zápisů.

## Časté omyly

- Každé řazení porovnává klíče; radix však seřadí každý řádek bez jediného porovnání, jen zápisy.
- Rychlejší je řazení s méně porovnáními; výměna však stojí dva zápisy a řazení výběrem, na porovnání nejnáročnější, tu na zamíchaném řádku zapisuje ze všech nejméně.
- Náklady patří samotnému algoritmu; patří však algoritmu a vstupu a řazení vkládáním potřebuje na seřazeném řádku jen n − 1 porovnání.

## Cvičení

- **largest-first** · Nechte řazení výběrem brát největší klíč místo nejmenšího, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Jak jeho řádek vypadá teď a změnil se počet porovnání?
- **skip-a-digit** · Nechte radix přeskočit každou druhou číslici v základu 4. Které klíče skončí ve špatném pořadí a proč ne všechny?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?lang=cs) a spusťte níže
uvedený požadavek, řádek pozpátku. Bublinkové, koktejlové řazení i řazení vkládáním zapíšou 56krát, dvakrát
za každou z 28 dvojic, které stojí obráceně. Potom řádek nejdřív seřaďte ručně a spusťte znovu: tyto tři
nezapíšou nic, zatímco řazení výběrem porovnává přesně tolikrát jako předtím.

```json input
{"keys":[7,6,5,4,3,2,1,0]}
```

## Co kontroluje nezávislé orákulum

- `rows-hold-the-sorted-keys`: každá metoda zanechá klíče vstupu ve vzestupném pořadí a metody stojí v pořadí tapiserie
- `neighbour-exchanges-count-inversions`: metody, které vyměňují jen sousedy, zapíšou dvakrát za každou dvojici, která stála obráceně
- `costs-recounted-per-method`: porovnání a zápisy každé metody odpovídají téže metodě napsané znovu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že kontrola přijme řádek právě tehdy, když je vzestupný a obsahuje každý klíč tolikrát jako
vstup, a že žádný vstup nemá takové řádky dva, a formuluje řádek každého referenčního případu; nic
nedokazuje, že kterýkoli z deseti algoritmů řadí, ani že algorithm.rhai počítá právě tuto kontrolu.

## Poznámky pro výuku

Dejte skupinám stejně zamíchané karty, každé jednu metodu, a jeden člen ať vede účet. Účty porovnejte, až
všichni skončí. První rozbité cvičení řadí pozpátku za stejnou cenu, takže samotný účet nic nedokazuje;
druhé zapomene číslici a některé klíče nechá na místě jen díky štěstí.

## Přístupnost

Stopa je tabulka s jedním řádkem na metodu: název, porovnání a zápisy. Tabule kreslí řádky barevně, ale
porovnání, zápisy i počet seřazených řádků uvádí vedle v textu. Metoda se volí v nabídce a velikost řádků
jezdci ovladatelnými šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.sort-tapestry) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/sort-tapestry) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/sort-tapestry?file=algorithms%2Fsort-tapestry%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[9,3,14,0,11,6,15,1,12,7,4,13,2,10,5,8]}' \| just capabilities invoke algoglyph.sort-tapestry -` |
| HTTP | `POST /capabilities/algoglyph.sort-tapestry/invoke` (`just capabilities http`) |
| MCP | `algoglyph_sort-tapestry` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:d9cf5df88eb8e06a10166e107dd29ef11bc8ec18e0e1804d034cbef30093a7d3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/sort-tapestry/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:b95328a2b96d70ef7b3eb12faecf9d590da0dedee2ab52c17f7e4a05bacb0691` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
