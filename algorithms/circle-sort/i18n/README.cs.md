---
# Derived by `node scripts/i18n.mjs --write` from algorithms/circle-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/circle-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: circle-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Kruhové řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/circle-sort?file=algorithms%2Fcircle-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tahy: porovná a případně vymění první klíč s posledním, druhý s předposledním a tak dál dokola (lichý prostřední klíč s jeho pravým sousedem), pak stejně projde obě poloviny, rekurzivně; celé tahy opakuje, dokud některý nic nevymění.

## Proč na tom záleží

Kruhové řazení porovnává klíče v zrcadlových dvojicích: první s posledním, druhý s předposledním a tak dál směrem ke středu, a pak totéž uvnitř každé poloviny, rekurzivně. Celý tah kruhů se opakuje, dokud některý nic nevymění. Zajímavé je, že tvar tahu, a tedy jeho srovnání, závisí jen na n; na klíčích závisí jen počet tahů, a nikdo nedokázal, kolik jich je potřeba. Je to malý, poctivý příklad algoritmu, který se snadno spouští, a přesto zůstává otevřený k analýze.

## Jak to funguje

Srovnání jednoho tahu závisí jen na n, takže `comparisons` je `sweeps` krát toto číslo. Každá výměna jsou dva zápisy do pole. Seřazený vstup potřebuje jeden tah; dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden celý tah: jeho srovnání a jeho výměny. Součty řádků jsou celkové počty a jen poslední nic nevymění.

### Krok za krokem

1. Jsou-li méně než dva klíče, skonči.
2. Tah: přes celý seznam porovnej každý klíč s jeho zrcadlem z druhého konce a vyměň je, když je levý větší (dva zápisy do pole); při liché délce porovnej prostřední klíč s jeho pravým sousedem.
3. Rozděl rozsah na dvě poloviny a projdi každou stejně, až po jednotlivé klíče.
4. Pokud celý tah nic nevyměnil, klíče jsou seřazené: skonči. Jinak udělej další tah.

## Předpoklady

- keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 512 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, step) |
| `sweeps` | celé číslo |
| `writes` | celé číslo |

## Složitost

**n log n v nejlepším případě, průměrný a nejhorší neznámý; dodatečná paměť log n**

Mez počítá tahy, srovnání a zápisy do pole. Jeden tah porovná ⌈len/2⌉ dvojic v každém kruhu svého půlicího stromu, což je číslo závislé jen na n, takže srovnání je počet tahů krát toto číslo: jeden tah a (n/2) lg n srovnání na seřazeném vstupu, je-li n mocnina dvou, 12 pro osm klíčů. Každá výměna jsou dva zápisy. Kolik tahů potřebuje nejhorší vstup, není známo: žádná analýza to neomezuje a smlouva jen ověřuje, že tahy skončí u prvního klidného.

## Cíle učení

- Spočítej tahy v údaji Phase: každý tah udělá stejná srovnání, takže údaj Comparisons je počet tahů krát srovnání jednoho tahu.
- Sleduj, že Already sorted stojí jeden tah a žádný zápis, (n/2) lg n srovnání, je-li n mocnina dvou.
- Sleduj, jak Reversed otočí hned první kruh: dva tahy a 2⌊n/2⌋ zápisů do pole.

## Časté omyly

- Je známo, že počet tahů je logaritmický; autor to tvrdí bez důkazu a žádná analýza ho neomezuje.

## Cvičení

- **predict-the-sweep** · Než to spustíš na sedmi klíčích, spočítej srovnání jednoho tahu: ⌈len/2⌉ pro celý kruh, pak pro každou polovinu až po jednotlivé klíče. Pak to spusť a přečti srovnání každého řádku stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **one-sweep-too-many** · Nech řazení vždy udělat druhý tah, než skončí. Výstup je stále seřazený; spusť to na klíčích, které už jsou v pořadí, a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/circle-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý tah: jeho srovnání, vždy stejná, a jeho výměny, ubývající k nule. Potom spusť osm klíčů v obráceném pořadí a sleduj, jak je první tah otočí.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `circle-comparisons-per-sweep-from-n`: srovnání je počet tahů krát to, co porovná jeden tah přes n klíčů, ceil(len / 2) na každý kruh půlicího stromu
- `circle-exchanges-replay`: výměn je tolik, kolik jich tahy udělají při přehrání na vstupu
- `circle-sweeps-until-quiet`: tahy pokračují až do prvního, který nic nevymění
- `circle-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `circle-rows-consistent`: jeden typovaný řádek na tah, každý přehraný na vstupu: jeho srovnání a jeho výměny, klidný jen poslední; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro svůj vlastní model nad přirozenými čísly, že tah bez výměny najde klíče seřazené, že každá výměna zvýší omezený vážený součet, takže tahy skončí, a že výsledek je proto jediné vzestupné uspořádání klíčů. Nic nedokazuje, že algorithm.rhai počítá tento model, ani počty, které hlásí, ani jak málo tahů stačí; Rhai je ověřeno shodou s nezávislým orákulem a referenčními případy.

## Poznámky pro výuku

Nech žáky spočítat srovnání jednoho tahu ručně, ⌈len/2⌉ pro celý rozsah a pak pro každou polovinu, dřív než cokoli spustí; každý řádek stopy musí ukázat toto číslo. Pak se zeptej, co se mění od vstupu ke vstupu: jen počet řádků. Pokažené cvičení, které vždy udělá druhý tah, seznam stále seřadí, a nezávislé orákulum odmítne jeho počet tahů. Řekni nahlas, proč tahy skončí, jak to dokazuje soubor v Leanu: každá výměna posune větší klíč doprava, takže součet klíčů vážený jejich pozicemi roste, a růst donekonečna nemůže.

## Přístupnost

Obrázek kreslí jeden řádek na tah: šedé pásmo nad každou pozicí, kterou tah navštívil, a tmavší jantarový pruh tak dlouhý, kolik výměn tah udělal. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo tahu, jeho srovnání a jeho výměny slovy a čísly a říká, kdy tah našel klíče seřazené. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat tah po tahu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.circle-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/circle-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/circle-sort?file=algorithms%2Fcircle-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.circle-sort -` |
| HTTP | `POST /capabilities/algoglyph.circle-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_circle-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:3cbdffc6770b66f89a81864f1c7bbbbaf86abd910e26684ea53e9b975c262c02` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/circle-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5b0045f79e0b89bff8b1988fd9c38bc68daaaca7c703bc4038ec52a9c9bc8b5a` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
