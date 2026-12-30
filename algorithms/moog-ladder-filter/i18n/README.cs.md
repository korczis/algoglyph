---
# Derived by `node scripts/i18n.mjs --write` from algorithms/moog-ladder-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/moog-ladder-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: moog-ladder-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Moogův žebříkový filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter?file=algorithms%2Fmoog-ladder-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dolní propust syntezátoru Moog: čtyři stejné stupně za sebou, a co opustí poslední, to se odečte od toho, co vstupuje do prvního.

## Proč na tom záleží

Pila přímo z oscilátoru je ostrá a pořád stejná. Pošli ji filtrem, který se zavírá, jak tón doznívá, s vrcholem
jedoucím na zavírající se hraně, a je z ní basa nesčetných desek.

## Jak to funguje

Každý stupeň nechá svůj výstup běžet za vstupem, tím rychleji, čím vyšší je mezní frekvence. Jeden po druhém uberou tomu, co leží nad ní, 24 decibelů na oktávu. Na mezní frekvenci každý stupeň otočí tón o osminu kruhu, takže po čtyřech stojí na hlavě a jeho odečtení od vstupu ho přičte: `resonance` říká, kolik se vrací. Při 4 se tón na mezní frekvenci udrží sám. Stupně sčítají podle lichoběžníkového pravidla a smyčka se jednou za vzorek vyřeší pro to, co do žebříku vstupuje, `fed`, bez vloženého zpoždění. `cutoffs` drží jednu hodnotu pro celý zvuk nebo jednu pro každý vzorek. `steps` drží `pull`, což je tangens pí krát mezní frekvence děleno vzorkovací, pak `fed` a to, co opouští každý stupeň; poslední je `value`.

### Krok za krokem

1. Převeď mezní frekvenci na `pull` a ten na díl vstupu, který stupeň pustí dál hned.
2. Zeptej se, co by žebřík v tomto vzorku dal, kdyby do něj nic nevstoupilo.
3. S tím vyřeš smyčku pro to, co do něj vstoupí: `fed`.
4. Projdi čtyři stupně; každý dá svůj díl vstupu a toho, co drží.
5. Dej každému stupni druhou polovinu kroku.

```math
g = \tan \frac{\pi f_c}{f_s}
```

Pull g je tangens úhlu mezní frekvence, tedy pí krát mezní frekvence děleno vzorkovací.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- sample_rate je od 1 do 1e7 a cutoffs je jedno číslo od 0,001 do 0,499 z něj nebo jedno pro každý vzorek.
- resonance je číslo od 0 do 4.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cutoffs` | seznam čísel | `[6000]` | nejvýše 4096 položek | mezní frekvence, od 0,001 do 0,499 vzorkovací: jedna hodnota, nebo jedna pro každý vzorek |
| `resonance` | číslo | `2` | od 0, do 4 | kolik z výstupu se odečítá od vstupu, 0 až 4; při 4 filtr zpívá sám |
| `sample_rate` | číslo | `48000` | od 1, do 10000000 | vzorků za sekundu, 1 až 1e7 |
| `samples` | seznam čísel | `[1, 1, 1, 1, … 8 položek]` | nejvýše 4096 položek | zvuk, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (fed, first, n, pull, second, third, value) |

## Složitost

**O(n) pro n vzorků, s pamětí na čtyři čísla**

Deset součinů na vzorek, ať je rezonance jakákoli. Nová mezní frekvence stojí navíc tangens a dvě dělení, a proto
s ní nástroje často hýbou jen jednou za několik vzorků.

## Cíle učení

- Vysvětlit, proč odečtení výstupu od vstupu udělá vrchol u mezní frekvence a nikde jinde.
- Říct, proč se celá smyčka musí řešit najednou a co by v ní udělalo zpoždění.
- Vyčíst z rezonance, jak silný je vrchol a kolik se ztratí z basů.

## Časté omyly

- Mezní frekvence není místo, kde je výkon poloviční; bez rezonance tam čtyři stupně dohromady ztratily dvanáct decibelů.
- Rezonance nepřidá jen vrchol; ubere i basy, na pětinu, když filtr zpívá.
- Čtyři stupně za sebou samy nezvoní, ať jsou jakkoli strmé; rozezvučí je až cesta zpátky.

## Cvičení

- **delay-in-the-loop** · Vracej to, co žebřík opustilo o vzorek dřív, jako to dělaly první digitální kopie, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Filtr je rozladěný, a to tím víc, čím výš je mezní frekvence.
- **check-lies** · Vydávej to, co opustilo třetí stupeň, za čtvrtý a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter) a spusť požadavek níže,
lupnutí do žebříku s rezonancí 4. Po prvních několika vzorcích se `value` každé čtyři vzorky opakuje obrácené a nikdy
se nezmenší. Nastav `resonance` na 3 a dozní.

```json input
{"samples":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"sample_rate":48000,"cutoffs":[6000],"resonance":4}
```

## Co kontroluje nezávislé orákulum

- `pull-is-the-tangent`: pro každý vzorek je krok a jeho pull je tangens pí krát mezní frekvence děleno vzorkovací
- `loop-without-a-delay`: co vstupuje do žebříku a co opouští jeho poslední stupeň, je řešení pěti rovnic najednou
- `stages-one-after-another`: co opouští první tři stupně, je to, co dá řešení pěti rovnic najednou

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model celého běhu nad zlomky, který jde tělem smyčky příkaz za příkazem, a pro každý pull a rezonanci, které nejsou pod nulou, že do žebříku vstupuje vzorek bez rezonance krát to, co ho v témže okamžiku opouští; že se každý stupeň pohne o pull krát to, oč je jeho vstup napřed, půl podle minula a půl podle teď, i když se pull mezi vzorky mění; že výstupy běhu jsou jediné, které těmto rovnicím vyhoví; že vážený součet zvuků dá týž součet odpovědí; že ustálená konstanta opouští každý stupeň vydělená jedničkou a rezonancí; že když nic nevstupuje, trvá stálý tón bez zesílení i zeslabení právě tehdy, když je čtverec velikosti (1 + iw)⁴ + r nulový, a to je jen na mezní frekvenci a jen při rezonanci čtyři; a že každý referenční případ má uvedené výstupy. Nic nedokazuje, že zesílení je jedna lomeno odmocninou té velikosti, že lupnutí pod čtyřkou dozní, že pull je tangens mezní frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Postavte čtyři žáky do řady, každý s malým zpožděním napodobuje ruku toho před sebou a první dělá opak posledního.
Při jednom tempu se řada rozvlní sama. První rozbité cvičení vloží zpoždění do drátu; zeptejte se, kterým směrem se
vrchol pohne.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co vstoupilo a co opustilo každý stupeň, a obrázek má
pro každé z nich pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cutoffs":[6000],"resonance":2,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.moog-ladder-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/moog-ladder-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter?file=algorithms%2Fmoog-ladder-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cutoffs":[6000],"resonance":2,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.moog-ladder-filter -` |
| HTTP | `POST /capabilities/algoglyph.moog-ladder-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_moog-ladder-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:f2062017126afc90bd3b925da1a62e164d4cc349729011169377ecd022f7e994` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/moog-ladder-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:18fa0222222840ea1c60ed2df20c19f4b46a5dddba48bb24c8d3c170d28574a4` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
