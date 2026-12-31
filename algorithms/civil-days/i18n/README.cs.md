---
# Derived by `node scripts/i18n.mjs --write` from algorithms/civil-days (i18n/*.md, algorithm.rhai, contract.json), algorithms/civil-days/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: civil-days
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dny z kalendářního data a zpět

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/civil-days?file=algorithms%2Fcivil-days%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Počet dní mezi 1970-01-01 a datem proleptického gregoriánského kalendáře, jen celočíselnou aritmetikou, a datum zpět z tohoto čísla dne (Hinnant, days_from_civil a civil_from_days). Rok se posune tak, aby začínal 1. března, takže přestupný den je posledním dnem svého roku; čas se dělí na éry po 400 letech, každá má přesně 146 097 dní. Každý krok zůstává uvnitř jedné éry: rok éry, den toho roku počítaný od března, den éry.

## Proč na tom záleží

Termín zapsaný jako datum se musí stát číslem, než ho lze porovnat, přičíst k němu nebo podepsat,
a podepsané rozhodnutí přehrané na jiném stroji musí najít tentýž den. Počítat dny od 1970-01-01
rok po roku je pro vzdálené datum pomalé a na přelomu století snadno chybné; kalendář se přesně
opakuje každých 400 let, takže několik celočíselných dělení najde libovolný den bez cyklu a bez
tabulky let. Na tomto převodu běží přísné okamžiky UTC projektu Grand Finale.

## Jak to funguje

Dva řádky `steps` jsou dva směry: `to-days` rozloží datum, `to-date` převede číslo dne zpět na datum, které je opět vstupem.

### Krok za krokem

1. Posuň rok tak, aby začínal 1. března: leden a únor patří k roku předchozímu, takže přestupný den je posledním dnem svého roku.
2. Najdi éru, posunutý rok dělený 400 a zaokrouhlený dolů, a rok éry, 0 až 399.
3. Najdi den březnového roku z pevného posunu měsíce plus den, minus jedna.
4. Najdi den éry: 365 dní za rok, přestupný den každé 4 roky, žádný každých 100.
5. Číslo dne jsou dny všech předchozích ér plus den éry; odečtou se dny od 0000-03-01 do 1970-01-01.
6. Zpět: rozděl číslo dne na éry, ze dne éry odeber přestupné dny éry a vyděl 365, tím dostaneš rok; měsíc pak přečti ze dne roku inverzní přímkou.

```math
t = \left\lfloor \frac{153m + 2}{5} \right\rfloor + d - 1, \qquad u = 365y + \left\lfloor \frac{y}{4} \right\rfloor - \left\lfloor \frac{y}{100} \right\rfloor + t, \qquad N = 146097g + u - 719468
```

S měsícem m počítaným od března jako 0 a dnem d je t den březnového roku. S rokem éry y je u den éry a s
érou g je N číslo dne.

```math
m = \left\lfloor \frac{5t + 2}{153} \right\rfloor
```

Na cestě zpět dá táž přímka, obrácená, měsíc ze dne březnového roku.

## Předpoklady

- year, month a day jsou celá čísla: rok v mezích ±10^6, měsíc od 1 do 12, den od 1 do 31.
- Den ve svém měsíci existuje: 30 dní v dubnu, červnu, září a listopadu, 29 v únoru přestupného roku, jinak 28 v únoru.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `day` | celé číslo | `29` | od 1, do 31 | den v měsíci; v tom měsíci musí existovat |
| `month` | celé číslo | `2` | od 1, do 12 |  |
| `year` | celé číslo | `2000` | od -1000000, do 1000000 | proleptický gregoriánský rok; rok 0 je 1 př. n. l. |

## Výstup

| Pole | Typ |
|---|---|
| `day_of_year` | celé číslo |
| `days` | celé číslo |
| `leap` | ano, nebo ne |
| `steps` | [undefined] |
| `weekday` | celé číslo |

## Složitost

**O(1); pevný počet celočíselných sčítání, násobení a dělení v každém směru**

Oba směry stojí pevnou hrstku sčítání, násobení a dělení, ať je rok jakýkoli: žádný cyklus neběží
přes roky ani měsíce. Cena, kterou čtenář vidí, je počet kroků ve stopě, dva, jeden na každý směr.
Mez roku, milion oběma směry, jen drží každý mezivýsledek hluboko uvnitř 64 bitů.

## Cíle učení

- Posuň rok tak, aby začínal 1. března, takže přestupný den je posledním dnem svého roku a každý měsíc před ním má pevný posun.
- Rozděl čas na éry po 400 letech, každá má přesně 146097 dní, a pracuj jen s rokem a dnem uvnitř jedné éry.
- Převeď číslo dne zpět na datum týmiž částmi v opačném pořadí a uvidíš, že oba směry jsou na každém platném datu navzájem inverzní.

## Časté omyly

- Rok dělitelný 4 je přestupný; 1900 a 2100 nejsou, ze století jen ta dělitelná 400.
- Celočíselné dělení zaokrouhluje dolů; Rhai a C usekávají k nule, takže záporný rok potřebuje před dělením opravit éru.
- Rok 0 neexistuje; v proleptickém gregoriánském kalendáři je to 1 př. n. l., a to přestupný rok.

## Cvičení

- **day-of-year-off-by-one** · Počítej den březnového roku od 1 místo od 0, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každé datum se posune o den později.
- **truncated-era** · Děl 400 vlastním useknutým dělením Rhai, bez opravy pro záporný rok, a převeď datum před rokem 0. Která vlastnost to odmítne?
- **check-lies** · Den roku je opět o jeden posunutý a check() je přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/civil-days), zvol **Krok** a spusť
referenční požadavek níže, 29. února 2000: den 11016, úterý, a cesta zpět dá totéž datum. Pak zkus
1. března 1900, den po 28. únoru ve stoletém roce, a 24. listopadu roku -4713, den 0 juliánského
data, před rokem 0.

```json input
{"year":2000,"month":2,"day":29}
```

## Co kontroluje nezávislé orákulum

- `days-by-year-counting`: číslo dne je součet celých let od roku 0 a celých měsíců, bez 719528 dní před rokem 1970
- `date-back-by-search`: datum, na které stopa převede číslo dne zpět, je vstup, a hledání podle počtu let najde totéž datum
- `weekday-by-zeller`: den v týdnu podle ISO (pondělí 1) je Zellerova kongruence pro dané datum
- `calendar-facts`: leap se řídí gregoriánským pravidlem a day_of_year jsou měsíce před datem plus den
- `steps-replay`: řádky to-days a to-date se dají přehrát dělením se zaokrouhlením dolů, každá hodnota z té předchozí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro svůj model nad celými čísly s dělením zaokrouhleným dolů dokazuje, že civilFromDays obrací daysFromCivil pro každé platné datum každého roku a že daysFromCivil obrací civilFromDays pro každý celočíselný den, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai, který dělí s useknutím a éru opravuje, počítá tento model.

## Poznámky pro výuku

Zeptej se žáků, proč má rok začínat v březnu ještě před jakýmkoli počítáním: nepravidelný měsíc
pak přijde poslední a každý jiný měsíc začíná na pevném posunu. První pokažené cvičení počítá den
březnového roku od 1: každé datum padne o den později a nezávislý součet podle let a měsíců to
jmenuje. Druhé dělí 400 s useknutím a rozbije jen data před rokem 0, proto stojí za to zkoušet
záporný rok. Lean dokazuje obě cesty tam a zpět pro model nad celými čísly; skript kontrolují testy
proti Date z JavaScriptu a orákulum.

## Přístupnost

Stopa jsou dva řádky čísel, jeden na každý směr, a každý jmenuje své části: éru, rok éry, den
březnového roku a den éry. Nic není řečeno jen barvou. Plocha ukazuje éru jako 400 sloupců,
přestupný rok vyšší než ostatní, a březnový rok jako dvanáct sloupců, s vyznačeným rokem a dnem
data; každý krok navíc píše tutéž část jako řádek textu pod obrázkem. Posuvník Krok se ovládá
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"day":29,"month":2,"year":2000}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.civil-days) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/civil-days) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/civil-days?file=algorithms%2Fcivil-days%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"day":29,"month":2,"year":2000}' \| just capabilities invoke algoglyph.civil-days -` |
| HTTP | `POST /capabilities/algoglyph.civil-days/invoke` (`just capabilities http`) |
| MCP | `algoglyph_civil-days` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:c7e63dd04d94671e7b27356131f8a0f6e20df334af2712ffa59ae370b83ac221` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/civil-days/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:0482676f4d30f2ae4126575f806f62ad409c3e9b11ae8a0bb13c89440f7b6e38` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
