---
# Derived by `node scripts/i18n.mjs --write` from algorithms/avl-tree-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/avl-tree-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: avl-tree-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení AVL stromem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort?file=algorithms%2Favl-tree-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tak, že je jeden po druhém vkládá do AVL stromu, binárního vyhledávacího stromu, který po každém vložení jednoduchou nebo dvojitou rotací obnoví pravidlo, že se výšky dvou sourozeneckých podstromů liší nejvýše o jedna; pak strom projde v pořadí a klíče zapíše zpět.

## Proč na tom záleží

Řazení stromem je nejjednodušší způsob, jak řadit přes vyhledávací strom: vlož všechny klíče a
pak strom přečti v pořadí. Jeho slabinou je tvar stromu: seřazený vstup udělá z obyčejného
binárního vyhledávacího stromu řetěz a řazení se stane kvadratickým. AVL strom, první vyvážený
vyhledávací strom (Adelson-Velskij a Landis, 1962), opraví tvar po každém vložení rotací, která
změní strom, ale nikdy pořadí, v jakém se čte. Řazení AVL stromem ukazuje, co tato záruka přináší:
O(n log n) srovnání na každém vstupu včetně seřazeného, za cenu n uzlů stromu a několika rotací.

## Jak to funguje

Srovnání je nový klíč proti uzlu na cestě dolů, takže vložení stojí nejvýše tolik, kolik je strom vysoký, a vyvážení drží výšku pod 1,44 lg(n + 2): O(n log n) srovnání na každém vstupu, seřazeném i obráceném. Každý uzel je při vytvoření jeden pomocný zápis; průchod je n zápisů do pole. Stejné klíče jdou doprava, takže průchod v pořadí zachová jejich pořadí: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, srovnání na jeho cestě dolů, rotace, které vyvážily cestu zpět nahoru (dvojitá rotace se počítá dvakrát), a výška stromu po něm. Součty řádků jsou celkové počty; pod dvěma klíči se žádný strom nestaví a není žádný řádek.

### Krok za krokem

1. Začni s prázdným stromem.
2. Vezmi další klíč a jdi od kořene dolů, porovnávej ho s každým uzlem: menší klíče jdou doleva, ostatní doprava, takže stejné klíče zachovají pořadí vstupu.
3. Zavěs klíč jako nový list (jeden pomocný zápis) tam, kde cesta skončí.
4. Vrať se po cestě nahoru a aktualizuj výšku každého uzlu; kde se výšky dvou podstromů uzlu liší o dvě, rotuj jednou, pokud nový klíč šel na vnější stranu, nebo dvakrát (dvojitá rotace), pokud šel na vnitřní stranu.
5. Když jsou všechny klíče ve stromu, projdi ho v pořadí a zapiš klíče zpět (každý jeden zápis do pole).

## Předpoklady

- keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 512 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `aux_writes` | celé číslo |
| `comparisons` | celé číslo |
| `height` | celé číslo |
| `n` | celé číslo |
| `rotations` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, height, key, rotations, step) |
| `writes` | celé číslo |

## Složitost

**n log n v každém případě; dodatečná paměť n**

Mez počítá srovnání, rotace, zápisy do pole a pomocné zápisy. Vložení porovná nový klíč s jedním
uzlem na každé úrovni a rotace drží výšku pod 1,44 lg(n + 2), takže každé vložení stojí O(log n)
srovnání a celé řazení O(n log n) na každém vstupu. Seřazený vstup, nejhorší případ obyčejného
řazení stromem, stojí Σ(⌊lg m⌋ + 1) srovnání přes m = 1..n − 1: 321 při 64 klíčích a 4 097 na mezi
512, kde obyčejné řazení stromem potřebuje 2 016 a 130 816. Průchod i uzly jsou po n zápisech bez
ohledu na pořadí; rotace přepojují uzly a nezapisují žádný klíč.

```math
C(n) = \sum_{m=1}^{n-1} \left( \lfloor \lg m \rfloor + 1 \right)
```

Na seřazených klíčích se porovnání C sčítají přes stromy o m klíčích: délka cesty, kterou nový klíč
projde.

## Cíle učení

- Spusť Already sorted s 64 klíči: 321 srovnání, kde obyčejné řazení stromem potřebuje 2 016; při 512 klíčích 4 097 proti 130 816.
- Spočti srovnání vstupu Already sorted jako Σ (⌊lg m⌋ + 1) přes m = 1..n − 1: každý nový klíč projde pravou páteří stromu, který rotace drží vyvážený.
- Přečti Array writes a Auxiliary writes: po n na každém vstupu; rotace přepojují uzly a nezapisují žádný klíč.

## Časté omyly

- Already sorted je nejhorší vstup, stejně jako u obyčejného řazení stromem; ve skutečnosti při osmi klíčích stojí 17 srovnání, zatímco nejhorší permutace 18, což je mez výšky AVL stromu.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, rotací a výslednou výšku na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz průchod v pořadí tak, aby se klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **loosen-the-balance** · Dovol levému podstromu vyrůst o dvě úrovně výš než jeho sourozenec, než přijde rotace. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tentýž pokažený průchod, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, jeho srovnání, rotace, které strom
vyvážily, a výšku po něm. Potom spusť `[1, 2, 3, 4, 5, 6, 7, 8]` a sleduj, jak rotace drží výšku na
čtyřech, a pak spusť `[1, 2, 3, 5, 6, 4, 7, 8]`, které stojí 18 srovnání, nejvíc ze všech pořadí
osmi klíčů.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `avl-counts-replayed`: počty srovnání a rotací a výška se rovnají těm z druhého AVL stromu, sestaveného odděleně od skriptu
- `avl-height-within-bound`: strom není vyšší, než může být AVL strom o n uzlech, H(n) z rekurence N(h) = N(h - 1) + N(h - 2) + 1
- `avl-writes-are-walk-and-nodes`: n zápisů do pole (průchod v pořadí) a n pomocných zápisů (jeden uzel na klíč) od dvou klíčů výš, pod nimi žádný
- `avl-rows-consistent`: jeden typovaný řádek na každý klíč od dvou klíčů výš, v pořadí vstupu, každý přehraný proti druhému stromu, přičemž žádné vložení neporovnává častěji, než může být strom před ním vysoký; součty řádků jsou celkové počty a poslední výška je výška stromu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní model AVL stromu řadí, že jeho rotace zachovávají pořadí průchodu, že jeho výsledek je vzestupná permutace vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, rotací, výšky a zápisů.

## Poznámky pro výuku

Nech žáky předpovědět počet srovnání na seřazeném vstupu před spuštěním tak, že nakreslí strom po
každém vložení, a pak ať zkontrolují řádky. Pokažená cvičení jsou vybraná tak, aby výstup mohl
stále vypadat správně: když levá strana smí vyrůst o dvě úrovně výš, než přijde rotace, seznam je
stále seřazený, a přesto nezávislé orákulum odmítne počty srovnání, rotací i výšku, protože strom
už není AVL strom, jak ho popisuje kontrakt. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní model stromu řadí, že jeho rotace zachovávají pořadí průchodu a že výstup modelu na každém
referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou
s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedý pruh tak dlouhý, kolik srovnání klíč udělal, pod ním
zelený pruh tak dlouhý, jak vysoký je strom po něm, v jednom měřítku, a jantarovou značku za každou
rotaci u pravého okraje. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, jeho klíč a počty srovnání, rotací a výšku slovy a čísly. `steps` ve výsledku drží tytéž
řádky jako data, takže čtečka obrazovky může řazení sledovat vložení po vložení. Posuvník Step se
ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.avl-tree-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/avl-tree-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/avl-tree-sort?file=algorithms%2Favl-tree-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.avl-tree-sort -` |
| HTTP | `POST /capabilities/algoglyph.avl-tree-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_avl-tree-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:9b35ebb778f96f75076ced707f7f7c7762eefa6f9f2174168a3e37daab4464ba` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/avl-tree-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:00bdf284737c04dca649bf9583110341131e271b632ef6286c3c8f29226c9f72` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
