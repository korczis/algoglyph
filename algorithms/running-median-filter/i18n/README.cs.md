---
# Derived by `node scripts/i18n.mjs --write` from algorithms/running-median-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/running-median-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: running-median-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Klouzavý medián

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/running-median-filter?file=algorithms%2Frunning-median-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Každý vzorek nahrazený prostředním ze svých sousedů, takže lupance zmizí a hrany zůstanou.

## Proč na tom záleží

Stará deska praská. Mezi praskáním je hudba celá a zničených je jen pár vzorků z tisíce. Zprůměrovat je se
sousedy znamená zničit i sousedy. Zeptat se sousedů, která hodnota je tu obvyklá, prasknutí opraví a zbytek
nechá být.

## Jak to funguje

Kolem každého vzorku leží okno o `width` vzorcích, polovina před ním a polovina za ním; za konci se opakuje první a poslední vzorek. Hodnota je ta, která je uprostřed, když se okno seřadí. Lupanec kratší než polovina okna je přehlasován, ať je jakkoli vysoký, zatímco průměr by ho rozmazal. Okno se mezi vzorky drží seřazené: nejstarší hodnota se najde půlením a vyndá, nejnovější se půlením najde místo a vloží. `steps` drží pro každý vzorek hodnotu, která odešla, a tu, která přišla, nejnižší a nejvyšší hodnotu okna a medián. `changed` říká, kolik vzorků filtr změnil, `moved`, kolik hodnot se posunulo, aby okno zůstalo seřazené.

### Krok za krokem

1. Naplň seřazené okno vzorky kolem prvního, s opakovanými konci.
2. Pro každý další vzorek vyndej ten, který z okna vypadl; najdeš ho půlením.
3. Nový vlož na jeho místo, také nalezené půlením.
4. Hodnota uprostřed okna je odpověď.

## Předpoklady

- samples je 1 až 1024 čísel v rozsahu ±1e9.
- width je liché číslo od 1 do 63.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `samples` | seznam čísel | `[1, 2, 30, 1, … 10 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v rozsahu ±1e9 |
| `width` | celé číslo | `3` | od 1, do 63 | kolik vzorků okno drží, liché číslo od 1 do 63 |

## Výstup

| Pole | Typ |
|---|---|
| `changed` | celé číslo |
| `moved` | celé číslo |
| `steps` | seznam záznamů (came, high, left, low, n, value) |

## Složitost

**O(n · w) pro n vzorků a okno šířky w, z toho hledání jen O(n log w)**

Hledání stojí pár porovnání. Víc stojí hodnoty, které se posunou, aby se jedna mezera zavřela a jiná
otevřela, nejvýš šířka okna na krok; počítá je `moved`.

## Cíle učení

- Vysvětlit, proč hodnota, která je úplně mimo, neváží v mediánu víc než ta, která je mimo trochu.
- Říct, jak dlouhý lupanec okno dané šířky odstraní.
- Udržet okno seřazené, zatímco klouže, místo aby se řadilo znovu.

## Časté omyly

- Medián nevyhladí všechno; rampa a hrana jím projdou beze změny.
- Není to filtr s frekvenční charakteristikou; součet dvou signálů nedá součet jejich mediánů.
- Širší okno není vždy lepší; co je kratší než jeho polovina, zmizí, ať to chceme, nebo ne.

## Cvičení

- **one-place-off** · Vezmi hodnotu těsně pod prostředkem okna, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **check-lies** · Odcházející vzorek vzatý o místo později a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/running-median-filter) a spusť požadavek
níže, schod z 1 na 9 s jedním lupancem 30 a jedním -20. Oba zmizí a schod je tam, kde byl. Nastav `width` na
1 a nezmění se vůbec nic.

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

## Co kontroluje nezávislé orákulum

- `middle-of-the-sorted-window`: každá hodnota je prostřední ze svého seřazeného okna a vedle ní stojí nejnižší a nejvyšší
- `one-out-one-in`: každý krok vyndá z okna nejstarší vzorek a vloží nejnovější
- `changes-and-shifts-counted`: changed počítá vzorky, které filtr změnil, moved místa mezi hodnotami, které odešly a přišly

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad celými čísly, který udržuje seřazené okno stejně jako skript, tedy půlením, vyjmutím a vložením, a pro každý signál a každou lichou šířku: že půlení skončí na prvním místě, jehož hodnota není menší než hledaná, že okno zůstává seřazené a drží vždy právě vzorky kolem toho současného, přičemž za okraji se opakuje první a poslední, a že každý krok uvádí hodnotu, která odešla, tu, která přišla, a nejnižší hodnotu, nejvyšší hodnotu a medián tohoto okna; že `changed` počítá vzorky, které se od svého mediánu liší, a `moved` je na každý vzorek nejvýš šířka bez jedné; že okno má jen jeden medián; že výstup leží v každém rozsahu, do kterého padnou všechna místa okna až na nejvýš polovinu, ať je na těch ostatních cokoli, přičemž krajní vzorek se počítá za každé místo, které zaplní; že medián jde s každou rostoucí funkcí a v okně, které jen roste, je to prostřední hodnota; a že běh dá hodnoty každého referenčního případu. Nic nedokazuje, že vzorek vedle lupnutí dostane zpět hodnotu, kterou by měl bez něj, cokoli o hodnotách v plovoucí čárce ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Ať se sedm lidí seřadí podle výšky, a zeptejte se na výšku toho prostředního. Pak postavte nejvyššího na
židli a zeptejte se znovu. To je `outvoted`, které soubor v Leanu dokazuje pro každé okno. Pak ať na židle
vylezou čtyři ze sedmi.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co z okna odešlo a co přišlo, s jeho nejnižší,
nejvyšší a prostřední hodnotou, takže nic nezávisí na barvě. `changed` a `moved` jsou jednotlivé hodnoty,
které čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.running-median-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/running-median-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/running-median-filter?file=algorithms%2Frunning-median-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"samples":[1,2,30,1,2,9,10,-20,9,10],"width":3}' \| just capabilities invoke algoglyph.running-median-filter -` |
| HTTP | `POST /capabilities/algoglyph.running-median-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_running-median-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:19655644519292391c5c2602a41032343b59cd726b2cdc06ea3bb3f98dcd8e08` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/running-median-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:bc6b0fdcdf473651b232b71be3394033dfb49b2473bfd78a498582f2ee2fb939` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
