---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cartesian-tree-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/cartesian-tree-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cartesian-tree-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení kartézským stromem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort?file=algorithms%2Fcartesian-tree-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů přes jejich kartézský strom, binární strom, který je min-haldou a jehož průchod v pořadí je vstup, postavený jedním průchodem se zásobníkem podél pravé páteře; pak prioritní fronta začne kořenem a každý krok z ní vyjme nejmenší uzel ve frontě, zapíše jeho klíč a zařadí jeho dva potomky.

## Proč na tom záleží

Řazení haldou platí n log n na každém vstupu, i na takovém, který už je seřazený. Řazení
kartézským stromem (Levcopoulos a Petersson, 1989) haldu ponechává, ale krmí ji jen tím, co
vyžaduje nepořádek vstupu. Kartézský strom klíčů je min-halda, jejíž průchod v pořadí je vstup;
další klíč k zapsání je vždy kořenem některého dosud nezapsaného podstromu, takže stačí malá
prioritní fronta těchto kořenů. Na seřazeném, obráceném nebo konstantním vstupu je strom jedna
cesta, fronta nikdy nedrží víc než jeden uzel a celé řazení je lineární. Je to nejjasnější příklad
adaptivního řazení, jehož cena se řídí mírou nepořádku, ne jen velikostí.

## Jak to funguje

Srovnání jsou dva klíče proti sobě, na zásobníku nebo v binární haldě fronty. Fronta drží vždy jen potomky už zapsaných uzlů, takže na téměř seřazeném vstupu zůstává malá a řazení stojí O(n log(Osc/n)) srovnání (Levcopoulos a Petersson 1989); `widest_queue` je její největší velikost. Uzly jsou n pomocných zápisů, buňky fronty další, počítané jako buňky, jejichž klíč se mezi dvěma kroky změní; výstup je n zápisů do pole.

Každý řádek `steps` je jeden zapsaný klíč: uzel, který fronta vydala, jeho klíč, velikost fronty poté, co do ní vstoupili potomci uzlu, a srovnání haldy v tomto kroku. Srovnání zásobníku předcházejí prvnímu řádku; pod dvěma klíči se nic nestaví a není žádný řádek.

### Krok za krokem

1. Postav kartézský strom jedním průchodem zleva doprava se zásobníkem pravé páteře: vyjmi každý uzel, jehož klíč je větší než nový klíč; poslední vyjmutý se stane levým potomkem nového uzlu a nový uzel se stane pravým potomkem uzlu, který zůstal navrchu.
2. Vlož kořen, první nejmenší klíč, do prázdné prioritní fronty (binární haldy podle klíče).
3. Vyjmi z fronty nejmenší uzel a zapiš jeho klíč na výstup (jeden zápis do pole).
4. Vlož do fronty levého a pravého potomka uzlu, pokud je má.
5. Opakuj, dokud nejsou zapsané všechny klíče.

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
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, key, node, queue, step) |
| `widest_queue` | celé číslo |
| `writes` | celé číslo |

## Složitost

**n v nejlepším případě, n log n v průměrném i nejhorším; dodatečná paměť n**

Mez počítá srovnání, zápisy do pole a pomocné zápisy. Zásobník udělá na každém vstupu o dvou a
více klíčích mezi n − 1 a 2n − 3 srovnáními, protože každý uzel se vloží i vyjme nejvýše jednou.
Fronta pak drží jen kořeny nezapsaných podstromů: na cestě nikdy víc než jeden, takže Already
sorted, Reversed i samé stejné klíče stojí n − 1 srovnání, 511 na mezi 512 klíčů, s 2n − 1
pomocnými zápisy. Na náhodném vstupu fronta roste a každé vyjmutí stojí logaritmus její velikosti,
takže nejhorší případ je O(n log n) a vstup s oscilací Osc stojí O(n log(Osc/n)). Výstup je na
každém vstupu n zápisů do pole.

## Cíle učení

- Spusť Already sorted nebo Reversed s 64 klíči: 63 srovnání, n − 1, a 127 pomocných zápisů, protože strom je jedna cesta.
- Spusť Organ pipe s 64 klíči: 125 srovnání, 2n − 3, pro vstup, který není ani vzestupný, ani sestupný.
- Přečti údaj Comparisons, když se údaj Phase přepne na výstup: stavba udělala na každém vstupu mezi n − 1 a 2n − 3 srovnáními; zbytek patří haldě kandidátů.

## Časté omyly

- Řazení, které vypisuje přes binární haldu, platí n log n na každém vstupu; ve skutečnosti toto řazení na Already sorted, Reversed a samých stejných klíčích udělá n − 1 srovnání.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, nejširší frontu a pomocné zápisy na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz výstup tak, aby se klíč zapsal změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **pop-equal-keys** · Nech zásobník vyjmout i uzel, jehož klíč se rovná novému, takže kořenem se stane poslední ze stejných nejmenších klíčů. Výstup je stále seřazený; spusť to a přečti, jak nezávislé orákulum odmítne frontu a počty haldy.
- **check-lies** · Tentýž pokažený výstup, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort), zvol **Step** a
spusť referenční požadavek níže, pak čti každý krok výstupu: uzel, který fronta vydala, jeho klíč,
srovnání haldy v kroku a frontu, která po něm zbyla. Potom spusť `[1, 2, 3, 4, 5, 6, 7, 8]` a
sleduj, jak fronta zůstává na jednom uzlu a srovnání se zastaví na sedmi, a spusť vstup 64 klíčů,
který nejdřív stoupá a pak klesá: 125 srovnání, 2n − 3.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `cartesian-build-comparisons-closed-form`: srovnání mimo řádky výstupu jsou srovnání zásobníku, (n - R) + (n - 1 - M) jen z klíčů
- `cartesian-queue-follows-tree`: každý krok zapíše uzel z fronty (kořen, nebo potomka už zapsaného uzlu), jehož klíč je nejmenší ve frontě, a fronta naroste o jeho potomky; nejširší fronta je ta největší
- `cartesian-heap-replayed`: srovnání haldy v každém kroku a zápisy do buněk fronty se rovnají druhé binární haldě, spuštěné na tomtéž stromu podle zdokumentovaných pravidel
- `cartesian-writes-are-output`: n zápisů do pole, jeden na každý zapsaný klíč, od dvou klíčů výš; pod nimi žádný
- `cartesian-rows-consistent`: jeden typovaný řádek na každý zapsaný klíč od dvou klíčů výš, očíslovaný v pořadí, každý uzel zapsaný jednou a se svým vlastním klíčem

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní model, kartézský strom postavený děleními u prvního nejmenšího klíče a vypsaný slučováním svých podstromů, vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, fronty a zápisů.

## Poznámky pro výuku

Nech žáky nakreslit kartézský strom krátkého seznamu ručně, nejmenší klíč v kořeni, klíče před ním
vlevo a klíče za ním vpravo, a pak jen z nákresu předpovědět frontu po každém kroku. Pokažená
cvičení jsou vybraná tak, aby výstup mohl stále vypadat správně: když zásobník vyjímá i stejné
klíče, kořenem se stane poslední ze stejných nejmenších klíčů, seznam je stále seřazený, a přesto
nezávislé orákulum odmítne frontu, protože se uzel zapíše dřív než jeho předek ve stromu, jak ho
popisuje kontrakt, i počty haldy. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní model,
strom postavený děleními a vypsaný slučováním podstromů, vrací vzestupnou permutaci vstupu a že
výstup modelu na každém referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento model.
Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na každý zapsaný klíč: zelenou značku na pozici vstupu uzlu, který
fronta vydala, šedé značky na pozicích už zapsaných a v pruhu vpravo jantarový pruh tak dlouhý, jak
velká je fronta po kroku, v měřítku nejširší fronty. Nic není řečeno jen barvou, protože popisek pod
obrázkem uvádí číslo kroku, jeho klíč, pozici, odkud přišel, srovnání haldy a uzly, které zbyly ve
frontě, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat krok po kroku. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cartesian-tree-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/cartesian-tree-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/cartesian-tree-sort?file=algorithms%2Fcartesian-tree-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cartesian-tree-sort -` |
| HTTP | `POST /capabilities/algoglyph.cartesian-tree-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cartesian-tree-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:9ad45f20c9ae6289ea60c86a1c82ce27d2a1fd1f061d31e7c709e1c396627417` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/cartesian-tree-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:70c1647f4ed1d66aee1975e42b6ba64d512d41362dc3eb4675a270f799e0177f` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
