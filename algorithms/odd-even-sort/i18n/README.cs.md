---
# Derived by `node scripts/i18n.mjs --write` from algorithms/odd-even-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/odd-even-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: odd-even-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Lichosudé transpoziční řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/odd-even-sort?file=algorithms%2Fodd-even-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů koly, která střídají liché dvojice (1, 2), (3, 4), … a sudé dvojice (0, 1), (2, 3), … a vymění každou dvojici v nesprávném pořadí; dvojice jednoho kola jsou disjunktní, takže na paralelním stroji je kolo jeden krok s jedním procesorem na dvojici. Řazení skončí po lichém a sudém kole bez výměny.

## Proč na tom záleží

Lichosudé transpoziční řazení je bublinkové řazení přeuspořádané pro paralelní hardware. Kolo se dívá jen na dvojice sousedů, které nesdílejí žádný klíč, liché nebo sudé dvojice, takže každou dvojici kola může ve stejném okamžiku seřadit její vlastní procesor. Kola se střídají, dokud liché i sudé kolo nenajdou nic k výměně. Je to nejjednodušší řadicí síť a dobré místo, kde oddělit dvě ceny, které sekvenční kód slévá: kola, kterých je málo, a srovnání, která zůstávají kvadratická.

## Jak to funguje

Každá výměna je mezi sousedy, odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí. n kol vždy stačí (Habermann 1972); toto řazení skončí nejpozději po 2⌈n/2⌉ + 2 kolech, po dvou klidných kolech, která pořadí dokážou. Posune se jen ostře větší levý klíč: řazení je stabilní.

Každý řádek `steps` je jedno kolo: první index jeho dvojic (1 pro lichá, 0 pro sudá), jeho srovnání, jedno na dvojici, a jeho výměny. Součty řádků jsou celkové počty.

### Krok za krokem

1. Jsou-li méně než dva klíče, skonči.
2. Liché kolo: porovnej dvojice (1, 2), (3, 4), … a vyměň každou dvojici, jejíž levý klíč je větší (dva zápisy do pole).
3. Sudé kolo: udělej totéž pro dvojice (0, 1), (2, 3), ….
4. Pokud ani jedno kolo nic nevyměnilo, každá dvojice sousedů je v pořadí: skonči.
5. Jinak opakuj od kroku 2.

## Předpoklady

- keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 256 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `last_exchange_round` | celé číslo |
| `n` | celé číslo |
| `rounds` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, start, step) |
| `writes` | celé číslo |

## Složitost

**n v nejlepším případě, n² v průměrném a nejhorším; dodatečná paměť 1**

Mez počítá kola, srovnání a zápisy do pole. Liché a sudé kolo dohromady porovnají každou dvojici sousedů jednou, n − 1 srovnání, takže srovnání je počet kol krát (n − 1)/2. Každá výměna je mezi sousedy a odstraní jednu inverzi, takže zápisů je dvojnásobek inverzí, stejně jako u bublinkového řazení. Habermann (1972) dokázal, že n kol seřadí libovolných n klíčů, takže poslední výměna přijde nejpozději v n-tém kole; tento skript pak potřebuje ještě jedno liché a sudé kolo bez výměny, aby věděl, že je hotovo: 2 kola a n − 1 srovnání na seřazeném vstupu.

## Cíle učení

- Sleduj údaj Rounds: každá výměna přijde během prvních n kol a běh skončí nejpozději po 2⌈n/2⌉ + 2.
- Čti Array writes jako dvojnásobek inverzí, stejně jako u bublinkového řazení.
- Sleduj, jak Already sorted skončí po dvou kolech a n − 1 srovnáních.

## Časté omyly

- Paralelní kola zmenší celkovou práci; na jednom procesoru zůstává kvadratická a málo je jen kol.

## Cvičení

- **predict-the-rounds** · Než to spustíš na osmi klíčích v obráceném pořadí, předpověz srovnání lichého a sudého kola dohromady a celkový počet výměn. Pak to spusť a přečti každé kolo stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **even-round-first** · Nech každou dvojici kol začít sudými dvojicemi. Výstup je stále seřazený; spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/odd-even-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každé kolo: liché nebo sudé, jeho srovnání a jeho výměny. Potom spusť osm klíčů v obráceném pořadí a najdi kolo poslední výměny: osmé, jak Habermannova mez dovoluje.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `odd-even-exchanges-are-inversions`: počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu
- `odd-even-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `odd-even-comparisons-per-round-pair`: srovnání je (kola / 2)(n - 1): liché a sudé kolo dohromady porovnají každou sousední dvojici jednou
- `odd-even-rounds-replay`: kol je tolik, kolik jich udělá přehrání, dokud liché i sudé kolo nic nevymění
- `odd-even-last-exchange-within-n`: poslední výměna přijde nejpozději v n-tém kole (Habermann 1972) a je to poslední kolo, ve kterém přehrání vyměňuje
- `odd-even-rows-consistent`: jeden typovaný řádek na kolo, lichá a sudá se střídají, každé přehrané na vstupu: jeho dvojice a jeho výměny; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model lichého a sudého transpozičního řazení, n dvojic kol, vrátí pro každý vstup vzestupnou permutaci se stejným počtem každého klíče; nic nedokazuje, že algorithm.rhai počítá tento model, že je jeho dřívější zastavení správné, ani jeho počty kol, srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky nakreslit dvojice lichého a sudého kola jako závorky pod seznamem a všimnout si, že závorky jednoho kola nikdy nesdílejí klíč, a právě proto je kolo jeden paralelní krok. Pak porovnej údaj Rounds se srovnáními: málo kol, kvadratická práce. Pokažené cvičení, které začíná každou dvojici kol sudými dvojicemi, seznam stále seřadí; nezávislé orákulum odmítne jeho stopu, protože kola se už nestřídají tak, jak je deklarováno. Řekni nahlas, že soubor v Leanu dokazuje pro svůj vlastní model, že n dvojic kol seřadí jakékoli klíče: že skript smí skončit dřív, drží orákulum a testy, ne důkaz.

## Přístupnost

Obrázek kreslí jeden řádek na kolo: značku za každou dvojici, kterou kolo porovná, zelenou značku na jejím levém klíči, dvojice světle jantarové, když kolo vyměňovalo, a šedé, když bylo klidné. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo kola, zda jsou jeho dvojice liché nebo sudé, jeho srovnání a jeho výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat kolo po kole. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.odd-even-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/odd-even-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/odd-even-sort?file=algorithms%2Fodd-even-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.odd-even-sort -` |
| HTTP | `POST /capabilities/algoglyph.odd-even-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_odd-even-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:af90e75999dd02f7690eab1ec5c3ec8268e9851ac5afa5e6dd08f8fd0a520455` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/odd-even-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a7f9c651ec4d93d54fb932476f78054f380df700e6915171b2432880d29e986f` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
