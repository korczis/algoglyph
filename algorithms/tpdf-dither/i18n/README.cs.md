---
# Derived by `node scripts/i18n.mjs --write` from algorithms/tpdf-dither (i18n/*.md, algorithm.rhai, contract.json), algorithms/tpdf-dither/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: tpdf-dither
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Trojúhelníkový dither (TPDF)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/tpdf-dither?file=algorithms%2Ftpdf-dither%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Šum přidaný před zaokrouhlením, aby se chyba neřídila signálem: ani její průměr, ani její výkon.

## Proč na tom záleží

Zvuk se zaokrouhlí na celé kroky a co je nižší než půl kroku, je ztracené. Přidej předtím správný šum a zůstane to
tam, v šumění, které o zvuku už nic neví.

## Jak to funguje

Zaokrouhlení na celé kroky nechá chybu, která závisí na tom, kde vzorek mezi dvěma kroky leží. Tichý tón vyjde pokřivený, nebo vůbec. Pomůže přidat nejdřív trochu šumu. Na každý vzorek jsou dvě čísla z `uniforms`. S `kind` "even" je šum první z nich bez poloviny, široký jeden krok. S "triangle" je to součet obou bez jedné, široký dva kroky a nejčastěji blízko nuly: jeho hustota je trojúhelník, odtud jméno TPDF. S "none" se nepřidá nic. `steps` drží šum v krocích, úroveň `level`, na kterou se zaokrouhlilo, přičemž polovina jde nahoru, její hodnotu `value` a chybu `error`, což je hodnota bez vzorku, jak přišel. `mean` je průměr chyb a `power` průměr jejich čtverců.

### Krok za krokem

1. Vylosuj dvě náhodná čísla od nuly do jedné.
2. Sečti je a jednu odečti: šum od kroku dolů po krok nahoru, nejčastěji blízko nuly.
3. Přidej šum ke vzorku počítanému v krocích.
4. Zaokrouhli na nejbližší úroveň.

```math
d = u_1 + u_2 - 1, \qquad y = \Delta \left\lfloor \frac{x}{\Delta} + d + \frac{1}{2} \right\rfloor
```

Šum d je součet dvou náhodných čísel minus jedna. Vzorek x se počítá v krocích velikosti Δ, dostane šum
a jde na nejbližší úroveň.

## Předpoklady

- step je číslo od 1e-9 do 1e6 a kind je none, even nebo triangle.
- samples je 1 až 4096 čísel, žádné dál než milion kroků.
- uniforms má pro každý vzorek dvě čísla od 0 do necelé 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `kind` | text | `"triangle"` |  | co se přidá před zaokrouhlením: none, even nebo triangle |
| `samples` | seznam čísel | `[0.25, 0.25, 0.25, 0.25]` | nejvýše 4096 položek | signál, 1 až 4096 hodnot, žádná dál než milion kroků |
| `step` | číslo | `1` |  | výška jednoho kroku, od 1e-9 do 1e6 |
| `uniforms` | seznam čísel | `[0.875, 0.625, 0.25, 0.5, … 8 položek]` | nejvýše 8192 položek | dvě čísla od 0 do necelé 1 na každý vzorek |

## Výstup

| Pole | Typ |
|---|---|
| `mean` | číslo |
| `power` | číslo |
| `steps` | seznam záznamů (dither, error, level, n, value) |

## Složitost

**O(1) na každý vzorek**

Dvě náhodná čísla, součet a jedno zaokrouhlení na vzorek a vůbec žádná paměť. Nejdražší jsou ta náhodná čísla.

## Cíle učení

- Vysvětlit, proč se chyba prostého zaokrouhlení řídí signálem.
- Říct, co rovnoměrný dither napraví a co nechá.
- Říct, co trojúhelníkový dither stojí na výkonu a co se za to získá.

## Časté omyly

- Dither chybu neschovává pod šum; mění chybu samu, takže v jejím průměru nezbude ze signálu nic.
- Chyba není na signálu nezávislá ve všem; nezávislý je jen její průměr a výkon.
- Šum se musí přidat před zaokrouhlením; přidaný až po něm nenapraví nic.

## Cvičení

- **one-number** · Udělej trojúhelníkový šum z jednoho čísla vzatého dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Šum je stejně široký jako předtím, ale trojúhelník už to není.
- **check-lies** · Zaokrouhluj dolů místo na nejbližší úroveň a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/tpdf-dither) a spusť požadavek níže: čtvrtina
kroku, čtyřikrát, se čtyřmi rovnoměrně rozloženými čísly. Jeden ze čtyř jde nahoru, takže průměr sedí. Nastav
`kind` na none a všechny čtyři jdou dolů.

```json input
{"samples":[0.25,0.25,0.25,0.25],"step":1,"kind":"even","uniforms":[0.125,0,0.375,0,0.625,0,0.875,0]}
```

## Co kontroluje nezávislé orákulum

- `noise-from-its-numbers`: každý vzorek má šum, který dávají jeho dvě čísla a druh ditheru
- `nearest-level`: žádná úroveň neleží vzorku se šumem blíž než ta zvolená, uprostřed mezi dvěma je to ta horní a hodnota i chyba k ní patří
- `errors-averaged`: mean je průměr chyb a power průměr jejich čtverců

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model celého běhu nad zlomky, že každý vzorek dostane úroveň, která je od něj i s jeho šumem nejvýš půl kroku, uprostřed tu horní; že bez ditheru má vzorek do půl kroku od nuly za chybu sám sebe s opačným znaménkem; a pro náhodná čísla rozložená rovnoměrně do středů stejných dílů kroku a vzorek kdekoli, že s rovnoměrným ditherem je průměrná chyba menší než jeden díl, kdežto výkon se řídí vzorkem; že s trojúhelníkovým ditherem nad lichým počtem m dílů je průměrná chyba nejvýš půl dílu a výkon leží mezi čtvrtinou čtverce kroku a čtvrtinou bez 1/(4 m²); a že každý referenční případ má uvedené úrovně a oba průměry. Nic nedokazuje přechod od rovnoměrně rozložených čísel k náhodným, že se vyšší mocniny chyby signálem řídí dál, cokoli o zaokrouhlování desetinných čísel ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Na dvou kostkách padne nejčastěji sedm a málokdy dvě nebo dvanáct; to je ten trojúhelník. Ať třída zaokrouhlí 2,3
na celá čísla, každý po přičtení vlastního čísla z klobouku od minus poloviny do poloviny. Průměr třídy vyjde
blízko 2,3, i když to nikdo nenapsal.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se šumem, úrovní, hodnotou a chybou, takže nic nezávisí na
barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"kind":"triangle","samples":[0.25,0.25,0.25,0.25],"step":1,"uniforms":[0.875,0.625,0.25,0.5,0.5,0.625,0.125,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.tpdf-dither) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/tpdf-dither) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/tpdf-dither?file=algorithms%2Ftpdf-dither%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"kind":"triangle","samples":[0.25,0.25,0.25,0.25],"step":1,"uniforms":[0.875,0.625,0.25,0.5,0.5,0.625,0.125,0]}' \| just capabilities invoke algoglyph.tpdf-dither -` |
| HTTP | `POST /capabilities/algoglyph.tpdf-dither/invoke` (`just capabilities http`) |
| MCP | `algoglyph_tpdf-dither` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:5fcf92412320ef53426e64c3416cc2dfa499a6f090db2b10c36662019cc4d9cf` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/tpdf-dither/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2d39b1610ad5be149cc1e8cae1181806da6cfdf62b354ccc577fdeeb7e3cfc1e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
