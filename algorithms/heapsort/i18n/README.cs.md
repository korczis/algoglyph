---
# Derived by `node scripts/i18n.mjs --write` from algorithms/heapsort (i18n/*.md, algorithm.rhai, contract.json), algorithms/heapsort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: heapsort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení haldou

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/heapsort?file=algorithms%2Fheapsort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů na místě: zdola nahoru postaví maximovou haldu tak, že nechá klesnout každého rodiče od posledního až po kořen, a pak opakovaně vymění maximum v kořeni s posledním klíčem haldy, zmenší haldu o jeden klíč a nechá klesnout klíč, který kořen nahradil.

## Proč na tom záleží

Řazení haldou je řazení, které je rychlé i v nejhorším případě a nepotřebuje druhé pole: žádný vstup
ho nedonutí k víc než 2n⌊lg n⌋ srovnáním a klíče přesouvá jen výměnami uvnitř pole, které dostalo.
Dělá to tak, že z pole udělá prioritní frontu, binární haldu uloženou po úrovních, a pak se jí n − 1
krát zeptá na maximum. Je to nejjasnější místo, kde vidět, jak datová struktura mění cenu algoritmu:
fáze odebírání je tatáž myšlenka jako řazení výběrem a halda je to, co každou volbu maxima zlevní ze
skenu na lg n.

## Jak to funguje

`heap` je pole po dokončení stavby: každý rodič je alespoň tak velký jako jeho děti a největší klíče leží vlevo. Každý řádek `steps` je jedno odebrání: odebrané maximum, velikost haldy, která zbyla, a počty srovnání a výměn, které stálo jeho klesání. Srovnání je porovnání dvou dětí mezi sebou nebo rodiče s jeho větším dítětem; každá výměna jsou dva zápisy do pole. Obrácený vstup už haldou je, takže stavba udělá n − 1 srovnání a žádnou výměnu; žádný vstup nestojí víc než 2n⌊lg n⌋ srovnání a samé stejné klíče stojí 3n − 6.

### Krok za krokem

1. Čti pole jako binární strom: klíč na pozici k (číslováno od 1) má děti na pozicích 2k a 2k + 1.
2. Postav maximovou haldu zdola nahoru: pro každého rodiče od posledního, pozice ⌊n/2⌋, až po kořen nech jeho klíč klesnout, tedy ho vyměňuj s větším dítětem, dokud je to dítě větší.
3. Vyměň maximum v kořeni s posledním klíčem haldy; ten klíč je teď na svém konečném místě.
4. Zmenši haldu o jeden klíč a nech klesnout klíč, který nahradil kořen, aby se halda obnovila.
5. Opakuj, dokud v haldě nezůstane jediný klíč; pole je pak vzestupné.

## Předpoklady

- keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[19, 7, 42, 3, … 12 položek]` | nejvýše 512 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `build_comparisons` | celé číslo |
| `build_exchanges` | celé číslo |
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `heap` | seznam celých čísel |
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, heap_size, removed) |
| `writes` | celé číslo |

## Složitost

**nejhůře 2 n lg n srovnání, na místě**

Mez počítá srovnání a výměny, každá výměna jsou dva zápisy do pole. Klesání porovná obě děti a pak
rodiče s větším z nich, takže stojí nejvýše dvě srovnání na úroveň haldy výšky ⌊lg n⌋: celé řazení
udělá nejvýše 2n⌊lg n⌋ srovnání (9 216 na mezi 512 klíčů). Stavba haldy zdola nahoru je levnější, než
vypadá: většina rodičů sedí u listů a klesne jen o úroveň nebo dvě, takže stavba udělá nejvýše
2n − 2ν(n) − e₂(n) srovnání, méně než 2n. Obrácený vstup už haldou je, stavba ho stojí n − 1 srovnání a
žádnou výměnu, a samé stejné klíče stojí celkem 3n − 6 srovnání. Seřazený vstup dobrým případem není:
od haldy má nejdál.

## Cíle učení

- Spusť Reversed: vstup už je maximová halda, takže stavba udělá n − 1 srovnání a žádný zápis před první výměnou.
- Přečti Comparisons na 512 klíčích: 7 604 na Random permutation, 7 958 na Already sorted a na žádném vstupu nikdy víc než 2n⌊lg n⌋ = 9 216.
- Vysvětli, proč stavba haldy zdola nahoru stojí méně než 2n srovnání, kdežto každé z n − 1 odebrání stojí až dvě na úroveň.

## Časté omyly

- Seřazený vstup řazení haldou zrychlí; na 512 klíčích stojí Already sorted 7 958 srovnání, víc než 7 604 na Random permutation.

## Cvičení

- **reversed-is-a-heap** · Než to spustíš, odhadni počet srovnání a výměn při stavbě na dvanácti klíčích v sestupném pořadí; pak to spusť a přečti počty stavby a každý řádek odebrání.
- **sink-to-the-smaller-child** · Pokaz klesání tak, aby se rodič posouval k menšímu dítěti, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **forget-the-root-exchange** · Vynech výměnu kořene s posledním klíčem z průběžného součtu, jako by zápisy stály jen výměny při klesání. Seznam je stále seřazený; spusť to a přečti, které počty orákulum odmítne.
- **check-lies** · Totéž pokažené klesání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/heapsort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé odebrání: maximum odebrané z kořene, velikost haldy, která
zbyla, a srovnání a výměny, které stálo jeho klesání. Potom seřaď klíče sestupně a spusť znovu: počty
stavby ukážou n − 1 srovnání a žádnou výměnu. Nakonec nastav všechny klíče stejné a ověř, že srovnání
je 3n − 6.

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `heap-is-max-heap`: halda po stavbě obsahuje klíče vstupu a každý rodič je alespoň tak velký jako jeho děti
- `heap-removals-replay`: jeden typovaný řádek na každé odebrání, i-té odebrání bere i-tý největší klíč z haldy o n − i klíčích, a řádky spolu se stavbou dávají v součtu celkové počty
- `heap-work-matches-reference`: počty srovnání a výměn, při stavbě i celkem, se rovnají počtům referenčního řazení haldou napsaného odděleně od balíčku
- `heap-within-bounds`: nejvýše 2n⌊lg n⌋ srovnání celkem a nejvýše 2n − 2ν(n) − e₂(n) při stavbě
- `heap-writes-twice-exchanges`: každá výměna jsou dva zápisy do pole a žádný jiný zápis není

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model fáze odebírání řazení haldou, který bere největší zbylý klíč a staví ho za ostatní, vrací vzestupnou permutaci vstupu, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho haldu, klesání či počty.

## Poznámky pro výuku

Nech žáky nakreslit dvanáct klíčů referenčního požadavku jako strom, než ho spustí, a odhadnout, kteří
rodiče při stavbě klesnou. Pokažená cvičení jsou vybraná tak, aby škoda byla buď hlasitá, nebo tichá:
klesání k menšímu dítěti rozbije haldu a s ní i seřazený seznam, kdežto vynechání výměny kořene ze
součtu nechá seznam seřazený a odmítnou ho jen počty. Řekni nahlas, co soubor v Leanu dokazuje: že
jeho vlastní seznamový model fáze odebírání vrací vzestupnou permutaci vstupu, ne že toto Rhai počítá
tento model, ani nic o haldě; Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na odebrání: šedý pruh nad klíči, které jsou ještě v haldě, zelenou značku
na pozici, do které se maximum vymění, a jednu jantarovou čárku za každou výměnu jeho klesání. Nic
není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo odebrání, odebraný klíč, jeho pozici,
počet zbylých klíčů a počty srovnání a výměn slovy a čísly. `steps` ve výsledku drží tytéž řádky jako
data, takže čtečka obrazovky může řazení sledovat odebrání po odebrání. Posuvník Step se ovládá
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.heapsort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/heapsort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/heapsort?file=algorithms%2Fheapsort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[19,7,42,3,25,11,36,8,30,14,2,27]}' \| just capabilities invoke algoglyph.heapsort -` |
| HTTP | `POST /capabilities/algoglyph.heapsort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_heapsort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:4711e495d695c34514c17142d569591cc58ce559aa70497d65580b8651f0c380` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/heapsort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:178ad1e1354f39c50de7fc0c97a54edb6ad652132247742c25191e3c8a88d6a1` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
