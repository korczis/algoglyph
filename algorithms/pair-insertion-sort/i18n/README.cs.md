---
# Derived by `node scripts/i18n.mjs --write` from algorithms/pair-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/pair-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: pair-insertion-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení vkládáním po dvojicích

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort?file=algorithms%2Fpair-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tak, že je vkládá po dvou, jak to dělá dual-pivot quicksort v Javě na malých úsecích: dvojici uspořádá, větší klíč přesune na místo a seřazené klíče přitom posouvá o dvě pozice doprava, pak od toho místa pokračuje menším klíčem a posouvá o jednu, takže klíče, které přeskočí oba, se pohnou jen jednou. Lichý poslední klíč se vloží sám.

## Proč na tom záleží

Řazení vkládáním po dvojicích je to řazení vkládáním, které dual-pivot quicksort v Javě spouští na
svých malých úsecích. Bere neseřazené klíče po dvou: jakmile je dvojice uspořádaná, větší klíč
projde seřazený začátek jako první a každý klíč, který přeskočí, se posune rovnou o dvě místa, čímž
udělá místo oběma; menší klíč pak pokračuje od místa, kde se větší zastavil, a posouvá klíče o jedno
místo. Klíč, který dvojice přeskočí společně, se pohne jednou místo dvakrát, takže zápisů ubude,
zatímco srovnání zůstanou jako u přímého vkládání plus jedno na dvojici. Je to malé, skutečné
inženýrské vylepšení a jasný příklad toho, jak se ze stabilního algoritmu stane nestabilní: dvojice
stejných klíčů vyjde v obráceném pořadí.

## Jak to funguje

Srovnání je dvojice sama se sebou nebo klíč proti seřazenému klíči; posun i vložení jsou každý jeden zápis do pole. Na seřazeném vstupu stojí každá dvojice tři srovnání a dva zápisy. Dvojice stejných klíčů se vloží v obráceném pořadí: řazení je nestabilní.

Každý řádek `steps` je jedno vložení: dvojice, na indexu jejího prvního klíče, s větším a menším klíčem, nebo lichého posledního klíče samotného (`single`, oba klíče stejné); se srovnáními a zápisy, které udělalo. Součty řádků jsou celkové počty.

### Krok za krokem

1. Považuj první klíč za seřazený začátek délky jedna.
2. Vezmi další dva klíče a porovnej je jednou, aby jeden byl větší a druhý menší.
3. Procházej začátek od pravého konce větším klíčem a každý větší klíč posuň o dvě místa doprava, dokud ho nezastaví klíč, který není větší, nebo začátek nedojde; tam větší klíč vlož.
4. Pokračuj od tohoto místa doleva menším klíčem, každý větší klíč posuň o jedno místo doprava a menší klíč vlož do mezery.
5. Opakuj s další dvojicí; zbude-li na konci jeden klíč, vlož ho sám jako u přímého vkládání.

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
| `n` | celé číslo |
| `pairs` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (at, big, comparisons, single, small, step, writes) |
| `writes` | celé číslo |

## Složitost

**n v nejlepším případě, n² v průměrném i nejhorším; pomocná paměť 1**

Mez počítá srovnání a zápisy do pole. Každá dvojice stojí jedno srovnání svých dvou klíčů, pak se
větší klíč porovná s každým klíčem začátku, který přeskočí, a s tím, který ho zastaví, a menší klíč
totéž nad klíči, které zbývají. Na už seřazeném vstupu se nic nepřeskakuje: tři srovnání a dva zápisy
na dvojici, tedy 382 srovnání a 254 zápisů na mezi 256 klíčů. Každý posun přenese klíč přes větší
klíč, který ve vstupu stál před ním, takže zápisy jsou inverze plus vložení: na 256 obrácených
klíčích 16 511 srovnání a 16 639 zápisů, stále kvadraticky, jako u každého řazení vkládáním.

## Cíle učení

- Sleduj, jak větší klíč každé dvojice posouvá úsek rovnou o dvě místa a menší pak pokračuje po jednom místě.
- Napočítej 3⌊(n − 1)/2⌋ srovnání, o jedno víc pro sudé n, a 2⌊(n − 1)/2⌋ zápisů do pole na vstupu Already sorted: každá dvojice se uspořádá a oba klíče se zapíšou zpět.
- Porovnej v laboratoři zápisy s řazením vkládáním na stejných klíčích.

## Časté omyly

- Řazení vkládáním po dvojicích je stabilní jako přímé vkládání; ve skutečnosti dvojice stejných klíčů vyjde obráceně.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet dvojic, srovnání a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz vložení menšího klíče tak, aby se zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **larger-key-passes-equal-keys** · Nech větší klíč každé dvojice přeskakovat i stejné klíče. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort), zvol **Step** a
spusť referenční požadavek níže, pak čti každé vložení: kde dvojice začala, její větší a menší klíč,
její srovnání a zápisy. Potom seznam nejdřív seřaď a spusť znovu: každá dvojice stojí tři srovnání a
dva zápisy a poslední klíč jedno srovnání. Nakonec spusť `[1, 2, 2]` a sleduj, jak dvojice stejných
klíčů vejde jako jedno vložení.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `pair-insertion-pairs-are-half`: dvojic je ⌊(n − 1)/2⌋: každý klíč po prvním se vkládá se svým sousedem, až na lichý poslední
- `pair-insertion-comparisons-predicted`: počet srovnání je jedno na dvojici, plus přeskoky každého klíče přes větší klíče začátku, plus jedno zastavení za každé procházení, kterému klíče nedošly
- `pair-insertion-writes-predicted`: zápisy do pole jsou posuny (klíče začátku, které každý klíč přeskočí) plus dvě vložení na dvojici a jedno za lichý poslední klíč, pokud se pohnul
- `pair-insertion-rows-consistent`: jeden typovaný řádek na dvojici a jeden za lichý poslední klíč, v pořadí, každý přehraný proti vstupu: kde začíná, jeho větší a menší klíč, jeho srovnání a zápisy; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model řazení vkládáním po dvojicích vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty dvojic, srovnání a zápisů.

## Poznámky pro výuku

Nech žáky před krokem na dvojici předpovědět její srovnání a zápisy tak, že spočtou klíče začátku
větší než větší klíč a ty, které leží mezi oběma klíči; pak ať řádek zkontrolují. Pokažená cvičení
jsou vybraná tak, aby výstup mohl stále vypadat správně: když větší klíč přeskakuje i stejné klíče,
seznam je stále seřazený, a přesto nezávislé orákulum odmítne počty srovnání a zápisů, protože se
klíče teď hýbou zbytečně. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model
vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním případu je očekávaný
seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a referenčními
případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad seřazeným začátkem, do kterého klíče vešly,
zelenou značku nad jednou nebo dvěma pozicemi převzatými ze vstupu a tenké jantarové pásmo, jehož
délka odpovídá zápisům vložení. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, dvojici nebo samotný klíč, kde začalo, a počty srovnání a zápisů slovy a čísly. `steps` ve
výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat vložení po vložení.
Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pair-insertion-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/pair-insertion-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/pair-insertion-sort?file=algorithms%2Fpair-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.pair-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.pair-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_pair-insertion-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:3cc90c7a0b4df752dc8e75a274864e2461f40c0b91501fb9836b5138a55a5f2d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/pair-insertion-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f24535a3e65ba3121f76d07a27e7b09817175681b1c11d7e08c399f05ab5825e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
