---
# Derived by `node scripts/i18n.mjs --write` from algorithms/spectral-subtraction (i18n/*.md, algorithm.rhai, contract.json), algorithms/spectral-subtraction/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: spectral-subtraction
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Spektrální odečítání

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction?file=algorithms%2Fspectral-subtraction%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Chvíli poslouchej samotný šum a pak jeho sílu odečti od každé frekvence.

## Proč na tom záleží

Větrák, šum pásky, motor: takový hluk zůstává stejný, zatímco hlas přichází a odchází. Dá se naučit v pauze a
odečíst ze všeho, co následuje.

## Jak to funguje

Signál se čte po rámcích délky `frame`, každý o půl rámce později než předchozí, pod oknem, které stoupá a klesá; FFT převede každý na frekvence. Rámce, které leží v prvních `quiet` vzorcích, obsahují jen šum: průměr jejich velikostí je `noise`. Potom se každá frekvence každého rámce zeslabí o `over` násobek toho průměru, nikdy však pod podíl `floor` toho, čím byla, a fázi si nechá. Rámce se převedou zpět a překrývající se poloviny se sečtou; okna dvou sousedů dají dohromady jedničku, takže s `over` rovným 0 se signál vrátí. `values` je vyčištěný signál. `steps` drží pro každý rámec, kde začíná, jeho energii pod oknem a co z ní zbylo.

### Krok za krokem

1. Rozřež signál na rámce překryté o polovinu, každý nech zesílit a zeslábnout a transformuj ho.
2. Zprůměruj velikost každé frekvence přes rámce, ve kterých nikdo nemluví.
3. Zeslab každou frekvenci každého rámce o tento průměr, nikdy však pod spodní mez, a fázi nech být.
4. Transformuj zpět a sečti překrývající se poloviny.

```math
G_k = \max \left( \beta, 1 - \gamma\,\frac{N_k}{\lvert X_k \rvert} \right)
```

Zisk G frekvence je jedna minus podíl šumu na její velikosti, vzatý γ-krát (`over`), nikdy však pod
spodní mezí β. N je tu průměrná velikost šumu.

## Předpoklady

- samples je 4 až 2048 čísel v rozsahu ±1e6 a prvních quiet z nich, aspoň jeden rámec, je samotný šum.
- frame je mocnina dvou od 4 do 256, over je od 0 do 10 a floor od 0 do 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `floor` | číslo | `0.1` | od 0, do 1 | podíl frekvence, který vždy zůstane, 0 až 1 |
| `frame` | celé číslo | `4` | od 4, do 256 | délka rámce, mocnina dvou od 4 do 256 |
| `over` | číslo | `1` | od 0, do 10 | kolikrát se šum odečte, 0 až 10 |
| `quiet` | celé číslo | `8` | od 4, do 2048 | kolik vzorků na začátku je samotný šum, aspoň jeden rámec |
| `samples` | seznam čísel | `[2, 0, -2, 0, … 12 položek]` | nejvýše 2048 položek | signál, 4 až 2048 hodnot v rozsahu ±1e6; začíná samotným šumem |

## Výstup

| Pole | Typ |
|---|---|
| `noise` | seznam čísel |
| `steps` | seznam záznamů (after, before, frame, from) |
| `values` | seznam čísel |

## Složitost

**O(n log f) pro n vzorků v rámcích délky f**

Každý vzorek leží ve dvou rámcích a každý rámec projde transformací tam a zpět. Vzorek tedy stojí asi čtyřnásobek
logaritmu délky rámce, ať je nahrávka jakkoli dlouhá.

## Cíle učení

- Vysvětlit, proč se šum učí tam, kde nikdo nemluví.
- Říct, proč rámce pod oknem překryté o polovinu vrátí signál, když se nic neodečítá.
- Zvážit šum, který zůstane, proti hlasu, který zmizí.

## Časté omyly

- Odečíst průměr šumu jednou ho neodstraní; jeho velikost kolem průměru kolísá a co je nad ním, zůstane.
- Fáze se nečistí; každá frekvence si nechá fázi zašuměného signálu.
- Odečíst víc není vždy lepší; od jisté míry se ztrácí víc hlasu než šumu.

## Cvičení

- **no-floor** · Odstraň spodní mez, aby frekvence mohla klesnout pod nulu, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Frekvence slabší než šum se vrátí převrácené.
- **check-lies** · Tvrď o každém rámci, že se z něj nic neodečetlo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction) a spusť požadavek níže.
Prvních osm vzorků je stálé hučení a každá jeho frekvence má velikost 2. S over rovným 1 a bez spodní meze z jeho
prvních šesti hodnot nezbude nic a hlasité za ním projdou o něco slabší.

```json input
{"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18,4,12,0,14],"frame":4,"quiet":8,"over":1,"floor":0}
```

## Co kontroluje nezávislé orákulum

- `noise-from-the-quiet-start`: noise je průměrná velikost každé frekvence přes rámce uvnitř tichého začátku
- `values-less-the-noise`: každá hodnota je to, co dají dva rámce nad ní, když se z jejich frekvencí odečte šum
- `energy-of-every-frame`: rámce leží půl rámce od sebe, každý se svou energií před odečtením a po něm

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model celého běhu nad libovolným uspořádaným tělesem, tedy i pro reálná čísla, že vrátí tolik hodnot, kolik je vzorků; že s over rovným 0 vrátí každý signál přesně, pro každou délku rámce, která je mocninou dvou, a každou délku signálu; že ať najde jakýkoli šum, žádnou frekvenci nezeslabí pod floor ani nezesílí, a kde se na floor nedojde, zbude z velikosti velikost bez over násobku šumu; že signál, který z nalezeného šumu nikde nevyčnívá, vyjde vzorek po vzorku jako svůj floor násobek, třeba jediné lupnutí, které je samo sobě šumem; že šum je průměrná velikost prostých součtů přes rámce tichého začátku; že se frekvence i její zrcadlový obraz násobí jedním číslem, takže jejich fáze zůstane; že to, co rámec vrátí, nemá víc energie, než měl rámec pod oknem; že převod motýlky je prostý součet a zpětný převod jej zruší; že before je energie rámce; a že každý referenční případ, s rámci o čtyřech vzorcích, má uvedený šum i hodnoty. Otáčivé činitele, okno a velikost komplexního čísla dostane model zvenčí s vlastnostmi, které potřebuje. Nic nedokazuje, že sinus, kosinus a odmocnina skriptu jsou až na zaokrouhlení taková čísla, co zbude ze signálu, který z šumu vyčnívá jen na některých frekvencích, že hlas přežije, kolik zbude z náhodného šumu, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nahrajte větrák a pak vedle něj větu. Ať třída volí, kolikrát se šum odečte, a hlasuje, co zní nejlépe. Změřená
chyba a hlasování se nemusí shodnout, a o tom stojí za to mluvit.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na rámec se začátkem a energií před odečtením a po něm, takže nic
nezávisí na barvě. Posuvník kroků prochází rámce šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"floor":0.1,"frame":4,"over":1,"quiet":8,"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.spectral-subtraction) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/spectral-subtraction) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/spectral-subtraction?file=algorithms%2Fspectral-subtraction%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"floor":0.1,"frame":4,"over":1,"quiet":8,"samples":[2,0,-2,0,2,0,-2,0,12,10,-3,18]}' \| just capabilities invoke algoglyph.spectral-subtraction -` |
| HTTP | `POST /capabilities/algoglyph.spectral-subtraction/invoke` (`just capabilities http`) |
| MCP | `algoglyph_spectral-subtraction` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:6bdd0a0126a56464ca98233b841619e12c88b569d69917380fd1acf704c83d89` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/spectral-subtraction/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:cb1bb3d697ce727f40dfcf0e27ded454c39cd180e23bbb8b94c472eacf785acd` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
