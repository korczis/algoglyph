---
schema: algoglyph.i18n/v1
id: bin-packing
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:4d5593cdbd6727cb"
  summary: "sha256:e99fa433225859d4"
  explanation: "sha256:5585ff92b2513fbe"
  complexity: "sha256:5f883ee8f10b17e8"
  exercise.overfull-bin: "sha256:25f6cef53b995879"
  exercise.check-lies: "sha256:8a67a8fb4a74af3d"
  precondition.capacity-in-range: "sha256:c9701c6e28560672"
  precondition.sizes-fit-a-bin: "sha256:1022bf0654548655"
  property.every-item-once: "sha256:687f131aef5e3024"
  property.no-bin-over-capacity: "sha256:870c185e4429f2c1"
  property.bins-at-least-volume-bound: "sha256:dfa6f0ab3258d84f"
  property.matches-first-fit-decreasing: "sha256:c7817ceae6952959"
  property.fit-tests-follow: "sha256:cf64c4cd5ddd5751"
  property.any-two-bins-overflow: "sha256:9570ce286f1b3ba0"
  formal.scope: "sha256:05acc45e7bb6c8b6"
  param.capacity: "sha256:355eef5bd6317a13"
  param.sizes: "sha256:4bf8ca92bbc6ef45"
  motivation: "sha256:50e39582ac2d9976"
  steps: "sha256:291daa15fb0de79d"
  complexity-interpretation: "sha256:0b8381b195fcbd31"
  experiment: "sha256:ad7a1c733a4a13cf"
  teaching: "sha256:a174211c71236daf"
  accessibility: "sha256:3d427fd54b4db4af"
  objective.three-heuristics: "sha256:494dabe0434152b2"
  objective.halves-and-crumbs: "sha256:4a0e1b363feeeea7"
  objective.judge-against-bounds: "sha256:681e3e6d38f3b2d6"
---

## title

První vhodný sestupně

## summary

Celočíselné velikosti předmětů balené do košů jedné kapacity metodou první vhodný sestupně, stejně jako na ploše: seřaď předměty od největšího (stabilním řazením sléváním, při shodě v pořadí příchodu) a pak každý vlož do prvního otevřeného koše, kam se vejde; když se nevejde nikam, otevři nový koš.

## explanation

`assignment[k]` je koš předmětu k v pořadí příchodu a `loads` součet každého koše. `placements` přehrává běh v pořadí vkládání: jeden test vejití na každý prozkoumaný otevřený koš, takže předmět vložený do koše b potřeboval test pro každý z košů 0 až b a předmět, který koš otevřel, tolik, kolik jich bylo otevřeno. `compares` počítá porovnání velikostí při řazení a `lower_bound` je ⌈Σ velikost / kapacita⌉, pod kterou se žádné zabalení nedostane.

## complexity

další vhodný O(n); první vhodný O(n · košů) při zde použitém procházení, O(n log n) se stromem turnaje; první vhodný sestupně přidává řazení O(n log n)

## exercise.overfull-bin

Nech test vejití přijmout o jednotku víc, než je kapacita, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každý předmět má stále právě jeden koš.

## exercise.check-lies

Stejný volný test vejití, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.capacity-in-range

capacity je celé číslo od 1 do 1 000 000, deklarovaná mez balíčku.

## precondition.sizes-fit-a-bin

sizes je seznam nejvýše 512 celých čísel, každé od 1 do kapacity.

## property.every-item-once

každý předmět je přiřazen právě jednomu koši a umístění umístí každý předmět jednou, tam, kam ho přiřazení dává

## property.no-bin-over-capacity

zatížení se znovu sečtou z přiřazení a žádný koš není prázdný ani přeplněný

## property.bins-at-least-volume-bound

lower_bound je ⌈Σ velikost / kapacita⌉ a zabalení používá alespoň tolik košů

## property.matches-first-fit-decreasing

přiřazení je to, které dává první vhodný sestupně, znovu spuštěný se stabilním řazením hostitele

## property.fit-tests-follow

předmět vložený do koše k potřeboval test vejití pro každý z košů 0 až k, předmět, který koš otevřel, tolik, kolik bylo otevřených košů, a tests je jejich součet

## property.any-two-bins-overflow

libovolné dva koše dohromady přesahují kapacitu (vlastnost libovolného vhodného), takže košů < 2·Σ velikost / kapacita + 1

## formal.scope

Lean dokazuje pro svůj vlastní seznamový model metody první vhodný sestupně, že žádný koš nepřekročí kapacitu, že součet zatížení je součtem položek, že každé dva koše dohromady přesáhnou jednu kapacitu, že každé zabalení potřebuje aspoň tolik košů, kolik říká objemová mez, a že metoda otevře nejvýš jeden koš, nebo méně než dvojnásobek košů kteréhokoli zabalení. Nic nedokazuje, že algorithm.rhai počítá tento model, ani ostřejší záruku 11/9; Rhai je ověřováno shodou s metodou první vhodný sestupně znovu spuštěnou se stabilním řazením hostitele.

## param.capacity

kapacita každého koše

## param.sizes

velikosti předmětů v pořadí příchodu, celá čísla od 1 do kapacity

## motivation

Balíky do dodávek, virtuální stroje na servery, soubory na disky, řezy z polotovarů: pokaždé jde
o předměty daných velikostí balené do nádob jedné kapacity, s co nejmenším počtem nádob. Najít
nejmenší počet je NP-těžké, proto praxe používá heuristiky s dokázanými zárukami. První vhodný
sestupně je ta klasická: seřaď předměty od největšího a každý vlož do prvního koše, kam se vejde.
Nikdy není horší než 11/9 optima plus konstanta a je dost rychlá, aby běžela na každou objednávku.

## steps

1. Seřaď indexy předmětů podle velikosti od největšího, při shodě v pořadí příchodu (stabilní řazení sléváním).
2. Ber předměty v tomto pořadí.
3. Procházej otevřené koše od prvního; první, do kterého se předmět vejde, ho přijme.
4. Pokud se nevejde do žádného otevřeného koše, otevři pro něj nový.
5. Vrať koš každého předmětu, zatížení každého koše a dolní mez.

```math
B = \left\lceil \frac{\sum_i s_i}{C} \right\rceil
```

Dolní mez B je součet velikostí s dělený kapacitou C a zaokrouhlený nahoru.

## complexity-interpretation

Řazení udělá O(n log n) porovnání, počítaných v `compares`. Procházení, jak je napsané, zkoumá pro
každý předmět až všechny otevřené koše, v nejhorším případě O(n · košů) testů vejití, počítaných
v `tests`; strom turnaje nad volným místem by první vhodný koš našel za O(log n). Dolní mez stojí
jeden součet a říká, jak daleko od optima zabalení nanejvýš může být.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bin-packing) a spusť referenční
požadavek níže: deset předmětů do košů o kapacitě 10. Každý koš skončí plný, takže zabalení dosáhne
dolní meze a je optimální. Pak zkus příklad téměř třetin, kde první vhodný sestupně použije čtyři koše
proti dolní mezi tři, a zeptej se, zda jsou tři vůbec možné.

```json input
{"capacity":10,"sizes":[6,5,5,4,3,7,2,2,5,1]}
```

## teaching

Nech žáky zabalit předměty ručně, než požadavek spustí, a pak porovnej. Pokažené cvičení nechá test
vejití přijmout o jednotku víc: každý předmět má stále právě jeden koš, takže ho odhalí až nezávislé
znovusečtení zatížení proti kapacitě. Ukaž vlastnost libovolného vhodného, kterou certifikát
kontroluje: žádné dva koše zabalení prvním vhodným by se nevešly dohromady, a proto nikdy nepoužije
víc než dvojnásobek optima. Řekni nahlas, že soubor v Leanu obojí dokazuje
pro svůj vlastní model metody první vhodný a že nic nedokazuje, že skript je tímto modelem.

## accessibility

IDE ukazuje stopu jako tabulku, jeden řádek na umístění v pořadí, v jakém byly předměty vkládány:
předmět, jeho velikost, koš, do kterého šel, zda otevřel nový koš, a jeho testy vejití. Nic nezávisí
na barvě. `assignment` a `loads` ve výsledku jsou obyčejné seznamy, které čtečka obrazovky přečte,
a posuvník Step prochází umístěními pomocí šipek.

## objective.three-heuristics

Zabal tytéž předměty metodou další vhodný, která drží otevřený jen nejnovější koš, první vhodný, která použije nejdřívější koš, kam se předmět vejde, a první vhodný sestupně, která předměty seřadí od největšího a pak použije první vhodný.

## objective.halves-and-crumbs

Vysvětli, proč poloviny a drobky stojí metodu další vhodný téměř dvojnásobek košů metody první vhodný sestupně: každý napůl plný koš přijme jeden drobek a pak odmítne další polovinu.

## objective.judge-against-bounds

Posuď zabalení podle dolní meze ⌈Σ velikost / kapacita⌉ a podle dokázaných mezí metod první vhodný a první vhodný sestupně.
