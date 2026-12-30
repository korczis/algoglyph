---
# Derived by `node scripts/i18n.mjs --write` from algorithms/savitzky-golay (i18n/*.md, algorithm.rhai, contract.json), algorithms/savitzky-golay/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: savitzky-golay
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Savitzkého–Golayův filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/savitzky-golay?file=algorithms%2Fsavitzky-golay%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Šum vyhlazený parabolou nebo jiným mnohočlenem proloženým sousedy každého vzorku.

## Proč na tom záleží

Výška vrcholu říká, kolik látky tu je, a jeho šířka, v jakém je stavu. Šum obojí skrývá. Průměr sousedů šum
sníží a vrchol s ním, takže odpověď je hladce špatně. Když se jde po křivce vrcholu samého, zůstane stát.

## Jak to funguje

Kolem každého vzorku leží okno o `half` vzorcích na každou stranu. Proloží se jimi mnohočlen stupně `degree`, který jim odpovídá nejlépe ve smyslu nejmenších čtverců, a jeho hodnota v místě vzorku je odpověď. Ta hodnota je vždycky týž vážený součet, ať okno leží kdekoli, takže se nikdy nic neřeší: váhy vzniknou jednou, z mnohočlenů na sebe v okně kolmých, každý ze dvou předchozích. U konce poslouží poslední celé okno a váhy toho místa, kde v něm vzorek stojí. `weights` drží ty pro prostředek a `noise` říká, kolik z výkonu šumu nechají, součet jejich čtverců. `steps` drží pro každý vzorek začátek jeho okna, hodnotu a o kolik se vzorek posunul.

### Krok za krokem

1. Nad místy okna postav mnohočleny na sebe kolmé, každý ze dvou předchozích.
2. Z nich vezmi váhy, které dají proloženou hodnotu v každém místě okna.
3. Pro každý vzorek uvnitř signálu vynásob jeho okno vahami prostředku a sečti.
4. U konce použij poslední celé okno a váhy místa, kde v něm vzorek stojí.

```math
y_n = \sum_{i=-h}^{h} w_i x_{n+i}
```

Uvnitř signálu je každá hodnota součtem okna, h vzorků na každé straně, krát váhy prostředku.

## Předpoklady

- samples je 3 až 1024 čísel v rozsahu ±1e6, half je od 1 do 25 a okno 2 half + 1 se do signálu vejde.
- degree je celé číslo od 0 do 6 a menší než šířka okna.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `degree` | celé číslo | `2` | od 0, do 6 | stupeň mnohočlenu, 0 až 6 a pod šířkou okna; 0 je klouzavý průměr |
| `half` | celé číslo | `2` | od 1, do 25 | vzorků na každou stranu od prostředku, 1 až 25; celé okno se musí do signálu vejít |
| `samples` | seznam čísel | `[0, 1, 4, 9, … 9 položek]` | nejvýše 1024 položek | signál, 3 až 1024 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `noise` | číslo |
| `steps` | seznam záznamů (moved, n, start, value) |
| `weights` | seznam čísel |

## Složitost

**O(n · w) pro n vzorků a okno šířky w, po O(w² · stupeň) na váhy**

Proložení se zaplatí jednou. Potom stojí každý vzorek jedno násobení za každý vzorek okna, stejně jako
vážený klouzavý průměr.

## Cíle učení

- Vysvětlit, proč je proložení nejmenšími čtverci v klouzavém okně jeden pevný vážený součet.
- Zvolit okno a stupeň pro vrchol známé šířky.
- Přečíst z vah, kolik šumu nechají.

## Časté omyly

- Mnohočlen se neprokládá celým signálem; každý vzorek má svůj a použije se z něj jediná hodnota.
- Stupeň tři dá uprostřed tytéž hodnoty jako dva; liché mocniny uprostřed nic nepřidají.
- Konce nejsou vyhlazené tak dobře jako zbytek; okno tam leží na jednu stranu.

## Cvičení

- **forgotten-share** · Vynech podíl předchozího mnohočlenu, spusť to se stupněm 2 a přečti, kterou vlastnost nezávislé orákulum jmenuje. Mnohočleny už na sebe nejsou kolmé a proložení není žádné.
- **check-lies** · Konce obsloužené vahami prostředku a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/savitzky-golay) a spusť požadavek níže,
čtverce od 0 do 64, z nichž ten na pátém místě je o deset vyšší. `value` je tam 29,857 místo 35: parabola
pěti vzorky vrátí z chyby 17 dílů z 35. Nastav `degree` na 0 a ohnou se i samy čtverce.

```json input
{"samples":[0,1,4,9,16,35,36,49,64],"half":2,"degree":2}
```

## Co kontroluje nezávislé orákulum

- `values-of-the-best-fit`: každá hodnota je hodnotou mnohočlenu proloženého jejím oknem v místě vzorku
- `weights-of-one-click`: váhy jsou to, co proložení udělá z jednoho lupnutí na každém místě, a noise součet jejich čtverců

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, který tvoří váhy jako skript, pro každé okno a každý stupeň menší než jeho šířka: že mnohočleny, které smyčka tvoří, jsou nad oknem navzájem kolmé, že to, co hodnoty z okna nechají, je kolmé na každý mnohočlen do daného stupně, takže žádný takový mnohočlen nemine okno o méně a o stejně málo ho mine jen ten se stejnými hodnotami, a to na každém místě okna včetně míst u krajů; že okno, které samo je takovým mnohočlenem, vyjde tak, jak vešlo; že uprostřed jsou váhy stupně 2 ty v uzavřeném tvaru, které nad celými čísly zachovají každý mnohočlen do třetího stupně a sčítají se přes dva signály; a že běh dává hodnoty každého referenčního případu. Nic nedokazuje, kolik šumu ubude, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Proložte na papíře přímku třemi vzorky, jednou s čísly a jednou s písmeny. Písmena ukážou, že hodnota
uprostřed je průměr, ať jsou čísla jakákoli. Udělejte totéž s parabolou a pěti vzorky a objeví se váhy
z tabulky roku 1964. Soubor v Leanu je má pro každé okno.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se začátkem jeho okna, hodnotou a posunem, a váhy
jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"degree":2,"half":2,"samples":[0,1,4,9,16,35,36,49,64]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.savitzky-golay) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/savitzky-golay) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/savitzky-golay?file=algorithms%2Fsavitzky-golay%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"degree":2,"half":2,"samples":[0,1,4,9,16,35,36,49,64]}' \| just capabilities invoke algoglyph.savitzky-golay -` |
| HTTP | `POST /capabilities/algoglyph.savitzky-golay/invoke` (`just capabilities http`) |
| MCP | `algoglyph_savitzky-golay` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:065ddb6b00a593c60ce1b8e7a2279ad3bc0d43c983453af7b66c471eac3e5400` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/savitzky-golay/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a467a7a79bbec760c34140872496d083bdfb0e7265de2e034bd35d4a20b0741c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
