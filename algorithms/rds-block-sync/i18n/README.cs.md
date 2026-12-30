---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rds-block-sync (i18n/*.md, algorithm.rhai, contract.json), algorithms/rds-block-sync/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rds-block-sync
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Synchronizace bloků RDS

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/rds-block-sync?file=algorithms%2Frds-block-sync%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Kde v proudu bitů začínají bloky systému RDS a co v nich stanice říká.

## Proč na tom záleží

Otoč ladicím knoflíkem v autě a objeví se jméno stanice. Přišlo jako šepot vedle hudby, 1187 bitů za
sekundu, bez pauzy a bez značky, kde začíná slovo. V tunelu může být špatně polovina bitů. Kód, který ho
nese, řeší obojí najednou: týchž deset bitů, které najdou chyby, řekne i to, kde blok začíná a který to je.

## Jak to funguje

Stanice posílá své jméno v blocích po 26 bitech: 16 datových a 10, které je kontrolují, s přičteným jedním ze slov A, B, C, C2 nebo D, které říká, kolikátý blok ze skupiny čtyř to je. Blok bez chyb po dělení generátorem nechá právě to slovo, svůj syndrom (`syndrome`). Hledání se tedy posouvá bit po bitu, dokud jedno místo a místo o 26 bitů dál neukážou dvě slova, která jdou po sobě; to je `start`, nebo −1. Odtud je každých 26 bitů blok, jehož slovo je známé předem: C nebo C2 určí bit bloku B před ním, nebo syndrom, je-li tento B ztracený. Blok s jiným syndromem má chyby: shluk do `repair` bitů, který by takový syndrom nechal, se vrátí zpátky a každý jiný znamená, že je blok ztracený a jeho data −1. `station` je kód v prvním bloku A, který prošel, nebo −1; `name` osm písmen, která skupiny typu 0 nesou po dvou, s _ za ta, která ještě chybí; `lost` počet bloků, které se vzdaly. `steps` drží pro každý blok jeho místo, očekávané slovo, nalezený syndrom, data a co se s ním stalo.

### Krok za krokem

1. Vezmi 26 bitů od každého místa a vyděl je; zbytek je `syndrome`.
2. Hledej místo, kde je to jedno z pěti slov a o 26 bitů dál slovo, které po něm následuje: `start`.
3. Odtud ber blok po bloku a věz, které slovo čekat.
4. Kde přijde jiný syndrom, najdi jeden shluk do `repair` bitů, který ho vysvětlí, a ty bity obrať zpátky.
5. Přečti `station` z bloku A a ze skupin typu 0 po dvou písmenech `name`.

```math
s(x) = w(x) \bmod g(x), \qquad g(x) = x^{10} + x^8 + x^7 + x^5 + x^4 + x^3 + 1
```

Těch 26 bitů jsou koeficienty mnohočlenu w a syndrom s je to, co zbude po dělení generátorem g, v
aritmetice, kde jedna a jedna je nula.

## Předpoklady

- bits je text o 26 až 4096 znacích, každý 0 nebo 1.
- repair je celé číslo od 0 do 5.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `bits` | text | `"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110"` |  | proud, 26 až 4096 znaků 0 nebo 1 |
| `repair` | celé číslo | `2` | od 0, do 5 | nejdelší shluk chyb, který se vrátí zpátky, v bitech; 0 neopravuje nic |

## Výstup

| Pole | Typ |
|---|---|
| `lost` | celé číslo |
| `name` | text |
| `start` | celé číslo |
| `station` | celé číslo |
| `steps` | seznam záznamů (at, block, data, state, syndrome) |

## Složitost

**O(n) dělení 26 bitů pro proud n bitů a u bloku s chybami jedno navíc za každý z nejvýše 367 shluků**

Hledání dělí jednou za každý bit, na sekundu příjmu asi tisíc malých dělení. Oprava zkouší každý shluk,
nejvýš 367; přijímač je má v tabulce a syndrom v ní vyhledá, protože žádné dva nejsou stejné.

## Cíle učení

- Vysvětlit, jak mohou kontrolní bity označit začátek bloku, když v proudu žádná jiná značka není.
- Určit, které vzorky chyb může syndrom znamenat a které skryje.
- Zvážit opravu, která zachrání bloky, proti špatným datům, která pustí.

## Časté omyly

- Slovo se neposílá vedle bloku; je přičtené do kontrolních bitů a nestojí nic.
- Blok se správným syndromem není jistě správný; jeden z 1024 náhodných bloků ho má náhodou.
- Opravovat víc není vždy lepší; oprava hádá nejpravděpodobnější shluk a při mnoha chybách hádá často špatně.

## Cvičení

- **starts-at-one-block** · Vezmi první místo, kde vypadá správně jediný blok, a neptej se na jeho následníka, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. V dlouhém proudu šumu vypadá náhodou správně jedno místo ze dvou set; tady stojí před první skupinou zatoulaný blok B.
- **check-lies** · Oprava rozbitá tak, že vrací shluk o místo vedle, a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/rds-block-sync) a spusť požadavek níže,
blok A a blok B. Syndromy jsou 252 a 408, slova pro A a B, a stanice je 9002, obvykle psaná 232A. Obrať
poslední bit textu a spusť znovu: `start` je -1, protože teď za sebou nejdou žádné dva bloky bez chyby.

```json input
{"bits":"0010001100101010001000000100000100000010000111101011","repair":2}
```

## Co kontroluje nezávislé orákulum

- `starts-at-the-first-pair`: start je první místo, od kterého jdou po sobě dva bloky bez chyb, nebo -1
- `a-block-every-26-bits`: na každý celý blok od začátku připadá jeden krok, po řadě, se syndromem bitů, které přišly
- `only-short-bursts-repaired`: blok je v pořádku bez chyb, opravený tam, kde jeho syndrom vysvětlí jeden shluk do repair bitů, a jinak ztracený
- `station-name-and-losses`: station, name a lost jsou přečtené z bloků, které prošly

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model přijímače nad bloky po 26 bitech s šestnácti kroky dělení jako ve skriptu, že žádný shluk do 10 bitů nenechá syndrom nulový, že zkoušené shluky jsou právě chyby, které leží v tolika místech, a žádné dva do 5 bitů nenechají tentýž syndrom, že při známém slově vyjdou data tak, jak byla vyslána, právě když není chyba žádná nebo se všechny vejdou do opravy, že začátek je první dvojice, že běh přes celé skupiny za bity bez dvojice začne u první skupiny a dá každý blok, všechna data i stanici, když první dva bloky přišly bez chyb a chyby každého dalšího se vejdou do opravy, která jediná chyba změní třetí blok jednoho druhu v druhý a že každý referenční případ má uvedená místa, syndromy, druhy, data, stanici, ztráty a jméno. Nic nedokazuje, že první dvojice je v šumu správný začátek, jak se jméno skládá mimo tyto případy, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Udělej jedno dělení na papíře s mnohočlenem třetího stupně, pak přičti vzorek chyb a vyděl znovu: zbytek
se změní jen o zbytek těch chyb. To je celá myšlenka a soubor v Leanu ji dokazuje pro každý blok. První
rozbité cvičení věří jedinému zásahu; zeptej se, jak často by ho šum oklamal. Řekni nahlas, že důkaz
o shlucích neříká nic o chybách rozházených.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na blok s místem, písmenem, syndromem, daty a osudem, takže
nic nezávisí na barvě. `station`, `name` a `lost` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází bloky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"bits":"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110","repair":2}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rds-block-sync) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/rds-block-sync) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/rds-block-sync?file=algorithms%2Frds-block-sync%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"bits":"1010010001100101010001000000100000100000010000111101011111000001100110101111010010101001001000001000110111000100011001010100010000001000001000000100100010100101110000011001101011110100101000100010010011010101110","repair":2}' \| just capabilities invoke algoglyph.rds-block-sync -` |
| HTTP | `POST /capabilities/algoglyph.rds-block-sync/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rds-block-sync` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:0242eb953a72346b0c9a7c7a2f72c53378f96eb5693d34afa1026fe55c9a73ec` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/rds-block-sync/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5824e0cb46103f96bf99fee4ab8bb02d4f760164a2ff1c98d9cb17f22822622d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
