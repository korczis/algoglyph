---
# Derived by `node scripts/i18n.mjs --write` from algorithms/shellsort-sedgewick (i18n/*.md, algorithm.rhai, contract.json), algorithms/shellsort-sedgewick/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: shellsort-sedgewick
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Shellovo řazení, Sedgewickovy přírůstky

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick?file=algorithms%2Fshellsort-sedgewick%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů řazeními vkládáním přes klíče vzdálené h, pro Sedgewickovy přírůstky z roku 1986 1, 8, 23, 77, 281, … (4^k + 3·2^(k − 1) + 1) menší než n, od největšího; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

## Proč na tom záleží

O rychlosti Shellova řazení rozhodují jeho přírůstky a jejich volba je sama o sobě výzkumný
problém. Posloupnost Roberta Sedgewicka z roku 1986, 1, 8, 23, 77, 281, …, tedy členy
4^k + 3·2^(k − 1) + 1, jako první snížila dokázaný nejhorší případ na O(n^(4/3)) srovnání, pod
O(n^(3/2)) Knuthovy posloupnosti 3h + 1. Tento balíček je totéž řazení vkládáním s mezerami jako
balíček 3h + 1, změněné jsou jen přírůstky, takže je lze porovnat na stejném vstupu a vliv
posloupnosti přímo odečíst. Je to lekce, že cenu algoritmu určují nejen jeho struktura, ale i jeho
konstanty a parametry.

## Jak to funguje

`gaps` vypisuje přírůstky v pořadí, v jakém se použijí. Srovnání je jeden klíč proti klíči o h míst dříve; posun i vložení jsou po jednom zápisu do pole. Seřazený vstup nezapíše nic a udělá n − h srovnání na každý přírůstek h. Posloupnost dává v nejhorším případě O(n^(4/3)) srovnání. Dlouhé přesuny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod pro jeden přírůstek h menší než n: přírůstek, srovnání jeho h-řazení, klíče, které posunul o h míst, a jeho zápisy do pole (posuny a vložení). Součty řádků jsou celkové počty.

### Krok za krokem

1. Vytvoř přírůstky 4^k + 3·2^(k − 1) + 1 menší než n (8, 23, 77, 281, …) a použij je od největšího, nakonec 1.
2. Pro jeden přírůstek h projdi klíče od pozice h do konce; každý klíč vyjmi.
3. Porovnej ho s klíčem o h míst dříve; dokud je ten větší, posuň ho o h míst doprava (jeden zápis) a vrať se o h míst zpět.
4. Vlož klíč do mezery, u které se zastavil (ještě jeden zápis, pokud se nepohnul, odpadá): klíče vzdálené h jsou teď seřazené, řetězec po řetězci.
5. Opakuj s dalším menším přírůstkem; poslední průchod, s h = 1, je přímé řazení vkládáním nad klíči, které už jsou skoro na svém místě.

```math
h_k = 4^k + 3 \cdot 2^{k-1} + 1
```

Pro k = 1, 2, 3 a tak dál dává tento vzorec přírůstky 8, 23, 77; poslední průchod má přírůstek 1.

## Předpoklady

- keys je seznam nejvýše 1024 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 1024 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `gaps` | seznam celých čísel |
| `n` | celé číslo |
| `shifts` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, gap, shifts, step, writes) |
| `writes` | celé číslo |

## Složitost

**O(n^(4/3)) v nejhorším případě pro tuto posloupnost**

Mez počítá srovnání a zápisy do pole. Na seřazeném vstupu každý průchod porovná každý klíč jednou
s klíčem o h míst dříve a nic nepřesune: Σ (n − h) srovnání přes přírůstky menší než n, 403 na
128 klíčích přes h = 77, 23, 8, 1. Pod devíti klíči je jediným přírůstkem 1, takže tam jde o
obyčejné řazení vkládáním. Na obráceném vstupu s 512 klíči udělá 4 664 srovnání a 4 399 zápisů,
zatímco přímé řazení vkládáním posouvá 130 816krát. V rámci průchodu jsou posuny inverze každého
h-řetězce. Mez O(n^(4/3)) je dokázaný nejhorší případ; na konkrétním vstupu může posloupnost
3h + 1 stále udělat méně, jak ukazuje obrácený případ, a poctivě porovnat posloupnosti umí jen
měření přes mnoho vstupů.

## Cíle učení

- Spusť průchody vkládáním se Sedgewickovými přírůstky 1, 8, 23, 77, 281, … a porovnej v laboratoři jejich počitadla s posloupností 3h + 1 na jednom vstupu.
- Napočítej Σ(n − h) srovnání přes její přírůstky h < n a žádný zápis na vstupu Already sorted.

## Časté omyly

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni přírůstky, počet srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý průchod stopy.
- **lose-the-key** · Pokaz vložení tak, aby se přesunutý klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **equal-keys-pass** · Nech každé h-řazení přesunout klíč i přes stejný klíč tím, že se zastaví jen u ostře menšího klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick), zvol **Step**
a spusť referenční požadavek níže, pak čti každý průchod: jeho přírůstek, srovnání, klíče posunuté
o h míst a zápisy. Potom spusť stejný seznam ve
[Shellově řazení 3h + 1](https://korczis.github.io/algoglyph/#/ide/shellsort-knuth) a porovnej
průchody. Nakonec obrať seznam 24 klíčů: do posloupnosti přibude přírůstek 23 a jediným srovnáním
přenese největší klíč přes celý seznam.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `shellsort-sedgewick-gaps-are-sequence`: přírůstky jsou Sedgewickovy 4^k + 3·2^(k − 1) + 1 menší než n, od největšího, a končí jedničkou
- `shellsort-sedgewick-shifts-equal-chain-inversions`: posuny jsou inverze každého h-řetězce, průchod po průchodu, přičemž každý řetězec se poté seřadí
- `shellsort-sedgewick-comparisons-predicted`: srovnání jsou v každém h-řetězci jeho inverze plus jedno zastavení za každý klíč, který není menší než všechny klíče před ním
- `shellsort-sedgewick-writes-are-shifts-plus-moved`: zápisy do pole jsou posuny plus jedno vložení za každý klíč, před nímž v jeho řetězci stojí větší klíč
- `shellsort-sedgewick-rows-consistent`: jeden typovaný řádek na každý přírůstek menší než n, v pořadí, každý přehraný proti předpovězenému průchodu: jeho přírůstek, srovnání, posuny a zápisy; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model Shellova řazení se Sedgewickovými přírůstky vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho přírůstky a počty srovnání, posunů a zápisů.

## Poznámky pro výuku

Nech žáky spočítat první přírůstky ze vzorce a říct, které z nich se pro dané n použijí; pak ať
ručně rozdělí seznam na jeho 8-řetězce a každý seřadí. Nezávislé orákulum předpovídá každý průchod
stejně, řetězec po řetězci, z inverzí každého řetězce, bez spuštění h-řazení. Pokažená cvičení jsou
vybraná tak, aby výstup mohl stále vypadat správně: když h-řazení nechá klíč přeskočit stejný
klíč, seznam je stále seřazený, a přesto orákulum odmítne posuny, protože se stejné klíče teď
přesouvají zbytečně. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model
vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný
seznam; ne že toto Rhai počítá tento model, ani jeho počty.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: přírůstek zapsaný jako h = …, šedý pruh pro srovnání jeho
h-řazení a tenčí jantarový pruh pro klíče, které posunul, oba v měřítku nejpracovitějšího
průchodu. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo průchodu, jeho
přírůstek a počty srovnání, posunů a zápisů slovy a čísly. `steps` ve výsledku drží tytéž řádky
jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se
ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.shellsort-sedgewick) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/shellsort-sedgewick) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/shellsort-sedgewick?file=algorithms%2Fshellsort-sedgewick%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.shellsort-sedgewick -` |
| HTTP | `POST /capabilities/algoglyph.shellsort-sedgewick/invoke` (`just capabilities http`) |
| MCP | `algoglyph_shellsort-sedgewick` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:2f1dd2ff4d2f5da11853083a47a55d8d99e431732bd4724e86294943a80ab75e` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/shellsort-sedgewick/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:096fea14e56e6c26fa1bb31e288e4981cdee286d26508dcaed5f7c255c14012d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
