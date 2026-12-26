---
# Derived by `node scripts/i18n.mjs --write` from algorithms/two-way-insertion-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/two-way-insertion-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: two-way-insertion-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Obousměrné řazení vkládáním

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort?file=algorithms%2Ftwo-way-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů do výstupní oblasti o 2n + 1 buňkách, která začíná prvním klíčem uprostřed: binární hledání za stejnými klíči najde místo každého nového klíče v seřazeném bloku a blok se tam otevře posunem té strany od místa, která je kratší, takže roste oběma směry. Na konci se blok zkopíruje zpět.

## Proč na tom záleží

Přímé řazení vkládáním nechává seřazený úsek růst jen jedním směrem, takže malý klíč musí
odstrčit každý větší klíč. Obousměrné řazení vkládáním položí první klíč doprostřed výstupní
oblasti dvakrát větší než vstup a nechá úsek růst oběma směry: klíč si otevře místo posunem té
strany, která je kratší. Nové minimum nebo nové maximum pak nestojí žádný posun, a proto je obrácený
vstup, nejhorší případ přímého vkládání, jedním z jeho nejlepších případů. Je to nejprostší příklad
toho, jak za pomocnou paměť koupit méně přesunů, a úspory, která je konstantním násobkem, ne změnou
růstu.

## Jak to funguje

Srovnání je jeden dotaz hledání: mezi Σ⌊lg i⌋ a Σ(⌊lg i⌋ + 1) bez ohledu na pořadí. Výstupní oblast je pomocná: její zápisy se počítají jako buňky, jejichž klíč se mezi dvěma vloženími změní, zhruba polovina přesunů přímého vkládání; kopie zpět je n zápisů do pole. Stejné klíče si zachovají pořadí: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, jeho pozice v bloku před vložením (počet klíčů bloku, které nejsou větší), dotazy hledání, strana, která se otevřela, a počet klíčů, které tato strana posunula. Součty řádků jsou celkové počty.

### Krok za krokem

1. Polož první klíč do prostřední buňky prázdného pásu o 2n + 1 buňkách; ten tvoří blok.
2. Vezmi další klíč a prohledej blok půlením tak, aby hledání skončilo za posledním klíčem, který není větší než nový klíč; stejné klíče tak zachovají pořadí vstupu.
3. Spočti klíče bloku vlevo a vpravo od tohoto místa; je-li levá strana ostře kratší, posuň ji o buňku doleva, jinak posuň pravou stranu o buňku doprava.
4. Zapiš nový klíč do otevřené buňky; blok narostl o jednu buňku na jednom ze svých konců.
5. Až jsou všechny klíče uvnitř, zkopíruj blok zpět do pole, n zápisů do pole.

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
| `left_shifts` | celé číslo |
| `n` | celé číslo |
| `right_shifts` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, key, shifted, side, slot, step) |
| `writes` | celé číslo |

## Složitost

**n v nejlepším případě, n² v průměrném i nejhorším; pomocná paměť n**

Mez počítá srovnání, zápisy do pole a pomocné zápisy zvlášť. I-té vložení prohledává blok i klíčů,
takže udělá ⌊lg i⌋ nebo ⌊lg i⌋ + 1 dotazů bez ohledu na pořadí: 1 793 na 256 obrácených klíčích.
Zápisy do pole jsou jen kopie zpět, přesně n na každém vstupu. Pomocné zápisy jsou buňky, které se
změní: každý nový klíč a každý klíč, který jeho strana posunula, tedy n plus všechny posuny. Klíč
nikdy neposune víc než polovinu bloku, takže posunů je nejvýše zhruba n²/4, což je stále
kvadratické: vstup tvaru varhan na 64 klíčích posune 341 klíčů, zatímco seřazený a obrácený vstup
neposunou žádný a zapíšou n pomocných buněk.

## Cíle učení

- Sleduj, jak se úsek šíří ze středu pomocného pásu oběma směry a každý klíč posouvá kratší stranu.
- Napočítej n pomocných zápisů na vstupech Already sorted a Reversed, kde každý klíč dopadne na konec úseku bez jediného posunu.
- Napočítej přesně n zápisů do pole na každém vstupu, tedy kopii zpět z výstupní oblasti.

## Časté omyly

- Růst oběma směry změní řád růstu posunů; ve skutečnosti ušetří konstantní násobek a posuny zůstanou kvadratické.

## Cvičení

- **count-the-sorted-case** · Než to spustíš, odhadni počet srovnání, posunů a pomocných zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.
- **lose-the-key** · Pokaz vložení na pravé straně tak, aby se klíč zapsal do bloku změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **shift-the-longer-side** · Nech každé vložení otevřít delší stranu bloku místo kratší. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort), zvol
**Step** a spusť referenční požadavek níže, pak čti každé vložení: klíč, jeho pozici v bloku,
dotazy, stranu, která se otevřela, a kolik klíčů posunula. Potom seznam obrať a spusť znovu: každý
klíč otevře prázdnou levou stranu a nic se neposune. Nakonec spusť `[5, 1, 9, 3, 4]`: čtyřka má na
každé straně dva klíče a remíza otevře pravou stranu.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `two-way-comparisons-are-probes`: počet srovnání je součet dotazů půlicího hledání přes i pozic, které končí na pořadí každého klíče, přes všechna vložení
- `two-way-shifts-take-the-shorter-side`: každé vložení posune kratší stranu bloku (levou jen tehdy, je-li ostře kratší): posuny vlevo a vpravo jsou předpovězeny z pořadí klíčů
- `two-way-aux-writes-are-changed-cells`: pomocné zápisy jsou buňky, které se změní: první klíč, pak každý nový klíč a každý klíč, který posunul, tedy n plus všechny posuny
- `two-way-writes-are-the-copy-back`: zápisy do pole jsou kopie bloku zpět: n, nebo žádný pod dvěma klíči
- `two-way-rows-consistent`: jeden typovaný řádek na každý klíč kromě prvního, v pořadí, každý přehraný proti vstupu: klíč, jeho pozice podle pořadí, dotazy k ní, kratší strana a její posuny; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model obousměrného řazení vkládáním vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## Poznámky pro výuku

Nech žáky před každým vložením předpovědět jen z pořadí klíče v bloku, která strana se pohne a o
kolik klíčů; pak ať řádek zkontrolují. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále
vypadat správně: když každé vložení otevře delší stranu místo kratší, seznam je stále seřazený, a
přesto nezávislé orákulum odmítne počty posunů vlevo a vpravo, protože práce už neodpovídá pravidlu,
kvůli kterému metoda stojí za svou pomocnou paměť. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní seznamový model vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním
případu je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a
referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad blokem už umístěných klíčů, jantarové pásmo
nad klíči, které otevřená strana posunula, a zelenou značku na pozici, kam klíč přišel. Nic není
řečeno jen barvou, protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici, dotazy a
která strana posunula kolik klíčů slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data,
takže čtečka obrazovky může řazení sledovat vložení po vložení. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.two-way-insertion-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/two-way-insertion-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort?file=algorithms%2Ftwo-way-insertion-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.two-way-insertion-sort -` |
| HTTP | `POST /capabilities/algoglyph.two-way-insertion-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_two-way-insertion-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:3c5593866e1d56140ebcd499f78ed0c171e69f7f6d516ea3cb945a89010777d5` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/two-way-insertion-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:1d35995907ef6c0ff23114ceaa1586d249d3840bd76f904a8b0d786b79b301f6` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
