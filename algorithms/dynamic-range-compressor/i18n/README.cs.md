---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dynamic-range-compressor (i18n/*.md, algorithm.rhai, contract.json), algorithms/dynamic-range-compressor/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dynamic-range-compressor
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Kompresor dynamiky

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor?file=algorithms%2Fdynamic-range-compressor%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Hlasitá místa ztlumená podle pravidla, rychle, když zvuk roste, a pomalu, když slábne.

## Proč na tom záleží

Šepot a výkřik se mohou lišit tisíckrát. Rádio v jedoucím autě má mezi hlukem silnice a mezí svého
reproduktoru místo snad na třicetinásobek. Něco musí oba konce přiblížit, a to tak, aby to nebylo slyšet.

## Jak to funguje

U každého vzorku se přečte úroveň v decibelech. Do prahu `threshold` se neděje nic; nad ním projde z každých `ratio` decibelů jen jeden a zbytek je útlum, o který si úroveň říká. Platný útlum tam neskočí: podíl toho, kde byl, si nechá a zbytek vezme z toho, kde má být. Ten podíl je `attack`, dokud má útlum růst, a `release`, dokud smí klesat, každý od 0 (hned) těsně pod 1 (pomalu); době `t` vzorků odpovídá podíl `exp(-1 / t)`. Vzorek se pak vynásobí ziskem tohoto útlumu. `steps` drží pro každý vzorek jeho úroveň, žádaný útlum, platný útlum a hodnotu, která jde ven.

### Krok za krokem

1. Přečti úroveň vzorku v decibelech.
2. Vezmi její část nad prahem a zjisti, kolik z ní poměr nepropustí.
3. Posuň k tomu platný útlum, o podíl náběhu, má-li růst, jinak o podíl doběhu.
4. Vynásob vzorek ziskem platného útlumu.

```math
r = (L - T) \left( 1 - \frac{1}{R} \right), \qquad h_n = k\,h_{n-1} + (1 - k)\,r_n
```

Nad prahem T si úroveň L žádá útlum r, tedy část nad T bez toho, co poměr R propustí; pod T žádný.
Platný útlum h si nechá podíl k ze sebe, a to podíl náběhu, nebo doběhu, a zbytek vezme z r.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1000.
- threshold je od -80 do 20, ratio od 1 do 100, attack a release od 0 do 0,99999.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `attack` | číslo | `0.5` | od 0, do 0.99999 | podíl útlumu ponechaný od vzorku ke vzorku, když roste, 0 až 0,99999 |
| `ratio` | číslo | `4` | od 1, do 100 | kolik decibelů na vstupu dá nad prahem jeden na výstupu, 1 až 100 |
| `release` | číslo | `0.75` | od 0, do 0.99999 | podíl ponechaný, když klesá, 0 až 0,99999 |
| `samples` | seznam čísel | `[0.1, 0.1, 1, -1, … 9 položek]` | nejvýše 4096 položek | signál, 1 až 4096 hodnot v rozsahu ±1000, kde 1 je 0 dB |
| `threshold` | číslo | `-20` | od -80, do 20 | úroveň, nad kterou se zvuk tlumí, -80 až 20 dB |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (asked, held, level, n, value) |

## Složitost

**O(n) pro n vzorků, v konstantní paměti**

Jeden logaritmus, jedna mocnina a pár součinů na vzorek a jedno zapamatované číslo. Logaritmus a mocnina
jsou ta drahá část, a tak je skutečná zařízení čtou z tabulek.

## Cíle učení

- Přečíst z prahu a poměru, co vyjde pro libovolnou úroveň.
- Říct, co náběh a doběh udělají se začátkem a koncem hlasitého místa.
- Převést dobu v milisekundách na podíl ponechaný od vzorku ke vzorku.

## Časté omyly

- Kompresor nezesiluje tiché zvuky; tlumí hlasité a pevný zisk za ním pak zvedne všechno.
- Doba náběhu není zpoždění, než začne působit; působí hned a do té doby urazí 63 % cesty.
- Poměr čtyři nedělí čtyřmi úroveň, jen její část nad prahem, v decibelech.

## Cvičení

- **paces-swapped** · Prohoď attack a release, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zisk teď rychle pouští a pomalu chytá.
- **check-lies** · Zvedni zisk tam, kde má klesnout, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor) a spusť
požadavek níže: dva tiché vzorky, čtyři hlasité o 20 dB výš a tři tiché. `asked` skočí na 15 dB a zpátky;
`held` jde 7,5, 11,25, 13,125, 14,0625 a pak s každým vzorkem o čtvrtinu klesne. Nastav oba podíly na 0 a
oba sloupce jsou stejné.

```json input
{"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20,"ratio":4,"attack":0.5,"release":0.75}
```

## Co kontroluje nezávislé orákulum

- `reduction-from-the-past`: platný útlum je vážený součet všeho, o co se předtím žádalo
- `gain-of-the-reduction`: každá hodnota je její vzorek ztlumený platným útlumem

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky s úrovněmi v decibelech: o křivce, že úroveň do prahu se netlumí, že nad ním je o jeden poměr víc na vstupu o decibel víc a že hlasitější úroveň nedostane při poměru aspoň jedna tišší výsledek; o smyčce přes vzorky, že se platný útlum pohybuje ke svému cíli a nikdy za něj, není nikdy záporný ani větší než největší požadovaný, že při úrovni, která se nemění, se jeho vzdálenost od cíle s každým vzorkem zmenší na podíl zvolený u prvního vzorku, ten pro růst, nebo ten pro pokles, takže se s podíly pod jednou přiblíží ke křivce, jak blízko si kdo přeje, a že ze dvou signálů nemá ten s vyššími úrovněmi nikdy menší útlum. Pokud zesílení daného útlumu leží od 0 do 1, žádný vzorek nevyjde větší, než přišel, ani s opačným znaménkem. Každý referenční případ má uvedené útlumy. Tichý vzorek po hlasitém je ještě tlumený; co je dokázáno o tichých úrovních, platí pro křivku. Nic nedokazuje logaritmus a mocninu skriptu, vztah dob a podílů ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nejdřív nakreslete křivku, čáru zlomenou na prahu, a nechte třídu odečíst výstup pro deset úrovní. Teprve
pak přidejte čas. Zeptejte se, co je slyšet, když je náběh dlouhý, a co, když je doběh krátký.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s úrovní, žádaným a platným útlumem a hodnotou,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"attack":0.5,"ratio":4,"release":0.75,"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dynamic-range-compressor) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dynamic-range-compressor) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor?file=algorithms%2Fdynamic-range-compressor%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"attack":0.5,"ratio":4,"release":0.75,"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20}' \| just capabilities invoke algoglyph.dynamic-range-compressor -` |
| HTTP | `POST /capabilities/algoglyph.dynamic-range-compressor/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dynamic-range-compressor` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:a066f80792ac7e841a61d1d7b298cfcae8e6e2aa79b3078c0d2ddf171e1046e1` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dynamic-range-compressor/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4872ee605dfe95b2293f5df1b2f6df50b5d34eb8047d196341e921d2c5ddcf82` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
