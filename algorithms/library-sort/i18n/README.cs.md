---
# Derived by `node scripts/i18n.mjs --write` from algorithms/library-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/library-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: library-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Knihovnické řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/library-sort?file=algorithms%2Flibrary-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů vkládáním do police s mezerami, jako knihy v knihovně, kde se nechává volné místo: binární vyhledávání přes obsazené buňky najde místo každého klíče za stejnými klíči a vložení posouvá klíče jen k nejbližší mezeře. Po 1, 2, 4, … klíčích se police znovu rozprostře a za každým klíčem nechá mezeru.

## Proč na tom záleží

Řazení vkládáním je pomalé, protože každé vložení posune každý větší klíč. Knihovník, který za
každou knihou nechá trochu místa, se tomu vyhne: nová kniha odsune sousedy jen k nejbližšímu
volnému místu. Knihovnické řazení (Bender, Farach-Colton a Mosteiro, 2004) je tato myšlenka
zpřesněná: drž seřazené klíče na polici s mezerami, místo každého klíče najdi binárním
vyhledáváním, posouvej jen k nejbližší mezeře a polici znovu rozprostři, kdykoli se počet klíčů
zdvojnásobí. Je to nejjasnější příklad, jak si koupit čas za místo, a meze, která platí jen s
vysokou pravděpodobností, protože publikovaná verze vkládá klíče v náhodném pořadí.

## Jak to funguje

Police má 2n + 2 buněk. Klíče se vkládají v pořadí vstupu (publikovaný algoritmus vkládá v náhodném pořadí kvůli své mezi platné s vysokou pravděpodobností; tento je deterministický). Srovnání je jeden dotaz hledání; buňky police jsou pomocné zápisy, počítané jako buňky, jejichž klíč se mezi dvěma vloženími změní; zpětné kopírování je n zápisů do pole a rozprostření je ⌊lg(n − 1)⌋ + 1.

Každý řádek `steps` je jedno vložení: klíč, buňka, do níž dopadl, dotazy jeho hledání, klíče, které posunul k nejbližší mezeře, a zda se police těsně před ním rozprostřela. Součty řádků jsou celkové počty.

### Krok za krokem

1. Připrav polici o 2n + 2 buňkách, všechny prázdné.
2. Před klíči s pořadovým číslem 1, 2, 4, 8, … (počítáno od 0) polici rozprostři: vezmi klíče na polici v pořadí a j-tý dej do buňky 2j + 1, takže za každým následuje mezera.
3. Místo nového klíče najdi půlicím hledáním přes používanou část police: dotaz na prostřední buňku, nebo na první obsazenou buňku za ní; ponech polovinu, která místo obsahuje, a to je za posledním klíčem, který není větší než nový.
4. Je-li ta buňka mezerou, dej klíč do ní. Jinak posuň klíče od ní až k nejbližší mezeře vpravo o buňku doprava, nebo, pokud žádná není, klíče až k nejbližší mezeře vlevo o buňku doleva, a dej klíč do uvolněné buňky.
5. Když jsou na polici všechny klíče, zkopíruj je zpět do pole v pořadí police.

## Předpoklady

- keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 256 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `aux_writes` | celé číslo |
| `comparisons` | celé číslo |
| `n` | celé číslo |
| `rebalances` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (cell, comparisons, key, moved, rebalanced, step) |
| `writes` | celé číslo |

## Složitost

**n log n s vysokou pravděpodobností; pomocné místo (1 + ε) n**

Mez počítá dotazy, zápisy do pole a pomocné zápisy, tedy buňky police, jejichž klíč se změní. Do
pole zapisuje jen zpětné kopírování, takže zápisů do pole je na každém vstupu přesně n a
rozprostření přesně ⌊lg(n − 1)⌋ + 1. Dotazů je na klíč zhruba lg používané části police. Posuny
závisejí na tom, kde jsou mezery: na vstupu Already sorted dopadne každý klíč do mezery na pravém
konci a nic se neposouvá (384 pomocných zápisů na 256 klíčích), zatímco na vstupu Reversed jde
každý klíč na levý konec, kde mezery mezi rozprostřeními dojdou (22 101 pomocných zápisů na 256
klíčích). Publikovaná mez O(n log n) předpokládá náhodné pořadí vkládání; tento balíček vkládá v
pořadí vstupu, takže tu tato mez zaručena není.

## Cíle učení

- Sleduj pomocný pruh: každý klíč se umístí binárním vyhledáváním a posune se jen k nejbližší mezeře.
- Sleduj, jak se police znovu rozprostře po 1, 2, 4, 8 a dalších mocninách dvou vložení, po jedné fázi v údaji Phase.
- Napočítej přesně n zápisů do pole na každém vstupu: každý posun je pomocný zápis a do pole zapisuje jen závěrečné kopírování.

## Časté omyly

- Knihovnické řazení je n log n na každém vstupu; publikovaná mez platí s vysokou pravděpodobností, ne deterministicky.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet rozprostření a zápisů do pole na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy včetně dotazů a buněk.
- **lose-the-key** · Pokaz zpětné kopírování tak, aby se klíč zapsal do pole změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **never-spread** · Zařiď, aby se police nikdy nerozprostřela. Výstup je stále seřazený, protože vpravo vždy zbude mezera; spusť to a přečti, které vlastnosti nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené zpětné kopírování, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/library-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, buňku, do níž dopadl, jeho dotazy, klíče,
které posunul, a zda těsně před ním přišlo rozprostření. Potom seznam nejdřív seřaď a spusť znovu:
žádný klíč se neposune. Nakonec ho obrať a sleduj, jak se posuny hromadí na levém konci až do
dalšího rozprostření.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `library-rebalances-are-powers-of-two`: rozprostření je ⌊lg(n − 1)⌋ + 1, jedno před klíči s pořadovým číslem 1, 2, 4, … (pod dva klíče žádné)
- `library-writes-are-the-copy-back`: zápisy do pole jsou n klíčů zkopírovaných zpět z police (pod dva klíče žádné)
- `library-shelf-replayed`: dotazy, buňka a posunuté klíče každého vložení a pomocné zápisy se rovnají přehrání police podle popsaných pravidel
- `library-rows-consistent`: jeden typovaný řádek na každý klíč, pokud jsou alespoň dva, v pořadí vstupu, s příznakem rozprostření na mocninách dvou, a police po něm čte vzestupně; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model knihovnického řazení (vkládání za stejné klíče, mezery police odmyšlené) vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho mezery, dotazy, rozprostření a počty zápisů.

## Poznámky pro výuku

Nech žáky předpovědět počet rozprostření a zápisů do pole pro libovolný seznam n klíčů, než ho
spustí: obojí plyne jen z n. Pak se zeptej, které vstupy nutí klíče k posunům, a nech je to ověřit
na Already sorted a Reversed. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat
správně: bez rozprostření je seznam stále seřazený, protože vpravo vždy zbude mezera, a přesto
nezávislé orákulum odmítne počet rozprostření i přehranou polici. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho vlastní seznamový model s odmyšlenými mezerami vrací vzestupnou permutaci vstupu
a že jeho výstup na každém referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento
model, a nic o mezerách. Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedé pásmo pro celou polici, zelenou značku na buňce, do
níž klíč dopadl, jantarové pásmo nad klíči, které posunul, a tenkou modrou čáru nad řádkem, když
mu předcházelo rozprostření. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, zda mu předcházelo rozprostření, klíč, jeho buňku, dotazy a posunuté klíče slovy a čísly.
`steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat vložení
po vložení. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.library-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/library-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/library-sort?file=algorithms%2Flibrary-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.library-sort -` |
| HTTP | `POST /capabilities/algoglyph.library-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_library-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:e62e2b79f418e9f763d5506dafffaeb6d64431efd948a2fc1d636ffa5d4784fd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/library-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2b4df3ce3cbe9973c4720726bfefa87fd99d92d7bfb48f17468a021609a23d2d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
