---
# Derived by `node scripts/i18n.mjs --write` from algorithms/nlms-adaptive-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/nlms-adaptive-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: nlms-adaptive-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Normalizovaný LMS

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter?file=algorithms%2Fnlms-adaptive-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Filtr LMS, jehož krok se dělí výkonem držených vzorků, takže se z šepotu učí stejně rychle jako z křiku.

## Proč na tom záleží

Řeč mění výkon mezi šepotem a křikem tisíckrát a rádiový signál při pohybu přijímače mnohem víc. Pravidlo, jehož
rychlost na tom výkonu závisí, by se muselo pořád znovu ladit. Dělení výkonem, který si filtr sečte ze vzorků,
jež stejně drží, to ladění udělá.

## Jak to funguje

Filtr drží posledních `taps` vzorků, nejnovější první, a odhaduje jejich vážený součet `guess`. Chyba `error` je žádaná hodnota minus odhad a každá váha se posune podél vzorku, u kterého stála. Prosté pravidlo LMS posouvá o pevný krok krát chyba krát vzorek: dvakrát hlasitější signál pak posune váhy čtyřikrát dál, a co vyhovuje tichému, nechá je na hlasitém utéct. Tady se posun dělí `power`, součtem čtverců držených vzorků. Zbude podíl chyby, `rate`, a ten je pro každou hlasitost stejný: s hodnotou 1 by filtr měl u tohoto vzorku pravdu, s polovinou by se mýlil o polovinu méně. `after` je právě tato chyba, dotázaná znovu po posunu. `small` se přičítá k výkonu, aby pauza s trochou šumu váhami neházela; má ležet hluboko pod výkonem signálu. Váhy začínají na 0 a `weights` je drží na konci.

### Krok za krokem

1. Dej nový vzorek dopředu a nejstarší zahoď.
2. Odhadni: každá váha krát vzorek, u kterého stojí, všechno sečtené. Chyba je žádaná hodnota minus odhad.
3. Sečti čtverce držených vzorků a přičti malé číslo.
4. Posuň každou váhu o krok krát chyba krát její vzorek, děleno tím součtem.

```math
y_n = \sum_i w_i x_{n-i}, \qquad e_n = d_n - y_n
```

Odhad y je součet všech vah krát jejich vzorky; chyba e je žádaná hodnota d minus odhad.

```math
w_i \leftarrow w_i + \frac{\mu\,e_n x_{n-i}}{\varepsilon + \sum_j x_{n-j}^2}
```

Každá váha se posune o krok μ krát chyba krát její vzorek, děleno malým číslem ε plus čtverci držených
vzorků.

## Předpoklady

- samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000.
- taps je celé číslo od 1 do 32, rate od 0 do 2, small od 0 do 1000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `rate` | číslo | `0.5` | od 0, do 2 | podíl chyby, který jeden posun odebere, 0 až 2; při 1 celá |
| `samples` | seznam čísel | `[10, 0, -10, 20, 10, -10]` | nejvýše 2048 položek | vstup, 1 až 2048 hodnot v rozsahu ±1000 |
| `small` | číslo | `0` | od 0, do 1000 | přičte se k výkonu před dělením, 0 až 1000 |
| `taps` | celé číslo | `2` | od 1, do 32 | kolik posledních vzorků se váží, 1 až 32 |
| `wanted` | seznam čísel | `[20, 10, -20, 30, 40, -10]` | nejvýše 2048 položek | hodnota žádaná u každého vzorku, stejný počet, v rozsahu ±1000 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (after, error, guess, n, power) |
| `weights` | seznam čísel |

## Složitost

**O(n · t) pro n vzorků a t vah**

Na každou váhu jeden součin na odhad, jeden na učení a jeden na výkon, a jediné dělení. Výkon se dá i držet od
vzorku ke vzorku, přičíst nejnovější čtverec a odečíst nejstarší; pak stačí součiny dva.

## Cíle učení

- Ukázat, proč dělení drženým výkonem odstraní z pravidla hlasitost.
- Číst krok jako podíl chyby, který jeden posun odebere.
- Říct, k čemu je malé číslo vedle výkonu a co stojí.

## Časté omyly

- Normalizace nemění hlasitost signálu; dělí se jen velikost kroku.
- Krok nad 1 neučí rychleji; jde za odpověď a při 2 skončí stejně daleko na druhé straně.
- Nezávislost na úrovni není nezávislost na signálu; ten, který je silný jen na některých kmitočtech, se na ostatních pořád učí pomalu.

## Cvičení

- **forget-the-power** · Vynech dělení, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Signál je na prosté pravidlo desetkrát příliš hlasitý a chyba s každým vzorkem roste.
- **check-lies** · Děl jen nejnovějším vzorkem, ne všemi drženými, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter) a spusť požadavek
níže. Podívej se na `error` a `after`: druhá je vždy polovina první, protože krok je polovina. Teď vyděl každý
vzorek i každou žádanou hodnotu deseti. Chyby jsou desetinové a váhy na konci stejné, 1,75 a 0,75. Nastav
`small` na 100 a zkus obojí znovu: teď se liší.

```json input
{"samples":[10,0,-10,20,10,-10],"wanted":[20,10,-20,30,40,-10],"taps":2,"rate":0.5,"small":0}
```

## Co kontroluje nezávislé orákulum

- `one-equation-a-sample`: každá chyba dá s posuny vzorků před ní žádanou hodnotu
- `a-share-of-the-error-gone`: každému vzorku zbude při dotazu po jeho posunu jedna minus podíl z jeho chyby
- `weights-of-all-moves`: poslední váhy jsou součet všech posunů

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že nahrávka zesílená jakýmkoli násobkem kromě nuly, s malým číslem zvětšeným o jeho čtverec, skončí u stejných vah a každá chyba je větší právě o tento násobek, že hned znovu dotázaný filtr se mýlí o starou chybu krát jedna minus podíl, že podíl je roven kroku, když se žádné malé číslo nepřičítá, a nikdy neleží mimo rozsah od nuly do kroku, že když je žádaný signál sám takovým váženým součtem, žádný vzorek váhy od jeho vah nevzdálí při žádném kroku do dvou, ať je vzorek jakkoli hlasitý, a že každý referenční případ má uvedené chyby a poslední váhy. Nic nedokazuje, jak rychle váhy dorazí, co s nimi dělá šum, cokoli o zaokrouhlování nebo o výkonu, pod kterým skript váhy neposouvá, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Vezměte dvě váhy a nakreslete je jako bod na čtverečkovaný papír. Každý vzorek nakreslí přímku: všechny váhy,
které by u něj měly pravdu. S krokem 1 jde bod k té přímce nejkratší cestou. Ať třída přijde na to, proč na
hlasitosti vzorku nezáleží: v obrázku není.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s odhadem, chybou, chybou při novém dotazu a výkonem, a
váhy jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"rate":0.5,"samples":[10,0,-10,20,10,-10],"small":0,"taps":2,"wanted":[20,10,-20,30,40,-10]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.nlms-adaptive-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/nlms-adaptive-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/nlms-adaptive-filter?file=algorithms%2Fnlms-adaptive-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"rate":0.5,"samples":[10,0,-10,20,10,-10],"small":0,"taps":2,"wanted":[20,10,-20,30,40,-10]}' \| just capabilities invoke algoglyph.nlms-adaptive-filter -` |
| HTTP | `POST /capabilities/algoglyph.nlms-adaptive-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_nlms-adaptive-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:8eb675d4e7dbbcaf17225ec88d5cfeaa3e6fd9f1bc026edcb11fd734965aa460` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/nlms-adaptive-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4aabf7c83b6a6a08a317abc3dc3a9833cb0bbcfcb06bf19f06f5fbb84e023e56` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
