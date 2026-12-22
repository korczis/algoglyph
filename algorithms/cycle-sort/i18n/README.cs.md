---
# Derived by `node scripts/i18n.mjs --write` from algorithms/cycle-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/cycle-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: cycle-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Cyklické řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/cycle-sort?file=algorithms%2Fcycle-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů s nejmenším počtem zápisů do pole: pro každou výchozí pozici spočítá klíče za ní, které jsou menší než klíč na ní, což je konečné místo toho klíče (posunuté za stejné klíče, které už tam leží); zapíše ho tam, zvedne klíč, který vytlačil, a sleduje cyklus, dokud se neuzavře ve výchozí pozici.

## Proč na tom záleží

Cyklické řazení minimalizuje jedinou věc: zápisy do pole. Konečné místo každého klíče najde tak, že spočítá klíče menší než on, zapíše ho tam, zvedne klíč, který vytlačil, a pokračuje, dokud se cyklus neuzavře. Každý klíč mimo své místo se zapíše právě jednou, rovnou tam, kam patří, a klíče, který už na místě je, se nikdy nedotkne, takže zápisů je tolik, kolik pozic se ve vstupu a v seřazeném seznamu liší. To je důležité tam, kde je zápis drahý, například u flashové paměti, a má to jasnou cenu: počítání míst stojí na každém vstupu aspoň n(n − 1)/2 srovnání.

## Jak to funguje

Každý klíč se zapíše nejvýše jednou, rovnou na své konečné místo, takže `writes` je počet klíčů mimo své místo a nikdy víc než n. Nalezení míst stojí aspoň n(n − 1)/2 srovnání, na seřazeném vstupu přesně tolik. Stejné klíče mohou změnit pořadí: řazení je nestabilní.

Každý řádek `steps` je jedna výchozí pozice (poslední žádnou nepotřebuje): klíč, který držela, zápisy cyklu, který otevřela (žádné, když ten klíč už byl na místě), a srovnání na ni vynaložená. Součty řádků jsou celkové počty.

### Krok za krokem

1. Vezmi výchozí pozici 0 a zvedni její klíč.
2. Spočítej klíče za výchozí pozicí, které jsou menší: výchozí pozice plus tento počet je místo klíče; posuň se za stejné klíče, které už tam leží.
3. Je-li tím místem sama výchozí pozice, klíč už je na místě: přejdi k další výchozí pozici.
4. Jinak zapiš klíč na jeho místo (jeden zápis do pole), zvedni klíč, který tam byl, a najdi jeho místo stejně.
5. Opakuj, dokud místem klíče není výchozí pozice: cyklus je uzavřený. Pak přejdi k další výchozí pozici, až po předposlední.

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
| `cycles` | celé číslo |
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, key, start, step, writes) |
| `writes` | celé číslo |

## Složitost

**n² v každém případě; dodatečná paměť 1**

Mez počítá srovnání a zápisy do pole. Každá výchozí pozice spočítá klíče za sebou, takže každý vstup stojí aspoň n(n − 1)/2 srovnání, přesně tolik na seřazeném vstupu, kde se žádný cyklus neotevře; sledování cyklu zopakuje počítání pro každý klíč, který posune. Zápisy žádnou simulaci nepotřebují: jsou to pozice, kde se vstup liší od svého seřazeného pořadí, nikdy víc než n. Obrácený vstup se rozpadne na cykly délky dvě, ve kterých si každý klíč vymění místo se svým zrcadlem: osm klíčů stojí osm zápisů ve čtyřech cyklech.

## Cíle učení

- Čti Array writes jako počet klíčů mimo své místo: každý se zapíše jednou, rovnou na svou konečnou pozici, a nikdy jich není víc než n.
- Napočítej aspoň n(n − 1)/2 srovnání na každém vstupu a přesně tolik bez jediného zápisu na Already sorted.
- Sleduj, jak se Reversed rozpadne na cykly délky dvě, ve kterých si každý klíč vymění místo se svým zrcadlem, zatímco Random permutation tvoří dlouhé cykly.

## Časté omyly

- Málo zápisů znamená málo práce; srovnání zůstávají kvadratická na každém vstupu, Already sorted nevyjímaje.

## Cvičení

- **predict-the-writes** · Než to spustíš, porovnej klíče s jejich seřazeným pořadím a spočítej pozice, které se liší: tolik zápisů řazení udělá. Pak to spusť a přečti zápisy každého řádku stopy.
- **skip-no-equal-key** · Pokaz první krok každého cyklu tak, aby už nepřeskakoval klíče stejné jako ten, který umisťuje, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Výstup je stále seřazený.
- **miscount-first-write** · Nech první zápis každého cyklu nezapočítat. Výstup je stále seřazený; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/cycle-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každou výchozí pozici: klíč, který držela, zápisy jejího cyklu a její srovnání. Potom spusť `[2, 3, 4, 5, 1]`: jeden cyklus o pěti zápisech.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `cycle-writes-are-misplaced-positions`: zápisů do pole je tolik, kolik pozic se ve vstupu liší od referenčního seřazení: každý klíč se zapíše jednou, na své konečné místo
- `cycle-comparisons-at-least-all-pairs`: srovnání je aspoň n(n - 1)/2, jen za počítací průchody, a rovnají se tomu, co porovnají přehrané výchozí pozice
- `cycle-cycles-replay`: cykly jsou výchozí pozice, jejichž klíč při jejich dosažení ještě nebyl na místě
- `cycle-rows-consistent`: jeden typovaný řádek na každou výchozí pozici kromě poslední, každý přehraný na vstupu: klíč, který držela, zápisy jejího cyklu a její srovnání; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model cyklického řazení, ve kterém se každý klíč rozmístí na své konečné místo podle počtů menších klíčů, vrací vzestupný seznam s každým klíčem tolikrát jako vstup, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty cyklů, srovnání a zápisů.

## Poznámky pro výuku

Nech žáky napsat seřazený seznam pod vstup a zakroužkovat pozice, které se liší: to jsou všechny zápisy, které řazení udělá, ještě než se spustí. Pak s nimi ručně projdi jeden cyklus od jeho výchozí pozice. Pokažené cvičení, které přestane přeskakovat stejné klíče, seznam stále seřadí, ale zapíše klíč na stejný klíč, a nezávislé orákulum odmítne počet zápisů. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupný seznam s každým klíčem tolikrát jako vstup a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na výchozí pozici: šedé pásmo nad pozicemi před ní, světle jantarové pásmo nad zbytkem, tmavší jantarový pruh tak dlouhý, kolik zápisů má cyklus, a zelenou značku na výchozí pozici. Nic není řečeno jen barvou: popisek pod obrázkem uvádí výchozí pozici, její klíč, zápisy jejího cyklu nebo to, že klíč už byl na místě, a její srovnání slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat pozici po pozici. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.cycle-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/cycle-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/cycle-sort?file=algorithms%2Fcycle-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.cycle-sort -` |
| HTTP | `POST /capabilities/algoglyph.cycle-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_cycle-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:2e0667aa35ac1edbcbe4681335d94488f68adf19b664a38465f96b49dc272be4` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/cycle-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:099a8a114b81eb195af4a12393c49ced64e369f298d26257a9a67dca9332e89c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
