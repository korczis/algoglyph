---
# Derived by `node scripts/i18n.mjs --write` from algorithms/overlap-add-convolution (i18n/*.md, algorithm.rhai, contract.json), algorithms/overlap-add-convolution/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: overlap-add-convolution
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Rychlá konvoluce po blocích (overlap-add)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution?file=algorithms%2Foverlap-add-convolution%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dlouhý zvuk dlouhým filtrem, blok po bloku, se zlomkem součinů.

## Proč na tom záleží

Všechno, co zní ozvěnou, rozmazává nebo filtruje, je konvoluce: sál, čočka, ekvalizér. Na ty dlouhé podle
definice výkon nestačí. Rozřezané na bloky a poslané přes frekvence běží, zatímco člověk poslouchá.

## Jak to funguje

Konvoluce znamená začít filtr znovu u každého vzorku a vše sečíst: s `t` koeficienty je to `t` součinů na vzorek. Ve frekvencích je to jeden součin na frekvenci. Signál se proto rozřeže na bloky po `size - taps + 1` vzorcích. Každý se doplní nulami na `size`, transformuje se pomocí FFT, vynásobí transformací filtru a transformuje zpět. Výsledek je delší než blok, a to o počet koeficientů bez jednoho, a tento ocas leží přes začátek dalšího bloku: tam se obojí sečte. `values` je celá konvoluce, o počet koeficientů bez jednoho delší než signál. `steps` drží pro každý blok, kde začíná, kolik vzorků bere, co na jeho prvním místě nechal ocas a co tam přidá blok.

### Krok za krokem

1. Doplň filtr nulami na délku transformace a jednou ho transformuj.
2. Vezmi další blok vzorků, tolik, aby zbylo místo na ocas, a transformuj ho také.
3. Vynásob obojí frekvenci po frekvenci a transformuj zpět.
4. Přičti výsledek k tomu, co tam už je: začátek bloku padne na ocas předchozího.

```math
Y_k = X_k H_k
```

Na každé frekvenci k je transformace výsledku bloku součinem transformace bloku a transformace filtru.

## Předpoklady

- samples je 1 až 2048 čísel v rozsahu ±1e6.
- taps je 1 až 512 čísel v rozsahu ±1e6 a size mocnina dvou od 2 do 1024, aspoň dvakrát tak velká.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `samples` | seznam čísel | `[1, 2, 3, 4, … 7 položek]` | nejvýše 2048 položek | signál, 1 až 2048 hodnot v rozsahu ±1e6 |
| `size` | celé číslo | `8` | od 2, do 1024 | délka transformace, mocnina dvou od 2 do 1024, aspoň dvojnásobek počtu koeficientů |
| `taps` | seznam čísel | `[1, 0, 2]` | nejvýše 512 položek | filtr, 1 až 512 hodnot v rozsahu ±1e6, nejvýš polovina `size` |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (added, block, from, tail, taken) |
| `values` | seznam čísel |

## Složitost

**O(n log t) pro n vzorků a t koeficientů**

Transformace délky N stojí asi N krát svůj logaritmus a o tu cenu se dělí blok délky N bez koeficientů. Je-li N
několikrát větší než počet koeficientů, platí vzorek za logaritmus jejich počtu, a už ne za počet samotný.

## Cíle učení

- Vysvětlit, proč se konvoluce smí rozřezat na bloky kdekoli.
- Říct, jak dlouhá musí být transformace pro blok a jeho ocas.
- Poznat, kdy je cesta přes frekvence levnější než definice.

## Časté omyly

- Bloky nenechávají šev; sečtené ocasy dají stejné hodnoty jako celek, až na zaokrouhlení.
- Delší transformace není vždy levnější; za několikanásobkem počtu koeficientů cena zase roste.
- Transformace dlouhá jako blok je krátká; ocas by se vrátil dokola a padl na začátek téhož bloku.

## Cvičení

- **tail-thrown-away** · Nech každý blok přepsat to, co po sobě nechal předchozí, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. To je lupnutí slyšitelné v každém švu.
- **check-lies** · Tvrď o každém bloku, že žádný ocas nenašel, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution) a spusť požadavek
níže. Transformace délky 8 bere bloky po 6. Sedmý vzorek začíná druhý blok, na místě 6. První blok tam nechal 10,
dvojnásobek pátého vzorku; druhý přidá 7 a hodnota je 17.

```json input
{"samples":[1,2,3,4,5,6,7],"taps":[1,0,2],"size":8}
```

## Co kontroluje nezávislé orákulum

- `values-of-the-whole-convolution`: každá hodnota je součet koeficientů krát vzorky před ní a na konci žádná nechybí
- `blocks-with-their-tails`: bloky jdou za sebou tak dlouhé, jak transformace dovolí, a každý najde ocas toho předchozího

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad celými čísly, že každá hodnota konvoluce je součet vzorků krát filtr ve vzdálenosti obou míst, že konvoluce složených kusů je součet jejich konvolucí posunutých na své místo, že proto pro každý filtr a každé rozřezání signálu dají sečtené bloky konvoluci celku, že řezání nic nevynechá a žádný blok nepřeroste transformaci a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že FFT počítá konvoluci bloku, kolik součinů se ušetří, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Dejte každé skupině ve třídě jeden blok, ať ho spočítá na papíře. Pak ať skupiny položí své proužky pod sebe,
posunuté na svá místa, a sečtou sloupce. Kdo počítal celek naráz, porovná.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na blok se začátkem, délkou, nalezeným ocasem a tím, co blok
přidá, takže nic nezávisí na barvě. Posuvník kroků prochází bloky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"samples":[1,2,3,4,5,6,7],"size":8,"taps":[1,0,2]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.overlap-add-convolution) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/overlap-add-convolution) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/overlap-add-convolution?file=algorithms%2Foverlap-add-convolution%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"samples":[1,2,3,4,5,6,7],"size":8,"taps":[1,0,2]}' \| just capabilities invoke algoglyph.overlap-add-convolution -` |
| HTTP | `POST /capabilities/algoglyph.overlap-add-convolution/invoke` (`just capabilities http`) |
| MCP | `algoglyph_overlap-add-convolution` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:ed574a24100fe50502c71fff51031514f3f448d2986ba0e5678e25cf710a97f4` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/overlap-add-convolution/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:68e060525daf8a56c27a6972ad4558ec49c2c572455667a86f5ef52c29484ad3` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
