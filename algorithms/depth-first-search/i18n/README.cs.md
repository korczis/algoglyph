---
# Derived by `node scripts/i18n.mjs --write` from algorithms/depth-first-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/depth-first-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: depth-first-search
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Prohledávání do hloubky

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/depth-first-search?file=algorithms%2Fdepth-first-search%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Projde graf tak hluboko, jak to jde, než se začne vracet: vstoupí do vrcholu, jde po jeho první
hraně do vrcholu, kde ještě nebyl, a vrací se, teprve když vrcholu žádná hrana nezbývá. Začíná ve
`start`, potom ve všech dosud nenavštívených vrcholech vzestupně, takže výsledkem je les.

## Proč na tom záleží

Hledat cestu z bludiště s jednou rukou na zdi je prohledávání do hloubky: jdi dál, dokud to jde, a
vrať se až ve slepé uličce. Stejná procházka řekne překladači, zda se moduly neimportují v kruhu,
seřadí úkoly podle závislostí a je první polovinou algoritmů pro mosty, artikulační body i silně
souvislé komponenty. Užitečné na ní není ani tak pořadí návštěv jako dva časy, které po sobě u
každého vrcholu nechá.

## Jak to funguje

Zásobník dvojic (vrchol, další hrana) jde přesně tak, jak by šla rekurzivní verze, hrany každého
vrcholu v pořadí, v jakém jsou vypsané. `pre` je čas vstupu do vrcholu a `post` čas jeho dokončení,
obojí počítané od 0; `parent` je vrchol, ze kterého se vstoupilo, −1 u kořene stromu. Hrana k
vrcholu, který je ještě na zásobníku, uzavírá cyklus: je to zpětná hrana a `back` je počítá. Když je
`directed` false, dá se po každé hraně jít oběma směry a hranou, kterou se do vrcholu vstoupilo, se
zpět nejde. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: vrchol, do kterého
se vstoupilo nebo který se dokončil, s rodičem v poli `other`, nebo zpětná hrana s otevřeným
vrcholem, ke kterému vede; `depth` říká, kolik vrcholů je nad ním otevřených.

### Krok za krokem

1. Vstup do startu: dej mu další čas vstupu a polož ho na zásobník.
2. Podívej se na další nepoužitou hranu vrcholu na vrcholu zásobníku.
3. Vede k vrcholu, kam se ještě nevstoupilo: vstup do něj a pokračuj odtud.
4. Vede k vrcholu, který je ještě na zásobníku: je to zpětná hrana a uzavírá cyklus.
5. Vede k dokončenému vrcholu: přejdi na další hranu.
6. Žádná hrana nezbývá: dokonči vrchol, dej mu další čas dokončení a odeber ho ze zásobníku.

Když je zásobník prázdný, začni nový strom v nejmenším vrcholu, kam se ještě nevstoupilo.

## Předpoklady

- vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1, directed je true nebo false a edges je seznam nejvýše 3000 hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované hrany jsou povolené a třetí číslo v hraně se nečte.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `directed` | ano, nebo ne | `true` |  |  |
| `edges` | [array] | `[[0,1], [0,2], [1,3], [3,0], … 10 položek]` | nejvýše 3000 položek | hrany [odkud, kam]; oběma směry, když graf není orientovaný |
| `start` | celé číslo | `0` | od 0, do 299 | vrchol, ze kterého roste první strom |
| `vertices` | celé číslo | `8` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `back` | celé číslo |
| `events` | seznam záznamů (depth, event, other, vertex) |
| `parent` | seznam celých čísel |
| `post` | seznam celých čísel |
| `pre` | seznam celých čísel |
| `scans` | celé číslo |
| `trees` | celé číslo |

## Složitost

**O(V + E), tedy lineárně v počtu vrcholů a hran**

Do každého vrcholu se jednou vstoupí a jednou se dokončí a na každou hranu se hledání podívá jednou
z každého konce, odkud se po ní dá jít: v orientovaném grafu jednou, v neorientovaném dvakrát, bez
cesty zpět po hranách stromu. Tento počet hlásí `scans`, takže dvojnásobek hran znamená dvojnásobek
práce, zatímco počet možných cest, který může být exponenciální, nehraje roli. Na zásobníku nikdy
není víc než V vrcholů.

## Cíle učení

- Sleduj, jak vrchol při vstupu zešedne a po vyčerpání svých hran zčerná a jak zásobník roste do hloubky, než se hledání začne vracet.
- Rozliš hrany stromu od zpětných hran, z nichž každá vede z vrcholu k předkovi, který je ještě na zásobníku, a všimni si, že každá zpětná hrana uzavírá cyklus.
- Spočítej stromy lesa, který dá nesouvislý nebo orientovaný vstup, když hledání znovu začíná z nejmenšího dosud nenavštíveného vrcholu.
- Porovnej hloubku zásobníku na mřížce s čelem prohledávání do šířky na stejném vstupu.

## Časté omyly

- Samotné časy vstupu řeknou, které hrany jsou zpětné; hrana k dříve navštívenému vrcholu ale může vést k už dokončenému a cyklus uzavírá jen hrana k vrcholu, který je ještě otevřený.
- Graf má jediný les prohledávání do hloubky; časy i rodiče závisí na startu a na pořadí, v jakém jsou hrany každého vrcholu vypsané.

## Cvičení

- **another-valid-search** · Začínej další stromy od posledního vrcholu dolů místo od 0 nahoru. Výsledek je pořád les prohledávání do hloubky, takže se intervaly vnořují a žádná hrana není vynechaná, ale není to dokumentované hledání; přečti, které vlastnosti to říkají.
- **every-old-vertex-is-back** · Prohlas za zpětnou každou hranu k vrcholu, do kterého se už vstoupilo, ať je ještě otevřený, nebo už dokončený. Najdi v referenčním grafu hranu, která se teď počítá, a přitom žádný cyklus neuzavírá.
- **skip-the-first-edge** · Ať každý kořen zapomene na svou první hranu. Do vrcholu, na který kořen ukazuje, se pak vstoupí až po dokončení kořene, a to žádné prohledávání do hloubky nedovolí; orákulum tu hranu jmenuje.
- **check-lies** · Znovu zapomenutá první hrana, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a krokuj k první zpětné hraně: vrchol, ke kterému vede, je ještě otevřený.
2. Porovnej časy vstupu a dokončení rodiče a potomka: interval potomka leží uvnitř intervalu rodiče.
3. Nastav `directed` na false. Zpětných hran je teď tolik, kolik je všech hran bez hran stromů.
4. Změň `start` na 7 a sleduj, jak jeden strom pokryje vrcholy, ke kterým 7 vede.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `forest-of-real-edges`: pre i post číslují vrcholy od 0; každého rodiče spojuje s potomkem hrana grafu a jeho interval obsahuje interval potomka; do startu se vstoupí jako do prvního
- `no-edge-was-skipped`: žádná hrana nevede z vrcholu do jiného, do kterého se vstoupilo až po jeho dokončení: prohledávání do hloubky by po ní šlo
- `times-match-documented-search`: z mnoha prohledávání téhož grafu to dokumentované: ze startu, potom od vrcholu 0 nahoru, hrany v pořadí vstupu
- `dfs-counts-recount`: počty zpětných hran, stromů a prozkoumaných hran se rovnají nezávislému přepočtu
- `dfs-trace-replays`: události jsou dokumentované hledání krok po kroku: vstup do každého vrcholu, jeho dokončení a každá zpětná hrana ve chvíli, kdy se na ni narazí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
když každá hrana vede k dříve dokončenému vrcholu, žádná orientovaná procházka se nevrátí na
začátek, takže hledání bez zpětné hrany ukázalo, že graf nemá cyklus, a že vnoření intervalů je
částečné uspořádání. Nedokazuje opačný směr ani nic o neorientovaných grafech a o počtech. Nic
nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým orákulem,
referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Ptej se na časy dřív než na kód. Dej třídě graf s časy vstupu a dokončení a nech ji najít zpětné
hrany: hrana je zpětná právě tehdy, když interval jejího vzdáleného konce obsahuje interval
blízkého. Pak se zeptej, jak by vypadala hrana k vrcholu, do kterého se vstoupilo až po dokončení
blízkého konce, a proč ji žádné prohledávání do hloubky nemůže nechat ležet. Právě tenhle chybějící
druh hrany je celý důkaz, že hledání bez zpětné hrany ukázalo graf bez cyklu.

## Přístupnost

Obrázek říká svůj stav textem: kolik vrcholů je otevřených, kolik dokončených a kolik zpětných hran
se našlo. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen barvou, a každá událost má
popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"directed":true,"edges":[[0,1],[0,2],[1,3],[3,0],[2,3],[3,4],[4,5],[5,6],[6,4],[7,5]],"start":0,"vertices":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.depth-first-search) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/depth-first-search) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/depth-first-search?file=algorithms%2Fdepth-first-search%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"directed":true,"edges":[[0,1],[0,2],[1,3],[3,0],[2,3],[3,4],[4,5],[5,6],[6,4],[7,5]],"start":0,"vertices":8}' \| just capabilities invoke algoglyph.depth-first-search -` |
| HTTP | `POST /capabilities/algoglyph.depth-first-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_depth-first-search` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:08debfb9068b347914f848a0d56c10e0237fb06ecdeeaca6ab620fa6e849d4d1` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/depth-first-search/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:99313f03257b6c935669d150b873be1601b3684b59ac0e2f62e0cac078585ab6` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
