---
# Derived by `node scripts/i18n.mjs --write` from algorithms/selection-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/selection-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: selection-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení výběrem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/selection-sort?file=algorithms%2Fselection-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tak, že pro každou pozici zleva vybere nejmenší klíč ze zbytku a vymění ho na tuto pozici.

## Proč na tom záleží

Řazení výběrem je způsob, jakým řadí člověk, který přehlédne všechno, co zbývá, vybere nejmenší a
položí ho jako další: najdi minimum, vyměň ho na místo, opakuj. Počet jeho srovnání vůbec nezávisí na
vstupu, a proto je to nejjasnější příklad algoritmu, jehož cenu určuje jen velikost vstupu. S
výměnami je to naopak: nejvýše jedna na pozici, celkem nejvýše n − 1, méně než u kteréhokoli jiného
elementárního řazení, a proto má stále smysl tam, kde zápis stojí mnohem víc než srovnání. Je to také
nejprostší příklad nestabilního řazení: jediná dlouhá výměna může přenést klíč přes jiný, stejný
klíč.

## Jak to funguje

Průchody porovnají každou dvojici právě jednou: n(n − 1)/2 srovnání na každém vstupu, seřazeném i neseřazeném. Pozice, jejíž minimum už stojí na místě, nestojí nic, každá jiná jednu výměnu o dvou zápisech do pole, takže zápisů nikdy není víc než 2(n − 1) a na seřazeném vstupu není žádný: nejméně výměn ze všech elementárních řazení. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod: pozice, kterou plní, index vybraného minima (při shodě klíčů to nejlevější, takže pozice, která už drží nejmenší klíč, zůstane), tento klíč, počet srovnání jeho prohledání a zda vyměňoval. Součty řádků jsou celkové počty.

### Krok za krokem

1. Začni na pozici 0; vše od ní až po konec je neseřazený zbytek.
2. Projdi zbytek jednou a porovnej každý klíč s dosud nejmenším nalezeným; ze shodných minim ponech to nejlevější.
3. Pokud toto minimum ještě nestojí na dané pozici, vyměň oba klíče (dva zápisy do pole); jinak nezapisuj nic.
4. Přejdi na další pozici; zaplněný začátek naroste o jeden klíč a drží nejmenší klíče v pořadí.
5. Skonči, když zbývá jediný klíč: je největší a už stojí na místě.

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
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanged, key, min, position, step) |
| `writes` | celé číslo |

## Složitost

**n²/2 srovnání, n − 1 výměn**

Mez počítá srovnání a zápisy do pole. Průchod pro pozici i porovná každý z n − 1 − i klíčů za ní
jednou, takže každý vstup stojí n(n − 1)/2 srovnání: 32 640 na mezi 256 klíčů, seřazený nebo ne.
Průchod vyměňuje jen tehdy, když klíč na jeho pozici není nejmenší ze zbytku, takže výměn je tolik,
kolik pozic ještě nedrží svůj seřazený klíč, když na ně průchod dojde. Na navzájem různých klíčích je
to n minus počet cyklů permutace: žádná na seřazeném vstupu, ⌊n/2⌋ na obráceném vstupu a n − 1 na
rotaci o jedno místo, což je nejhorší případ s 2(n − 1) zápisy.

## Cíle učení

- Napočítej n(n − 1)/2 srovnání na každém vstupu, Already sorted nevyjímaje.
- Sleduj, že Array writes zůstanou nejvýše 2(n − 1): nejvýše jedna výměna na pozici, po dvou zápisech.

## Časté omyly

- Seřazený vstup řazení výběrem zrychlí; ve skutečnosti porovnává přesně stejně a jen zápisy klesnou na nulu.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, výměn a zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč zapsal zpět změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **rightmost-minimum** · Nech prohledání ponechat poslední ze shodných minim tím, že se posune i na stejný klíč. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená výměna, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/selection-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každý průchod: pozici, kterou plní, minimum, které vybral, jeho
srovnání a zda vyměňoval. Potom seznam nejdřív seřaď vzestupně a spusť znovu: srovnání zůstanou na
66 a žádný průchod nevyměňuje. Nakonec spusť `[2, 2, 1]` a sleduj, jak se první dvojka ocitne za
druhou.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `comparisons-are-all-pairs`: počet srovnání je n(n - 1)/2 na každém vstupu: každé prohledání porovná každý klíč za svou pozicí jednou
- `exchanges-equal-misplaced-positions`: počet výměn se rovná počtu pozic, které v okamžiku plnění ještě nedrží svůj klíč z referenčního seřazení, přičemž nejlevější ze shodných minim zůstává na místě
- `writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu, a tedy nejvýše 2(n - 1)
- `selection-rows-consistent`: jeden typovaný řádek na každou pozici kromě poslední, v pořadí, každý přehraný proti vstupu: nejlevější minimum zbytku, jeho prohledání a jeho výměna; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model řazení výběrem vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky předpovědět počet srovnání pro libovolný seznam n klíčů, než ho spustí, a pak předpovědět
výměny tak, že projdou seřazený seznam zleva doprava a u každé pozice se zeptají, zda klíč, který tam
už je, je ten, který tam patří. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat
správně: když si prohledání ponechá poslední ze shodných minim místo prvního, seznam je stále
seřazený, a přesto nezávislé orákulum odmítne počet výměn, protože se teď zbytečně vyměňují stejné
klíče. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou
permutaci vstupu, ne že toto Rhai počítá tento model; Rhai je ověřeno shodou s orákulem a
referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: šedé pásmo nad zaplněným začátkem, světle jantarové pásmo nad
zbytkem, který průchod prohledal, zelenou značku na pozici, kterou plní, a když vyměňoval, jantarovou
značku tam, odkud minimum přišlo. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
průchodu, jeho klíč, pozici, odkud klíč přišel, a počet srovnání slovy a čísly. `steps` ve výsledku
drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník
Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.selection-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/selection-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/selection-sort?file=algorithms%2Fselection-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.selection-sort -` |
| HTTP | `POST /capabilities/algoglyph.selection-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_selection-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:9d77fc2d18835946c8ba04e79bcdaeb573cf224bcc5aa9e851bdea940c7e2b51` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/selection-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:74c3cc7d3647386bf6321db984a55a7f6c3e4bb39269327b68dd2102f6728e46` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
