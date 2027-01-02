---
# Derived by `node scripts/i18n.mjs --write` from algorithms/lms-adaptive-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/lms-adaptive-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: lms-adaptive-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Adaptivní filtr LMS

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter?file=algorithms%2Flms-adaptive-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Filtr, který si váhy najde sám: po každém vzorku je posune kousek k menší chybě.

## Proč na tom záleží

Cesta od reproduktoru k mikrofonu, od antény k anténě, ze sítě do kabelu se pořád mění a nikdo ji nezapisuje.
Co jde dovnitř a co vychází, se obojí změřit dá. Filtr, který se učí jen z těch dvou, změně stačí.

## Jak to funguje

Filtr drží posledních `taps` vzorků, nejnovější první, a odpovídá jejich váženým součtem `guess`. Žádaná hodnota pak ukáže, o kolik to bylo špatně. Každá váha se posune o `rate` krát chyba krát vzorek, u kterého stála: vzorku, který byl velký a odpověď svedl, se příště věří méně. Všechny váhy začínají na 0. Je-li žádaný signál ozvěna nebo brum vzniklý ze vstupu, stanou se váhy cestou, kterou prošel, a chyba tím, co po jeho odečtení zbude. S `normalised` se krok dělí výkonem držených vzorků, takže hlasitý vstup váhami nehází; `rate` pak může být od 0 do 2 pro jakýkoli signál. `steps` drží odhad, chybu a výkon pro každý vzorek, `weights` váhy na konci.

### Krok za krokem

1. Dej nový vzorek dopředu a nejstarší zahoď.
2. Odhadni: každá váha krát vzorek, u kterého stojí, všechno sečtené.
3. Chyba je žádaná hodnota minus odhad.
4. Posuň každou váhu o krok krát chyba krát její vzorek; normalizovaně ještě děleno výkonem vzorků.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n, \qquad w_i \leftarrow w_i + \mu\,e_n x_{n-i}
```

Odhad y je součet všech vah krát jejich vzorky; chyba e je žádaná hodnota d minus odhad. Každá váha se
pak posune o krok μ krát chyba krát její vzorek. Normalizovaně se μ dělí součtem čtverců držených
vzorků.

## Předpoklady

- samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000.
- taps je celé číslo od 1 do 32, rate od 0 do 2, normalised true nebo false.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `normalised` | ano, nebo ne | `false` |  | zda se krok dělí výkonem držených vzorků |
| `rate` | číslo | `0.25` | od 0, do 2 | velikost kroku, 0 až 2; při příliš velkém váhy utečou |
| `samples` | seznam čísel | `[1, 0, -1, 2, 1, -1]` | nejvýše 2048 položek | vstup, 1 až 2048 hodnot v rozsahu ±1000 |
| `taps` | celé číslo | `2` | od 1, do 32 | kolik posledních vzorků se váží, 1 až 32 |
| `wanted` | seznam čísel | `[2, 1, -2, 3, 4, -1]` | nejvýše 2048 položek | hodnota žádaná u každého vzorku, stejný počet, v rozsahu ±1000 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (error, guess, n, power) |
| `weights` | seznam čísel |

## Složitost

**O(n · t) pro n vzorků a t vah**

Na každou váhu jeden součin na odhad a jeden na učení, takže učení práci filtru zdvojnásobí a víc ne. Žádná
statistika signálu se nedrží a žádné rovnice se neřeší.

## Cíle učení

- Vysvětlit, proč chyba krát vzorek říká, kam posunout váhu toho vzorku.
- Zvolit krok mezi pomalým učením a neklidným koncem.
- Poznat z kroku a výkonu vstupu, kdy váhy utečou.

## Časté omyly

- Chyba nezmizí; co filtr vysvětlit neumí, zůstane a kroky k tomu přidají.
- Víc vah není lépe; každá, která nemá co dělat, se přesto třese.
- Filtr cestu znát nemusí; potřebuje hodnotu, se kterou svůj odhad porovná.

## Cvičení

- **wrong-way** · Posouvej váhy opačně, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Chyba s každým vzorkem roste.
- **check-lies** · Nech všechny váhy učit se jen z nejnovějšího vzorku a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter) a spusť požadavek
níže. Každá žádaná hodnota je dvojnásobek vzorku plus vzorek před ním. První odhad je 0 a chyba 2; u posledního
vzorku je chyba 0,09. Nastav `rate` na 1 a filtr má od třetího vzorku pravdu. Nastav ho na 2 a poslední chyba
je 27: krok krát výkon přesáhl dvě.

```json input
{"samples":[1,0,-1,2,1,-1],"wanted":[2,1,-2,3,4,-1],"taps":2,"rate":0.25,"normalised":false}
```

## Co kontroluje nezávislé orákulum

- `errors-from-the-errors-before`: každý odhad je to, co dají chyby před ním, a chyba je to, co chybí do žádané hodnoty
- `weights-from-the-errors`: poslední váhy jsou součet všech posunů

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky a pro prosté pravidlo, že hned znovu dotázaný filtr se mýlí o starou chybu krát jedna minus krok krát výkon, že když je žádaný signál sám takovým váženým součtem, klesne čtverec vzdálenosti k jeho vahám o krok krát dva minus krok krát výkon, krát čtverec chyby, že přes celý signál sama smyčka zmenší vzdálenost přesně o součet těchto hodnot, že proto nikdy neskončí dál, dokud je krok krát výkon nejvýš dva, a že každý referenční případ má uvedené chyby a poslední váhy. Nic nedokazuje, jak rychle váhy dorazí, co s nimi dělá šum, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Začněte s jednou vahou a stálým vstupem, na papíře. Chyba se pokaždé zmenší týmž dílem. Ať třída najde krok,
při kterém zmizí hned, krok, při kterém jen mění znaménko, a co je za ním.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s odhadem, chybou a výkonem, a váhy jako seznam, takže
nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"normalised":false,"rate":0.25,"samples":[1,0,-1,2,1,-1],"taps":2,"wanted":[2,1,-2,3,4,-1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lms-adaptive-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/lms-adaptive-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/lms-adaptive-filter?file=algorithms%2Flms-adaptive-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"normalised":false,"rate":0.25,"samples":[1,0,-1,2,1,-1],"taps":2,"wanted":[2,1,-2,3,4,-1]}' \| just capabilities invoke algoglyph.lms-adaptive-filter -` |
| HTTP | `POST /capabilities/algoglyph.lms-adaptive-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_lms-adaptive-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:e52f172fd421003bad581c4119120433a58c7f3925d2c25fff6ebad22c7472d3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/lms-adaptive-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:114e0eeb8842b7cb50662ebed3f2f840566c4bf02577e9ff569606bac7687862` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
