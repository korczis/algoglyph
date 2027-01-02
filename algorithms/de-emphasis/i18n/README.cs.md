---
# Derived by `node scripts/i18n.mjs --write` from algorithms/de-emphasis (i18n/*.md, algorithm.rhai, contract.json), algorithms/de-emphasis/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: de-emphasis
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# De-emfáze

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/de-emphasis?file=algorithms%2Fde-emphasis%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Výšky, které stanice před odesláním zesílila, se vrátí zpátky dolů a s nimi i šum, který přibyl cestou.

## Proč na tom záleží

Nalaď slabou FM stanici a ruší tě sykot, ne brum: šum FM leží ve výškách. Ve třicátých letech proto stanice
začaly vysílat výšky hlasitěji, než jsou, aby je přijímač mohl zase ztlumit i se sykotem. Od té doby má ten
filtr každý FM přijímač, tehdy odpor a kondenzátor, dnes tři řádky kódu.

## Jak to funguje

FM stanice přičítá ke zvuku `tau` mikrosekund jeho sklonu, x = y + tau·y′, což zesílí všechno nad zlomem (`corner`) 1/(2π·tau). Přijímač řeší tutéž rovnici pro y. Mezi vzorky je sklon rozdíl: s d = `tau` · `sample_rate` je x = y + d·(y − předchozí y), takže každý výstup je (x + d · předchozí výstup) / (1 + d). Z předchozího výstupu si nechá podíl `keep` = d/(1 + d) a zbytek vezme ze vzorku. Kde je `boost` true, běží strana stanice. Jedna přesně ruší druhou, ale šum, který přišel mezi nimi, se jen zeslabí. `steps` drží pro každý vzorek, co se od předchozího výstupu změnilo, a hodnotu.

### Krok za krokem

1. Spočítej d, časovou konstantu ve vzorcích: `tau` krát `sample_rate` děleno milionem.
2. Vezmi vzorek a d krát předchozí výstup a vyděl 1 + d; to je hodnota (`value`).
3. Zapamatuj si ji pro další vzorek.
4. Pro stranu stanice nastav `boost`: vzorek a d krát jeho rozdíl od posledního.
5. Přečti `keep`, kolik z minulosti pokaždé zůstane, a zlom (`corner`) v hertzech.

```math
d = \frac{\tau f_s}{10^6}, \qquad y_n = \frac{x_n + d\,y_{n-1}}{1 + d}
```

Časová konstanta τ v mikrosekundách se převede na d vzorků. Přijímač přičte ke vzorku d krát svůj
poslední výstup a vydělí to jedničkou plus d.

```math
y_n = x_n + d\,(x_n - x_{n-1})
```

Stanice dělá opak: ke vzorku přičte d krát jeho rozdíl od posledního.

## Předpoklady

- samples drží 1 až 1024 čísel v mezích ±1e6 a boost je true nebo false.
- sample_rate je číslo od 1000 do 1e7 a tau od 1 do 1000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `boost` | ano, nebo ne | `false` |  | true pro to, co dělá stanice, false pro to, co dělá přijímač |
| `sample_rate` | číslo | `60000` | od 1000, do 10000000 | vzorků za sekundu, 1000 až 1e7 |
| `samples` | seznam čísel | `[1, 1, 1, 1, … 8 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v mezích ±1e6 |
| `tau` | číslo | `50` | od 1, do 1000 | časová konstanta: 50 v Evropě, 75 v Americe |

## Výstup

| Pole | Typ |
|---|---|
| `corner` | číslo |
| `keep` | číslo |
| `steps` | seznam záznamů (change, n, value) |

## Složitost

**O(1) na vzorek, dvě násobení a jedno sčítání, a jedno číslo uchované mezi vzorky**

Dvě násobení a jedno zapamatované číslo, levnější filtr není. Přesto běží na vysoké frekvenci
diskriminátoru, čtyřikrát až osmkrát nad zvukem, protože tam rozdíl dobře zastupuje sklon.

## Cíle učení

- Odvodit rekurzi přijímače z rovnice stanice.
- Vysvětlit, proč šum klesne a hudba se nezmění.
- Převést časovou konstantu na zlomovou frekvenci a na podíl ponechaný na vzorek.

## Časté omyly

- De-emfáze hudbu neotupí; bere zpátky, co stanice přidala.
- Konstanta není věc vkusu; v Evropě je 50 µs, v Americe 75 µs a ta špatná změní výšky.
- Proti šumu, který byl už ve studiu, nepomůže; ten prošel oběma filtry.

## Cvičení

- **remembers-the-sample** · Pamatuj si místo posledního výstupu poslední vzorek, snadný přehmat u filtru s jednou pamětí, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Konstanta ho skryje.
- **check-lies** · Stejný přehmat a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/de-emphasis) a spusť požadavek níže,
stranu stanice pro skok. Hrana vyletí na 4 a skok stojí na 1. Zkopíruj hodnoty do `samples`, nastav
`boost` na false a spusť znovu: skok je zpátky, na poslední číslici.

```json input
{"samples":[0,1,1,1,0,0],"sample_rate":60000,"tau":50,"boost":true}
```

## Co kontroluje nezávislé orákulum

- `one-value-a-sample`: na každý vzorek připadá jeden krok, v pořadí, a jeho změna je hodnota bez té předchozí
- `the-two-sides-undo-each-other`: hodnoty přijímače jsou vážený součet všech dosavadních vzorků a tentýž součet přes hodnoty stanice je to, co dostala
- `share-and-corner`: keep je podíl předchozího výstupu, který zůstává, corner frekvence 1/(2π·tau)

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, ve kterém mají oba dělitelé inverzi, že se filtr stanice a filtr přijímače při každém vzorku navzájem ruší, že šum přidaný mezi nimi vyjde odfiltrovaný vedle nezměněného signálu, kolik z konstanty ještě chybí po libovolném počtu vzorků, a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, jak daleko je rozdíl od analogového obvodu, kolik šumu ubude, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Začni oběma rovnicemi vedle sebe a nech studenty vyřešit druhou pro y; žádná transformace není potřeba. Pak
se zeptej, kde přišel šum, jestli před filtrem stanice, nebo za ním, a co z toho plyne. Rozbité cvičení si
pamatuje špatné číslo; zeptej se, proč by to dlouhý stálý tón neukázal. Řekni nahlas, že soubor v Leanu
dokazuje, že je dvojice přesná pro každý signál, a neříká nic o tom, kolik šumu tam je.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se změnou a hodnotou, takže přiblížení ke skoku se
čte jako změny, které se zmenšují stále stejným poměrem. `keep` a `corner` jsou jednotlivé hodnoty, které
čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"boost":false,"sample_rate":60000,"samples":[1,1,1,1,0,0,0,0],"tau":50}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.de-emphasis) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/de-emphasis) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/de-emphasis?file=algorithms%2Fde-emphasis%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"boost":false,"sample_rate":60000,"samples":[1,1,1,1,0,0,0,0],"tau":50}' \| just capabilities invoke algoglyph.de-emphasis -` |
| HTTP | `POST /capabilities/algoglyph.de-emphasis/invoke` (`just capabilities http`) |
| MCP | `algoglyph_de-emphasis` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:dd30d87bec151071a042323b8fcead3c7d6df78a887e3fd3f7ee35c439e2b052` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/de-emphasis/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:b836db6b3f8ced12a7a3aa879808e8cfe93461ee37783ed844bdf474ad9cabd2` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
