---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bin-packing (i18n/*.md, algorithm.rhai, contract.json), algorithms/bin-packing/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bin-packing
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# První vhodný sestupně

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bin-packing?file=algorithms%2Fbin-packing%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Celočíselné velikosti předmětů balené do košů jedné kapacity metodou první vhodný sestupně, stejně jako na ploše: seřaď předměty od největšího (stabilním řazením sléváním, při shodě v pořadí příchodu) a pak každý vlož do prvního otevřeného koše, kam se vejde; když se nevejde nikam, otevři nový koš.

## Proč na tom záleží

Balíky do dodávek, virtuální stroje na servery, soubory na disky, řezy z polotovarů: pokaždé jde
o předměty daných velikostí balené do nádob jedné kapacity, s co nejmenším počtem nádob. Najít
nejmenší počet je NP-těžké, proto praxe používá heuristiky s dokázanými zárukami. První vhodný
sestupně je ta klasická: seřaď předměty od největšího a každý vlož do prvního koše, kam se vejde.
Nikdy není horší než 11/9 optima plus konstanta a je dost rychlá, aby běžela na každou objednávku.

## Jak to funguje

`assignment[k]` je koš předmětu k v pořadí příchodu a `loads` součet každého koše. `placements` přehrává běh v pořadí vkládání: jeden test vejití na každý prozkoumaný otevřený koš, takže předmět vložený do koše b potřeboval test pro každý z košů 0 až b a předmět, který koš otevřel, tolik, kolik jich bylo otevřeno. `compares` počítá porovnání velikostí při řazení a `lower_bound` je ⌈Σ velikost / kapacita⌉, pod kterou se žádné zabalení nedostane.

### Krok za krokem

1. Seřaď indexy předmětů podle velikosti od největšího, při shodě v pořadí příchodu (stabilní řazení sléváním).
2. Ber předměty v tomto pořadí.
3. Procházej otevřené koše od prvního; první, do kterého se předmět vejde, ho přijme.
4. Pokud se nevejde do žádného otevřeného koše, otevři pro něj nový.
5. Vrať koš každého předmětu, zatížení každého koše a dolní mez.

```math
B = \left\lceil \frac{\sum_i s_i}{C} \right\rceil
```

Dolní mez B je součet velikostí s dělený kapacitou C a zaokrouhlený nahoru.

## Předpoklady

- capacity je celé číslo od 1 do 1 000 000, deklarovaná mez balíčku.
- sizes je seznam nejvýše 512 celých čísel, každé od 1 do kapacity.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `capacity` | celé číslo | `10` | od 1, do 1000000 | kapacita každého koše |
| `sizes` | seznam celých čísel | `[6, 5, 5, 4, … 10 položek]` | nejvýše 512 položek | velikosti předmětů v pořadí příchodu, celá čísla od 1 do kapacity |

## Výstup

| Pole | Typ |
|---|---|
| `assignment` | seznam celých čísel |
| `bins` | celé číslo |
| `compares` | celé číslo |
| `loads` | seznam celých čísel |
| `lower_bound` | celé číslo |
| `placements` | seznam záznamů (bin, item, opened, size, tests) |
| `tests` | celé číslo |

## Složitost

**další vhodný O(n); první vhodný O(n · košů) při zde použitém procházení, O(n log n) se stromem turnaje; první vhodný sestupně přidává řazení O(n log n)**

Řazení udělá O(n log n) porovnání, počítaných v `compares`. Procházení, jak je napsané, zkoumá pro
každý předmět až všechny otevřené koše, v nejhorším případě O(n · košů) testů vejití, počítaných
v `tests`; strom turnaje nad volným místem by první vhodný koš našel za O(log n). Dolní mez stojí
jeden součet a říká, jak daleko od optima zabalení nanejvýš může být.

## Cíle učení

- Zabal tytéž předměty metodou další vhodný, která drží otevřený jen nejnovější koš, první vhodný, která použije nejdřívější koš, kam se předmět vejde, a první vhodný sestupně, která předměty seřadí od největšího a pak použije první vhodný.
- Vysvětli, proč poloviny a drobky stojí metodu další vhodný téměř dvojnásobek košů metody první vhodný sestupně: každý napůl plný koš přijme jeden drobek a pak odmítne další polovinu.
- Posuď zabalení podle dolní meze ⌈Σ velikost / kapacita⌉ a podle dokázaných mezí metod první vhodný a první vhodný sestupně.

## Časté omyly

## Cvičení

- **overfull-bin** · Nech test vejití přijmout o jednotku víc, než je kapacita, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každý předmět má stále právě jeden koš.
- **check-lies** · Stejný volný test vejití, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bin-packing) a spusť referenční
požadavek níže: deset předmětů do košů o kapacitě 10. Každý koš skončí plný, takže zabalení dosáhne
dolní meze a je optimální. Pak zkus příklad téměř třetin, kde první vhodný sestupně použije čtyři koše
proti dolní mezi tři, a zeptej se, zda jsou tři vůbec možné.

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

## Co kontroluje nezávislé orákulum

- `every-item-once`: každý předmět je přiřazen právě jednomu koši a umístění umístí každý předmět jednou, tam, kam ho přiřazení dává
- `no-bin-over-capacity`: zatížení se znovu sečtou z přiřazení a žádný koš není prázdný ani přeplněný
- `bins-at-least-volume-bound`: lower_bound je ⌈Σ velikost / kapacita⌉ a zabalení používá alespoň tolik košů
- `matches-first-fit-decreasing`: přiřazení je to, které dává první vhodný sestupně, znovu spuštěný se stabilním řazením hostitele
- `fit-tests-follow`: předmět vložený do koše k potřeboval test vejití pro každý z košů 0 až k, předmět, který koš otevřel, tolik, kolik bylo otevřených košů, a tests je jejich součet
- `any-two-bins-overflow`: libovolné dva koše dohromady přesahují kapacitu (vlastnost libovolného vhodného), takže košů < 2·Σ velikost / kapacita + 1

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro svůj vlastní seznamový model metody první vhodný sestupně, že žádný koš nepřekročí kapacitu, že součet zatížení je součtem položek, že každé dva koše dohromady přesáhnou jednu kapacitu, že každé zabalení potřebuje aspoň tolik košů, kolik říká objemová mez, a že metoda otevře nejvýš jeden koš, nebo méně než dvojnásobek košů kteréhokoli zabalení. Nic nedokazuje, že algorithm.rhai počítá tento model, ani ostřejší záruku 11/9; Rhai je ověřováno shodou s metodou první vhodný sestupně znovu spuštěnou se stabilním řazením hostitele.

## Poznámky pro výuku

Nech žáky zabalit předměty ručně, než požadavek spustí, a pak porovnej. Pokažené cvičení nechá test
vejití přijmout o jednotku víc: každý předmět má stále právě jeden koš, takže ho odhalí až nezávislé
znovusečtení zatížení proti kapacitě. Ukaž vlastnost libovolného vhodného, kterou certifikát
kontroluje: žádné dva koše zabalení prvním vhodným by se nevešly dohromady, a proto nikdy nepoužije
víc než dvojnásobek optima. Řekni nahlas, že soubor v Leanu obojí dokazuje
pro svůj vlastní model metody první vhodný a že nic nedokazuje, že skript je tímto modelem.

## Přístupnost

IDE ukazuje stopu jako tabulku, jeden řádek na umístění v pořadí, v jakém byly předměty vkládány:
předmět, jeho velikost, koš, do kterého šel, zda otevřel nový koš, a jeho testy vejití. Nic nezávisí
na barvě. `assignment` a `loads` ve výsledku jsou obyčejné seznamy, které čtečka obrazovky přečte,
a posuvník Krok prochází umístěními pomocí šipek.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bin-packing) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bin-packing) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bin-packing?file=algorithms%2Fbin-packing%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}' \| just capabilities invoke algoglyph.bin-packing -` |
| HTTP | `POST /capabilities/algoglyph.bin-packing/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bin-packing` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:571ed231182b34eaf69858b8a48c2023427512bb3d20a1a86cc6f40847b3e354` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bin-packing/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:26598e6c95c319a4280447504bdbaaf692547d0e982881787d6406542a5cd614` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
