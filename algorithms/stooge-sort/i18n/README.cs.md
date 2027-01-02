---
# Derived by `node scripts/i18n.mjs --write` from algorithms/stooge-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/stooge-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: stooge-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Stooge sort

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/stooge-sort?file=algorithms%2Fstooge-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů na místě řazením stooge sort: vymění první a poslední klíč úseku, pokud nejsou v pořadí; pak u tří a více klíčů seřadí první dvě třetiny, poslední dvě třetiny a znovu první dvě třetiny, přičemž třetinu zaokrouhlí dolů.

## Proč na tom záleží

Stooge sort je ve sbírce proto, že je správný a příšerný, a obojí je poučné. Jeho správnost je
krátký důkaz indukcí, který závisí na správném zaokrouhlení třetin; jeho cena je rekurence
T(n) = 3T(2n/3) + 1, jejíž exponent log 3 / log 1,5 ≈ 2,71 leží nad každým kvadratickým řazením. Tři
volání na překrývajících se dvou třetinách vypadají jako rozděl a panuj, a přesto prohrávají s
řazeními, která nedělí vůbec, a kontrast se dvěma voláními mergesortu na polovinách je ta lekce.
Jeho srovnání nezávisejí na ničem jiném než na n, takže každý počet, který hlásí, lze ověřit jen
podle rekurence.

## Jak to funguje

Každé volání udělá právě jedno srovnání, svého prvního a posledního klíče, takže `comparisons` je počet volání, C(n) = 1 + 3·C(n − ⌊n/3⌋) pro n ≥ 3 klíčů a 1 pro dva, ať jsou klíče jakékoli: 3 280 na 24 klíčích, zhruba n^2,71. Rekurze běží na explicitním zásobníku v pořadí volání. Každý řádek `steps` je jedna výměna: volání, které ji provedlo (`call_no`, číslováno od 1), jeho úsek `lo`..`hi`, jeho hloubka (první volání má hloubku 0) a dva klíče, které dalo do pořadí. Každá výměna odstraní aspoň jednu inverzi, takže výměn nikdy není víc než inverzí vstupu a už seřazený vstup nemá žádnou. `max_depth` je nejhlubší volání.

### Krok za krokem

1. Porovnej první a poslední klíč úseku a vyměň je, pokud je první větší.
2. Pokud úsek obsahuje méně než tři klíče, skonči.
3. Nech t je třetina délky úseku, zaokrouhlená dolů.
4. Seřaď první dvě třetiny, tedy úsek bez jeho posledních t klíčů, stejným pravidlem.
5. Seřaď poslední dvě třetiny, úsek bez jeho prvních t klíčů; největších t klíčů teď leží na konci.
6. Seřaď znovu první dvě třetiny; celý úsek je teď vzestupný.

## Předpoklady

- keys je seznam nejvýše 32 celých čísel, tedy deklarovaná mez balíčku: 9 841 volání na 32 klíčích.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[9, 3, 7, 1, … 10 položek]` | nejvýše 32 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `max_depth` | celé číslo |
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (call_no, depth, hi, high, lo, low) |
| `swaps` | celé číslo |
| `writes` | celé číslo |

## Složitost

**n^2,71 v každém případě; pomocná paměť log n**

Mez počítá srovnání, jedno na volání, a výměny. Úsek o n ≥ 3 klíčích udělá jedno srovnání a tři
volání na n − ⌊n/3⌋ klíčích, takže srovnání je přesně C(n) = 1 + 3·C(n − ⌊n/3⌋) s C(2) = 1: 364 na
deseti klíčích, 3 280 na 24 a 9 841 na mezi balíčku 32 klíčů, na každém vstupu. Mistrovská věta dává
Θ(n^(log 3 / log 1,5)), zhruba n^2,71, a pro sudé n stojí 1,5n klíčů přesně 3·C(n) + 1. Každá
výměna dá ostře větší klíč za menší, takže výměn nikdy není víc než inverzí vstupu a Already sorted
jich neudělá vůbec žádnou.

```math
C(n) = 1 + 3\,C \left( n - \left\lfloor \frac{n}{3} \right\rfloor \right), \qquad C(2) = 1
```

Porovnání C pro n klíčů jsou jedno vlastní a porovnání tří volání na tom, co zbude bez třetiny.

## Cíle učení

- Přečti comparisons, počítané živě na konci běhu na 24 klíčích: 3 280 z 3 280, C(n) = 1 + 3·C(n − ⌊n/3⌋), ať je tvar vstupu jakýkoli.
- Zvol Already sorted: všechna srovnání a žádná výměna.
- Porovnej exponent růstu proložený počty jádra s exponentem mistrovské věty log 3 / log 1,5 = 2,7095 vedle něj; pro sudé n stojí 1,5n klíčů přesně 3·C(n) + 1.

## Časté omyly

- Rekurze na překrývajících se třetinách je stejně dobrá jako poloviny mergesortu; tři volání na dvou třetinách dávají n^2,7095, hůř než každé kvadratické řazení.

## Cvičení

- **sorted-costs-the-same** · Než to spustíš, odhadni počet srovnání, výměn a hloubku nejhlubšího volání na deseti klíčích, které už jsou v pořadí; pak to spusť a porovnej s referenčním požadavkem, jehož klíče jsou zamíchané.
- **round-the-thirds-up** · Zaokrouhli třetinu nahoru místo dolů, takže každé volání pracuje s méně než dvěma třetinami svého úseku; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **swap-equal-keys** · Nech volání vyměnit své krajní klíče i tehdy, když jsou stejné. Výstup je stále seřazený; spusť to na stejných klíčích a přečti, které vlastnosti orákulum odmítne.
- **check-lies** · Tytéž třetiny zaokrouhlené nahoru, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/stooge-sort), zvol **Krok** a spusť
referenční požadavek níže, pak čti každou výměnu: volání, které ji provedlo, jeho úsek a hloubku a dva
klíče, které dalo do pořadí. Potom klíče nejdřív seřaď a spusť znovu: srovnání zůstane 364 a žádná
výměna nezbude. Nakonec spusť 24 klíčů v libovolném pořadí a ověř, že srovnání je 3 280.

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `stooge-comparisons-recurrence`: jedno srovnání na volání: C(n) = 1 + 3·C(n − ⌊n/3⌋) srovnání pro n ≥ 3 klíčů, 1 pro dva, ať jsou klíče jakékoli
- `stooge-depth-recurrence`: nejhlubší volání je v hloubce D(n) = 1 + D(n − ⌊n/3⌋), pod třemi klíči 0
- `stooge-swaps-remove-inversions`: každá výměna dá ostře větší klíč za menší, takže výměn nikdy není víc než inverzí, spočtených půlením seznamu
- `stooge-swap-rows-replay`: jeden typovaný řádek na každou výměnu, shodný s výměnami referenčního stooge sortu napsaného jako obyčejná rekurze, a swaps a writes jsou jejich počet a jeho dvojnásobek

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model stooge sortu vrací permutaci vstupu, že jeho počet srovnání je rekurence C(n) = 1 + 3·C(n − ⌊n/3⌋), a každý referenční případ vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, a že je výstup modelu vzestupný na každém vstupu, dokázáno není, jen na referenčních případech.

## Poznámky pro výuku

Nech žáky spočítat C(n) ručně pro n = 2, 3, 4 a 10, než cokoli spustí, a všimnout si, že vstup do
toho vůbec nevstupuje. Pokažená cvičení jsou vybraná tak, aby jedno selhalo hlasitě a jedno tiše:
zaokrouhlení třetiny nahoru vynechá klíče z každého druhého volání a stačí čtyři klíče, aby prostřední
dvojice zůstala neseřazená, kdežto výměna stejných krajních klíčů nechá seznam seřazený a prozradí ji
jen počet výměn a jejich řádky. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový
model vrací permutaci vstupu, že srovnání se řídí rekurencí a že na referenčních případech model
řadí správně; ne že model seřadí každý vstup a ne že toto Rhai počítá tento model; Rhai je ověřeno
shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na výměnu: šedý pruh nad úsekem volání, které ji provedlo, a zelenou
značku na každém z jeho dvou konců, kam vyměněné klíče dopadnou. Nic není řečeno jen barvou, protože
popisek pod obrázkem uvádí číslo výměny, volání, jeho hloubku, jeho úsek a dva klíče, které dalo do
pořadí, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může
řazení sledovat výměnu po výměně. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[9,3,7,1,8,2,6,4,5,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.stooge-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/stooge-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/stooge-sort?file=algorithms%2Fstooge-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[9,3,7,1,8,2,6,4,5,0]}' \| just capabilities invoke algoglyph.stooge-sort -` |
| HTTP | `POST /capabilities/algoglyph.stooge-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_stooge-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:d37f9f57e7b3c0ab13966d0f70b68caf751b0f21e29c69a1ce3e38a899064202` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/stooge-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:8e27f493aa657891dbe10b1e2218fa0467dd0b725c437c83da6111c5fae41d7e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
