---
# Derived by `node scripts/i18n.mjs --write` from algorithms/counting-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/counting-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: counting-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení počítáním podle klíče

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/counting-sort?file=algorithms%2Fcounting-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí celočíselné klíče z rozsahu 0 až R − 1, aniž by je porovnávalo: spočítá každý klíč, z počtů udělá počáteční pozice a rozdělí klíče do pomocného pole, každý rovnou na další volné místo svého vlastního klíče; pak pomocné pole zkopíruje zpět.

## Proč na tom záleží

Řazení počítáním podle klíče řadí, aniž by porovnalo dva klíče: když jsou klíče malá celá čísla,
hodnota klíče může posloužit jako adresa. Je to řazení, které prolomí dolní mez n lg n řazení
porovnáváním, a ukazuje přesně proč: ta mez počítá porovnání a toto řazení žádné nedělá. Je také
stabilní, stejné klíče si drží pořadí ze vstupu, a právě díky tomu ho LSD radix sort může spustit
jednou pro každou číslici a řadit dlouhé klíče po číslicích. Cenou je tabulka počtů velká jako rozsah
klíčů a druhé pole velké jako vstup.

## Jak to funguje

`counts` drží, kolikrát se který klíč vyskytuje, a `starts`, kde jeho běh ve výsledku začíná. Každý řádek `placed` je jeden klíč vstupu, v pořadí vstupu, a pozice `to`, na kterou byl zapsán: stejné klíče si zachovají pořadí, takže řazení je stabilní, a to je krok, který LSD radix sort opakuje jednou pro každou číslici. Žádné porovnání tu není; každý vstup o n klíčích stojí n zápisů do pomocného pole a n zápisů do pole, ať jsou seřazené jakkoli, a rozsah klíčů se projeví jen v tabulce počtů.

### Krok za krokem

1. Spočítej, kolikrát se ve vstupu vyskytuje každá hodnota klíče 0 až R − 1.
2. Udělej z počtů počáteční pozice: běh klíče v začíná za všemi menšími klíči, na součtu počtů pod v.
3. Ber klíče v pořadí vstupu a každý zapiš na další volné místo jeho vlastního běhu v pomocném poli; další volné místo toho běhu se tím posune o jedno.
4. Zkopíruj pomocné pole zpět do vstupního pole.

```math
s_v = \sum_{u < v} c_u
```

Úsek klíče v začíná na místě s, součtu počtů c všech menších klíčů.

## Předpoklady

- range je celé číslo od 1 do 1024 a keys seznam nejvýše 4096 celých čísel, každé od 0 do range − 1, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[3, 0, 4, 1, … 14 položek]` | nejvýše 4096 položek | celočíselné klíče, každý v 0 až R − 1 |
| `range` | celé číslo | `6` | od 1, do 1024 | každý klíč leží v 0 až R − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `array_writes` | celé číslo |
| `aux_writes` | celé číslo |
| `comparisons` | celé číslo |
| `counts` | seznam celých čísel |
| `n` | celé číslo |
| `placed` | seznam záznamů (from, key, to) |
| `sorted` | seznam celých čísel |
| `starts` | seznam celých čísel |

## Složitost

**n + R operací pro klíče v 0..R−1**

Mez počítá zápisy do pole a do pomocného pole. Každý klíč se zapíše jednou do pomocného pole a jednou
zpět, takže každý vstup o n klíčích stojí přesně n zápisů do pomocného pole a n zápisů do pole, ať
jsou seřazené jakkoli, a žádné porovnání. Rozsah klíčů R se projeví jen v tabulce počtů a jejích
prefixových součtech, celkem n + R operací; plocha tu tabulku nekreslí ani nepočítá. Když je R mnohem
větší než n, tabulka převáží, a proto radix sort dělí dlouhý klíč na číslice z malého rozsahu.

## Cíle učení

- Čti počítadla na libovolném vstupu o n klíčích: žádné porovnání, n Auxiliary writes za rozdělení a n Array writes za kopii zpět, 512 od každého na 512 klíčích.
- Vysvětli, jak počty, převedené na počáteční pozice, pošlou každý klíč rovnou na jeho vlastní místo v pomocném poli.
- Vysvětli, proč se kreslená cena nemění s pořadím klíčů a kde se projeví rozsah klíčů R: v tabulce počtů, kterou plocha nekreslí ani nepočítá.

## Časté omyly

- Řazení počítáním porovnává klíče, aby našlo jejich místa; počítadlo porovnání zůstává na každém vstupu na nule, protože hodnota klíče je jeho adresa.

## Cvičení

- **predict-the-counts** · Než to spustíš, zapiš si tabulku počtů a počáteční pozice čtrnácti klíčů níže; pak to spusť a porovnej každý řádek umístění se svými počátečními pozicemi.
- **lose-the-key** · Pokaz rozdělování tak, aby se každý klíč zapsal na své místo změněný o jedničku, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **distribute-from-the-back** · Rozděluj klíče od posledního k prvnímu, každý stále na další volné místo jeho klíče. Výsledek je stále seřazený; spusť to, přečti, kterou vlastnost orákulum odmítne, a proč by to samotná celá čísla nikdy neukázala.
- **count-the-table** · Vykazuj i aktualizace tabulky počtů jako zápisy do pomocného pole, jako by každá hodnota klíče stála jeden zápis. Spusť to a přečti, k jakému uzavřenému vzorci orákulum počítadla drží.
- **check-lies** · Totéž pokažené rozdělování, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/counting-sort), zvol **Krok** a spusť
referenční požadavek níže, pak čti každé umístění: pozici ve vstupu, klíč a pozici v pomocném poli,
kam se zapíše. Porovnej pozice čtyř klíčů rovných 3: rostou v pořadí vstupu. Potom klíče nejdřív
seřaď a spusť znovu: počítadla se nezmění.

```json input
{"range":6,"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `counting-sort-counts-tally`: tabulka počtů má jednu položku na každou hodnotu klíče a každá udává, kolikrát se ten klíč vyskytuje ve vstupu
- `counting-sort-starts-prefix-sums`: počáteční pozice každého klíče je počet menších klíčů ve vstupu
- `counting-sort-placements-stable`: jeden typovaný řádek na každý klíč vstupu, v pořadí vstupu, každý posílá svůj klíč na pozici, kterou mu dává stabilní řazení, a výsledek tam ten klíč drží
- `counting-sort-work-closed-form`: žádné porovnání, n zápisů do pomocného pole a n zápisů do pole pro n klíčů, ať jsou seřazené jakkoli

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model řazení počítáním, jeden běh na každou hodnotu klíče dlouhý jako její počet, je vzestupný, zachovává počet každé hodnoty klíče a je permutací každého vstupu, jehož klíče leží pod rozsahem, a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počáteční pozice, umístění (stabilitu) či počty zápisů.

## Poznámky pro výuku

Nech žáky zapsat tabulku počtů a počáteční pozice referenčního požadavku ručně, než ho spustí, a pak
porovnat každý řádek umístění se svými počátečními pozicemi. Pokažená cvičení jsou vybraná tak, aby
výstup mohl stále vypadat správně: rozdělování od posledního klíče k prvnímu dá stále seřazený seznam
celých čísel a jen řádky umístění ukážou, že si stejné klíče prohodily pořadí, a tak se ztracená
stabilita projeví, i když se řadí jen celá čísla. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní seznamový model, jeden běh na hodnotu klíče, je vzestupný a zachovává počet každého klíče, ne
že toto Rhai počítá tento model, ani nic o jeho umístěních; Rhai je ověřeno shodou s orákulem a
referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na každý klíč vstupu: šedou značku na jeho pozici ve vstupu, zelenou značku
na pozici v pomocném poli, kam se zapíše, a čáru mezi nimi. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí číslo umístění, klíč, jeho pozici ve vstupu a jeho cílovou pozici slovy a
čísly. `placed` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může rozdělování
sledovat klíč po klíči. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.counting-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/counting-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/counting-sort?file=algorithms%2Fcounting-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[3,0,4,1,5,2,0,5,3,2,4,1,3,3],"range":6}' \| just capabilities invoke algoglyph.counting-sort -` |
| HTTP | `POST /capabilities/algoglyph.counting-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_counting-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:30dcd978fafcb3f3a0ee49da685edf5802ec1f913373eac9da7557ce215ef744` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/counting-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:27e881a2b88ecdda74460f95c83b84fba04625075dc1679e88b3ad90315b397d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
