---
# Derived by `node scripts/i18n.mjs --write` from algorithms/welch-psd (i18n/*.md, algorithm.rhai, contract.json), algorithms/welch-psd/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: welch-psd
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Welchova metoda

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/welch-psd?file=algorithms%2Fwelch-psd%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Jak je výkon zašuměného signálu rozložen po frekvencích, přečteno v klidu: mnoho krátkých spekter a jejich průměr.

## Proč na tom záleží

Slabá stanice, opotřebené ložisko stroje, pomalé kývání mostu: všechno je to malý kopec ve spektru něčeho
zašuměného. Kopec je vidět, jen když zem kolem něj leží klidně. Průměr ji uklidní.

## Jak to funguje

Signál se rozřeže na úseky po `segment` vzorcích, další začíná vždy o `hop` vzorků později, takže se smějí překrývat. Každý se zváží oknem, které ztlumí jeho konce, a převede se do frekvencí. Čtverce velikostí všech převodů se zprůměrují a vydělí hodnotou `rate` a energií okna; vyjde výkon na hertz. Každá frekvence kromě první a poslední stojí za sebe i za svůj zrcadlový obraz pod nulou, a počítá se dvakrát. Jedno spektrum samo skáče asi o tolik, jak je vysoké, ať je jakkoli dlouhé; průměr mnoha ne. `density` drží hodnoty od 0 do poloviny vzorkovací frekvence, `rate / segment` od sebe, a `power` jejich součet v jednotce signálu. `steps` drží pro každý úsek, kde začíná, jeho vlastní výkon a místo jeho nejsilnější frekvence.

### Krok za krokem

1. Rozřež signál na úseky, každý začíná o hop později než předchozí.
2. Každý úsek zvaž oknem a převeď do frekvencí.
3. Zprůměruj čtverce velikostí všech převodů.
4. Vyděl vzorkovací frekvencí a energií okna a započti zrcadlový obraz pod nulou.

```math
P_k = \frac{2}{f_s \sum_n w_n^2} \cdot \frac{1}{K} \sum_{j=1}^{K} \lvert X_k^{(j)} \rvert^2
```

Hustota na frekvenci k je průměr čtverců velikostí přes K úseků, dělený vzorkovací frekvencí a energií
okna w. Dvojka započítává zrcadlový obraz pod nulou, který nulová a poslední frekvence nemají.

## Předpoklady

- samples je 2 až 4096 čísel v rozsahu ±1e6, aspoň jeden úsek, a rate je od 0,001 do 1e10.
- segment je mocnina dvou od 2 do 256, hop celé číslo od jeho čtvrtiny po celý, window hann nebo rect.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `hop` | celé číslo | `2` | od 1, do 256 | od začátku jednoho úseku k dalšímu, od čtvrtiny úseku po celý |
| `rate` | číslo | `8` | od 0.001, do 10000000000 | počet vzorků za sekundu, 0,001 až 1e10 |
| `samples` | seznam čísel | `[1, 1, 3, 1, … 8 položek]` | nejvýše 4096 položek | signál, 2 až 4096 hodnot v rozsahu ±1e6, aspoň jeden úsek |
| `segment` | celé číslo | `4` | od 2, do 256 | počet vzorků v úseku, mocnina dvou od 2 do 256 |
| `window` | text | `"hann"` |  | hann, které konce ztlumí, nebo rect, které ne |

## Výstup

| Pole | Typ |
|---|---|
| `density` | seznam čísel |
| `power` | číslo |
| `steps` | seznam záznamů (n, power, start, strongest) |

## Složitost

**O(n log s) pro n vzorků v úsecích po s, při pevném překryvu**

Každý úsek stojí svou délku krát její logaritmus. Poloviční hop znamená dvakrát tolik úseků, a tedy i práce.
Celý signál není třeba držet; stačí jeden úsek po druhém.

## Cíle učení

- Vysvětlit, proč delší převod spektrum neuklidní.
- Zvážit délku úseků mezi klidnou čarou a ostrými vrcholy.
- Říct, co překryv vrátí z toho, co okno vzalo.

## Časté omyly

- Jeden převod celého signálu není nejlepší spektrum šumu; jeho hodnoty se rozcházejí o tolik, jak jsou vysoké.
- Překrývající se úseky nejsou nezávislé; dvojnásobek jich neuklidní dvakrát tolik.
- Hustota není výkon; výška tónu v ní s délkou úseku roste, výška šumu ne.

## Cvičení

- **one-side-only** · Počítej každou frekvenci jednou, bez zrcadlového obrazu, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Část výkonu se ztratí.
- **check-lies** · Tvrď, že žádný výkon není, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/welch-psd) a spusť požadavek níže, tři úseky
po čtyřech vzorcích při 8 vzorcích za sekundu. Hustota je 0,458, 0,806 a 0,181 na 0, 2 a 4 hertzích. Místa jsou
2 hertze od sebe, takže součet krát 2 je výkon, 2,889. Nastav `window` na `rect` a výkon je ten, který mají
úseky samy.

```json input
{"samples":[1,1,3,1,0,-2,1,1],"rate":8,"segment":4,"hop":2,"window":"hann"}
```

## Co kontroluje nezávislé orákulum

- `density-of-the-autocorrelation`: hustota je kosinový součet autokorelace úseků, dělený vzorkovací frekvencí, energií okna a počtem úseků
- `power-of-the-segments`: každý úsek má výkon svých zvážených vzorků, jeho nejsilnější frekvence z něj drží nejvíc a power je jejich průměr

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad jakýmkoli tělesem, tedy i pro reálná čísla: že přerovnání vzorků a stupně motýlků, jak je má skript, dají na každé frekvenci prostý součet přes vzorky, a to pro každou délku úseku, která je mocninou dvou; že u reálných vzorků mají frekvence a její zrcadlový obraz stejnou velikost; že první polovina s oběma kraji, v níž se vše kromě krajů počítá dvakrát, proto nese celou energii; a že pro každý posun, každé okno a každý počet úseků je hustota sečtená přes frekvence průměrem energií úseků pod oknem, z nichž každá je vydělená energií okna. Úseky začínají vždy o posun dál a je jich tolik, kolik se vejde. Sinus a kosinus se nepočítají: předpokládá se, že otáčivé činitele mají délku jedna, že druhá mocnina každého je ten předchozí a že první dva jsou 1 a -1. Každý referenční případ, s úseky o dvou nebo čtyřech vzorcích, má uvedenou hustotu. Nic nedokazuje, že sinus a kosinus skriptu jsou až na zaokrouhlení takové činitele, jak moc průměr odhad uklidní, která frekvence se označí za nejsilnější, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Ať každý žák hodí desetkrát kostkou a nakreslí, kolikrát která strana padla. Každý obrázek je jiný. Pak
zprůměrujte obrázky celé třídy. Tady by totéž udělalo i delší házení jednoho žáka; zeptejte se, proč u spektra ne.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na úsek s jeho začátkem, výkonem a místem nejsilnější frekvence,
a hustotu jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází úseky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"hop":2,"rate":8,"samples":[1,1,3,1,0,-2,1,1],"segment":4,"window":"hann"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.welch-psd) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/welch-psd) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/welch-psd?file=algorithms%2Fwelch-psd%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"hop":2,"rate":8,"samples":[1,1,3,1,0,-2,1,1],"segment":4,"window":"hann"}' \| just capabilities invoke algoglyph.welch-psd -` |
| HTTP | `POST /capabilities/algoglyph.welch-psd/invoke` (`just capabilities http`) |
| MCP | `algoglyph_welch-psd` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:7f660cdd6684f11ecd5d20ed5c190f79caa3805764097d3f15ed691d337ea9cb` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/welch-psd/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:af6fac65f68be83cba11fab6868f2719d2795a03c705ff26d4532927a89f2d3a` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
