---
# Derived by `node scripts/i18n.mjs --write` from algorithms/chebyshev-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/chebyshev-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: chebyshev-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Čebyševův filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter?file=algorithms%2Fchebyshev-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dolní nebo horní propust, která nechá své zesílení vlnit v mezích zadaného zvlnění (`ripple`), a za to padá strměji.

## Proč na tom záleží

Dvě stanice leží vedle sebe a chceme jen jednu. Rovné zesílení je málo platné, když projde i soused; decibel
nahoru či dolů v pásmu nikdo neuslyší. Tenhle filtr si ten decibel vezme a koupí za něj nejstrmější pád,
jaký jeho póly umějí.

## Jak to funguje

Zesílení na frekvenci w, je-li okraj pásma 1, je 1/√(1 + e²·T(w)²), kde T je Čebyševův mnohočlen stupně `order` a e² = 10^(`ripple`/10) − 1. V pásmu se T houpe mezi −1 a 1 a zesílení mezi 1 a svým nejnižším bodem, o `ripple` decibelů níž; za pásmem žádný mnohočlen toho stupně neroste rychleji. Póly leží na elipse, v úhlech z kružnice Butterworthova filtru; `width` = sinh(asinh(1/e)/`order`) je polovina její šířky. Každá zrcadlená dvojice tvoří sekci druhého řádu a z lichého řádu zbude jedna prvního řádu; bilineární transformace z nich udělá rovnice mezi vzorky, s okrajem vzatým jako tan(π·`cutoff`/`sample_rate`). `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

### Krok za krokem

1. Převeď `ripple` na váhu e mnohočlenu a tu na poloviční šířku elipsy `width`.
2. Převeď okraj pásma na tangens `k` jeho úhlu.
3. Pro lichý `order` udělej sekci s pólem na ose; pro každou zrcadlenou dvojici sekci se dvěma.
4. Pro sudý řád ztlum první sekci o zvlnění.
5. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

```math
k = \tan \frac{\pi f_c}{f_s}
```

Tady k je tangens úhlu okraje pásma, tedy podílu `cutoff` a `sample_rate` z půl otáčky.

## Předpoklady

- samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.
- sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.
- ripple je číslo od 0,01 do 6.
- order je celé číslo od 1 do 8.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cutoff` | číslo | `12000` | od 0.001, do 4990000 | okraj pásma, kde zesílení opouští zvlnění, od 0,001 do 0,499 vzorkovací frekvence |
| `highpass` | ano, nebo ne | `false` |  | true nechá to, co leží nad okrajem, false to, co pod ním |
| `order` | celé číslo | `3` | od 1, do 8 | počet pólů, 1 až 8 |
| `ripple` | číslo | `0.9691001300805642` | od 0.01, do 6 | o kolik smí zesílení v pásmu poklesnout, 0,01 až 6 |
| `sample_rate` | číslo | `48000` | od 1, do 10000000 | vzorků za sekundu, 1 až 1e7 |
| `samples` | seznam čísel | `[1, 1, 1, 1, … 8 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `sections` | seznam záznamů (a1, a2, b0, b1, b2) |
| `steps` | seznam záznamů (first, n, value) |
| `width` | číslo |

## Složitost

**O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech**

Stojí totéž co každý řetěz sekcí, pět násobení na sekci a vzorek. Zisk je v řádu: čtyři póly s decibelem
zvlnění udělají skoro to, co bez něj sedm.

## Cíle učení

- Vysvětlit, proč mnohočlen, který se v pásmu vlní rovnoměrně, za ním roste nejrychleji.
- Dát do souvislosti povolené zvlnění a šířku elipsy, na které leží póly.
- Vybrat pro daný úkol mezi rovným pásmem a strmou hranou.

## Časté omyly

- Okraj není místo, kde je výkon poloviční; je to místo, kde zesílení opouští zvlnění.
- Zvlnění není vada výpočtu; je to domluvená cena a každá vlna ji využije celou.
- Sudý řád nezačíná zesílením jedna; začíná na dně vlny.

## Cvičení

- **on-the-circle** · Dej dvojici pólů do vzdálenosti, jakou by měla na kružnici široké jako elipsa, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **check-lies** · První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter) a spusť požadavek
níže, konstantu dvěma póly. `value` vystoupá nad cíl a ustálí se u 0,891, decibel pod jedničkou, protože
sudý řád začíná na dně vlny. Změň `order` na 3 a ustálí se u 1.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":8000,"order":2,"ripple":1,"highpass":false}
```

## Co kontroluje nezávislé orákulum

- `waves-within-the-ripple`: čtverec zesílení je na každé zkoušené frekvenci 1 / (1 + e² T(w)²), w měřeno od okraje pásma
- `poles-from-the-ellipse`: součin sekcí dá mnohočleny pólů na elipse, nejtlumenější sekce je první
- `signal-obeys-the-rippled-filter`: hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model návrhu a smyčky skriptu nad libovolným uspořádaným tělesem, že pro každý řád n, u dolní i horní propusti, navržený řetězec vydělí druhou mocninu síly tónu číslem 1 + e²T(w)², a to i se snížením u sudého řádu, kde T je Čebyševův polynom daného řádu a w tangens polovičního úhlu tónu děleno okrajem pásma, u horní propusti obráceně; že tento zákon zůstává v pásmu mezi 1 / (1 + e²) a jedničkou; že T je střídavě jedna a minus jedna v n + 1 bodech, které klesají od jedné k minus jedné, a na okraji je jedna, takže všechny vlny dosáhnou stejné výšky; že každý pól každé sekce návrhu leží uvnitř jednotkové kružnice; že tón vynásobený číslem, které pro něj dávají oba polynomy sekce, splňuje její rovnici; že smyčka, která vede vzorek po vzorku všemi sekcemi v transponovaném tvaru, dává totéž co rovnice jednotlivých sekcí použité po řadě na celý signál; že rovnici splňuje jen výstup a že výstupy vážených součtů jsou vážené součty výstupů; a že filtry řádu jedna a tři v referenčních případech dávají přesně uvedené zlomky. Siny, odmocniny a mocniny se zlomkem v exponentu jsou čísla s uvedenými vlastnostmi: otočení o velikosti jedna, jehož mocniny se kloní doprava, dokud n-tá nestojí svisle, číslo větší než jedna, jehož n-tá mocnina je 1/e plus odmocnina z 1/e² + 1, a snížení, jehož druhá mocnina krát 1 + e² je jedna. Nic nedokazuje, že skutečné funkce tyto vlastnosti mají, že číslo okraje je tangens, že se výstup tónu, který začíná prvním vzorkem, blíží ustálenému, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakreslete T čtvrtého stupně mezi -1 a 1 a spočítejte zhoupnutí; pak ho umocněte, zvažte a dejte pod
jedničku. Vlny zesílení jsou tu dřív než jakýkoli filtr. Soubor v Leanu dokazuje větou `equal_waves`, že jsou
všechny stejně vysoké. První rozbité cvičení vrátí póly na kružnici.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cutoff":12000,"highpass":false,"order":3,"ripple":0.9691001300805642,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.chebyshev-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/chebyshev-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/chebyshev-filter?file=algorithms%2Fchebyshev-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"order":3,"ripple":0.9691001300805642,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.chebyshev-filter -` |
| HTTP | `POST /capabilities/algoglyph.chebyshev-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_chebyshev-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:d5121f53f9ac139a0921dcce06f6c83aabf6739890d8d2ba8720365e1ee16ed3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/chebyshev-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4a309d8a864f679ba86918ccbbd4c0ed05b0f742dc10dd1de94c94c240a5cfdb` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
