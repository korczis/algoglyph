---
# Derived by `node scripts/i18n.mjs --write` from algorithms/connected-components (i18n/*.md, algorithm.rhai, contract.json), algorithms/connected-components/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: connected-components
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Souvislé komponenty

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/connected-components?file=algorithms%2Fconnected-components%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Rozdělí neorientovaný graf na kusy, které spolu nesouvisejí: z každého dosud neoznačeného vrcholu,
vzestupně, prohledá vše, kam se dá dojít, a dá tomu další číslo.

## Proč na tom záleží

Souvisí tu všechno se vším? Síťař se na to ptá u kabelů, biolog u sítě proteinů, grafický program u
bodů jednoho tvaru a vyšetřovatel u lidí se společnou adresou. Odpověď rozdělí graf na kusy: uvnitř
kusu se dá z každého vrcholu dojít do každého jiného a mezi dvěma kusy nevede žádná cesta.

[weapon](https://github.com/korczis/weapon) se ho ptá, kteří hostitelé při skenu sítě odpověděli
stejně: vrcholem je hostitel i to, co má s jinými společné, a kusy odpovědi jsou skupiny. Na co
weapon spoléhá, říká [ARCHITECTURE.md](https://github.com/korczis/algoglyph/blob/main/docs/ARCHITECTURE.md#runtime-capabilities); přečti si
to, než změníš požadavek, odpověď nebo meze.

## Jak to funguje

Každé hledání vezme vrchol ze zásobníku, označí jeho neoznačené sousedy a položí je na zásobník,
hrany každého vrcholu v pořadí, v jakém jsou vypsané, takže se každý vrchol označí jednou a každá
hrana prozkoumá z obou konců. `comp` je číslo kusu u každého vrcholu, 0 pro kus s vrcholem 0 a dál
podle toho, v jakém pořadí se na kusy narazilo; `sizes` je počet vrcholů každého kusu a `largest`
největší z nich. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: nový kus u
svého prvního vrcholu (`seed`), vrchol vzatý ze zásobníku (`take`) nebo soused, který dostal číslo
(`label`), s vrcholem, odkud přišlo, v poli `other`.

### Krok za krokem

1. Vezmi nejmenší vrchol bez čísla a dej mu další číslo.
2. Polož ho na zásobník.
3. Vezmi vrchol ze zásobníku a projdi jeho hrany.
4. Soused bez čísla dostane totéž číslo a jde na zásobník.
5. Když je zásobník prázdný, je kus hotový: zapiš jeho velikost.

Opakuj od kroku 1, dokud nemá číslo každý vrchol.

## Předpoklady

- vertices je celé číslo od 1 do 400 a edges je seznam nejvýše 4000 neorientovaných hran [odkud, kam] mezi vrcholy 0 až vertices − 1; smyčky a opakované hrany jsou povolené a třetí číslo v hraně se nečte.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 položek]` | nejvýše 4000 položek | neorientované hrany [odkud, kam] |
| `vertices` | celé číslo | `10` | od 1, do 400 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `comp` | seznam celých čísel |
| `count` | celé číslo |
| `events` | seznam záznamů (event, label, other, vertex) |
| `largest` | celé číslo |
| `scans` | celé číslo |
| `sizes` | seznam celých čísel |

## Složitost

**O(V + E), tedy lineárně v počtu vrcholů a hran**

Každý vrchol dostane číslo jednou a jednou se dostane na zásobník a na každou hranu se hledání
podívá z obou konců, takže `scans` je na každém vstupu dvojnásobek počtu hran, za každou smyčku o
jednu méně. Počet ani tvar kusů na tom nic nemění: graf z jednoho kusu stojí stejně jako stejný
počet hran ve stovce kusů.

## Cíle učení

- Označ každý vrchol komponentou, kam se z něj dá dojít: jedno prohledávání do hloubky z každého dosud neoznačeného vrcholu, každá komponenta vlastní barvou.
- Porovnej vstup s oddělenými ostrovy, který má několik komponent už z konstrukce, s náhodným řídkým vstupem, kde bývá jedna velká a několik malých, a se souvislými vstupy, geometrickým a mřížkou.
- Zvyšuj počet hran na vrchol u náhodného vstupu a sleduj, jak se mnoho malých komponent slije v jednu velkou.

## Časté omyly

- Čísla závisí na pořadí, v jakém jsou hrany vypsané; závisí na něm jen záznam, protože kus dostává číslo podle svého nejmenšího vrcholu.
- Jedno hledání najde všechny kusy; hledání se zastaví na hranici svého kusu a každý další kus potřebuje nový start.

## Cvičení

- **label-from-the-last** · Hledej neoznačené vrcholy od posledního dolů. Každý kus dostane pořád jedno vlastní číslo, takže kusy jsou správně, ale jsou očíslované v jiném pořadí; přečti, které vlastnosti to říkají.
- **one-way-edges** · Dovol jít po každé hraně jen od jejího prvního vrcholu ke druhému. Vrchol 0 se pak nedostane k vrcholu 1, i když je spojuje hrana; orákulum jmenuje dva spojené vrcholy s různými čísly.
- **forget-to-count** · Nepočítej vrchol, když dostane číslo. Čísla zůstanou správně a každý kus o sobě tvrdí, že má jediný vrchol.
- **check-lies** · Znovu jednosměrné hrany, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf: sedm vrcholů, dvojice a jeden osamělý vrchol.
2. Přidej hranu `[6, 7]`. Ze dvou kusů je jeden a další čísla se posunou o jedno dolů.
3. Přidej hranu uvnitř kusu: žádné číslo se nezmění, jen `scans` vzroste o dvě.
4. Přeházej hrany. Záznam se změní, čísla ne.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `one-label-per-piece`: dva vrcholy mají stejné číslo právě tehdy, když je spojuje procházka po hranách
- `labels-in-order-met`: čísla jdou od 0 v pořadí, v jakém přicházejí nejmenší vrcholy kusů
- `component-counts-recount`: počet kusů, velikost každého, největší z nich a počet prozkoumaných hran se rovnají nezávislému přepočtu
- `component-trace-replays`: události jsou dokumentované hledání krok po kroku: nový kus, vrchol vzatý ze zásobníku, označený soused

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že být
spojen procházkou je ekvivalence, že číslování stejné na obou koncích každé hrany je stejné podél
každé procházky, takže vrcholy s různými čísly leží v různých kusech, a že čísla referenčního
požadavku takové číslování tvoří. Nedokazuje, že se počet čísel rovná počtu kusů. Nic nedokazuje, že
algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým orákulem, referenčními
případy a pokaženými variantami.

## Poznámky pro výuku

Nech třídu najít kusy dvěma způsoby a porovnejte je. Napoprvé se všichni rozlévají ze startu ven,
jako to dělá skript. Napodruhé každý vrchol zvedne své vlastní číslo a stále je nahrazuje nejmenším
číslem mezi sousedy, dokud se něco mění; tak skript posuzuje orákulum. Oba způsoby nemají společný
jediný krok a končí stejnými kusy, protože oba jen předávají něco po hraně, a kde není procházka,
tam nic neprojde.

## Přístupnost

Obrázek říká svůj stav textem: kolik vrcholů má číslo, na kolik kusů se narazilo a kolik vrcholů
čeká na zásobníku. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen barvou, a každá
událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá
šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"vertices":10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.connected-components) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/connected-components) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/connected-components?file=algorithms%2Fconnected-components%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"vertices":10}' \| just capabilities invoke algoglyph.connected-components -` |
| HTTP | `POST /capabilities/algoglyph.connected-components/invoke` (`just capabilities http`) |
| MCP | `algoglyph_connected-components` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:6afb753b4bd4f1510120b544f15c8c405a9f788fd1abd65079c3087cbeca8946` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/connected-components/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a6503d48f97f1897f64c25099bd076d2a1c15defddbfdda80bc8ad8b75fb1f8b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
