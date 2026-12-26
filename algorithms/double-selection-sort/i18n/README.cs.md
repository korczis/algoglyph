---
# Derived by `node scripts/i18n.mjs --write` from algorithms/double-selection-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/double-selection-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: double-selection-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dvojité řazení výběrem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/double-selection-sort?file=algorithms%2Fdouble-selection-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů průchody přes neseřazený střed, které najdou jeho minimum a maximum současně a vymění je na oba konce, takže se střed za průchod zkrátí o dva klíče a průchodů je ⌊n/2⌋.

## Proč na tom záleží

Dvojité řazení výběrem spouští řazení výběrem z obou konců zároveň: jedno prohledání neseřazeného středu najde jeho nejmenší i největší klíč a oba se vymění na konce, takže se střed za průchod zkrátí o dva klíče. Je to dobrá zkouška lákavé myšlenky, že nalezení dvou extrémů najednou práci způlí. Způlí průchody, ale klíč, který není novým minimem, se stále musí porovnat s maximem, takže srovnání zůstávají řádu n². Jeden případ vyžaduje pozornost: když maximum začíná tam, kam se chystá jít minimum, první výměna ho přesune.

## Jak to funguje

Každý klíč průchodu se porovná s dosavadním minimem a, když není menší, s dosavadním maximem: mezi ⌊n²/4⌋ srovnáními (obrácený vstup) a 2⌊n²/4⌋ (seřazený). Průchod udělá nejvýše dvě výměny, každou o dvou zápisech do pole. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod přes střed od `lo` do `hi`: index minima, které našel (nejlevější ze shodných), a maxima (nejpravější), jeho srovnání a jeho výměny. Součty řádků jsou celkové počty.

### Krok za krokem

1. Střed je celý seznam.
2. Prohledej střed jednou: porovnej každý klíč s dosavadním nejmenším a, když není menší, s dosavadním největším; drž nejlevější minimum a nejpravější maximum.
3. Vyměň minimum na levý konec středu (dva zápisy do pole), pokud už tam není.
4. Pokud bylo maximum na levém konci, právě se přesunulo tam, kde bylo minimum; vyměň ho odtud na pravý konec, pokud už tam není.
5. Zkrať střed o jeden klíč na každém konci a opakuj, dokud drží aspoň dva klíče.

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
| `n` | celé číslo |
| `passes` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, hi, lo, max, min, step) |
| `writes` | celé číslo |

## Složitost

**n² v každém případě; dodatečná paměť 1**

Mez počítá srovnání a zápisy do pole. Průchodů je ⌊n/2⌋. Průchod přes střed délky m porovná každý klíč po prvním jednou nebo dvakrát, jednou, když je novým minimem, takže udělá mezi m − 1 a 2(m − 1) srovnáními. Sečteno je to mezi ⌊n²/4⌋ srovnáními na obráceném vstupu, kde je každý klíč novým minimem, a 2⌊n²/4⌋ na seřazeném vstupu. Průchod udělá nejvýše dvě výměny, takže zápisů je nejvýše 4⌊n/2⌋.

## Cíle učení

- Sleduj, jak se dvě seřazená pásma uzavírají z obou konců, dva klíče umístěné za průchod.
- Napočítej mezi ⌊n²/4⌋ srovnáními na Reversed, kde je každý klíč novým minimem, a 2⌊n²/4⌋ na Already sorted, kde se každý klíč porovná i s maximem.
- Sleduj, že Array writes zůstanou nejvýše na 4⌊n/2⌋, dvě výměny na průchod.

## Časté omyly

- Nalezení obou extrémů v jednom průchodu způlí srovnání; způlí průchody a srovnání zůstávají řádu n².

## Cvičení

- **predict-the-comparisons** · Než to spustíš na sedmi klíčích v obráceném pořadí, předpověz srovnání: každý klíč průchodu po prvním je nové minimum, takže každý stojí jedno srovnání. Pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **forget-the-moved-maximum** · Odstraň opravu pro maximum, které začalo tam, kam jde minimum. Spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/double-selection-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý průchod: jeho střed, minimum a maximum, které našel, jeho srovnání a výměny. Potom spusť `[9, 1, 5, 3, 7]`, kde maximum začíná na levém konci, a přečti, jak ho první průchod přesto umístí.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `double-selection-passes-are-half-n`: průchodů je floor(n / 2): každý dá jeden klíč na každý konec středu
- `double-selection-comparisons-from-records`: srovnání leží mezi floor(n^2 / 4) a 2 floor(n^2 / 4) a rovnají se 2(hi - lo) na průchod méně nová ostrá minima, která jeho prohledání potká
- `double-selection-exchanges-replay`: výměn je tolik, kolik jich udělají přehrané průchody, nejvýše dvě na průchod
- `double-selection-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `double-selection-rows-consistent`: jeden typovaný řádek na průchod, každý přehraný na vstupu: jeho střed, nejlevější minimum a nejpravější maximum, které našel, jeho srovnání a výměny; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model dvojitého řazení výběrem, ve kterém jdou minimum a maximum středu na jeho konce, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty průchodů, srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky předpovědět srovnání seřazeného a obráceného vstupu stejné délky dřív, než je spustí, a vysvětlit, proč seřazený vstup stojí dvakrát tolik. Pokažené cvičení, které odstraní opravu pro maximum na levém konci, ukazuje, proč oprava existuje: minimum se pak pošle na pravý konec a výstup už není seřazený, což nezávislé orákulum pojmenuje. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: šedá pásma nad klíči už umístěnými na obou koncích, světle jantarové pásmo nad středem, který průchod prohledal, zelenou značku na minimu a modrou značku na maximu, které našel. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho střed, kde našel minimum a maximum, jeho srovnání a výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.double-selection-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/double-selection-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/double-selection-sort?file=algorithms%2Fdouble-selection-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.double-selection-sort -` |
| HTTP | `POST /capabilities/algoglyph.double-selection-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_double-selection-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:2095bb566a2f3bbb96bcd269b9696830ac622a00fdf3a0177781ec08070193cb` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/double-selection-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:621ed9bcfdfef5b5f983998ab1dd943998278fa6da32dabd95b7f3b8bda3c3ff` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
