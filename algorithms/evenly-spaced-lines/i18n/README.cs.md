---
# Derived by `node scripts/i18n.mjs --write` from algorithms/evenly-spaced-lines (i18n/*.md, algorithm.rhai, contract.json), algorithms/evenly-spaced-lines/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: evenly-spaced-lines
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Pravidelně rozmístěné čáry

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines?file=algorithms%2Fevenly-spaced-lines%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejplnější řada pravidelně rozmístěných čar, kterou hledání najde mezi čarami spektra, nebo žádná.

## Proč na tom záleží

Zapoj levnou nabíječku a tiché rádiové pásmo se zaplní nosnými, které nic neříkají. Každá zvlášť by mohla
být stanice. Dohromady se prozradí: zdroj spíná a vypíná asi stotisíckrát za sekundu a každý násobek
toho kmitočtu dopadne do spektra, takže čáry stojí pravidelně. Přijímač, který tu řadu vidí, umí potíž
pojmenovat a nemusí se zastavovat u každé její čáry.

## Jak to funguje

`lines` jsou místa úzkých, stálých čar v celých hertzech od nejnižší. Dvě z nich a počet kroků mezi nimi navrhnou rozestup. Kde čáry od jedné ke druhé obsadí dost jeho míst, dá přímka proložená všemi čarami na místech nový začátek a rozestup, metodou nejmenších čtverců a v celých hertzech, a druhá přímka, už bez cizích čar z prvního kola, ty konečné. Místo je obsazené, když do `tolerance` od něj stojí čára, a z několika čar na jednom místě se počítá jen nejbližší, ze dvou stejně blízkých ta nižší. Čáry na obsazených místech jsou řada, bez těch daleko na kraji, kvůli nimž by zůstalo příliš mnoho míst prázdných. Řada obsadí od prvního místa do posledního čtyři z každých pěti a celkem aspoň pět, a víc, když je víc čar v záběru: jejich šestinu a čtyři. Kde jsou místa blíž než dvacet tolerancí, potřebuje o jedno víc a nikdy ne méně než sedm. Čáry, které od první čáry řady dál drží některý z rastrů v `rasters`, jsou kanály, a ne řada. Z nalezených řad zůstane ta s nejvíc čarami a ze dvou stejně plných ta širší; dvě čáry, mezi kterými jich je méně, než má nejlepší řada, se přeskočí. `spacing` je krok řady, nebo 0; `start` její první místo; `at` její čáry, na každém místě jedna; `places` počet míst od prvního obsazeného do posledního. `steps` drží každou řadu, která byla zatím nejlepší, se dvěma čarami, které ji navrhly.

### Krok za krokem

1. Vezmi dvě z `lines` a počet kroků mezi nimi; tím máš odhad, kde jsou všechna místa.
2. Spočítej místa, která čáry od jedné ke druhé obsadí; je-li jich málo, odhad zahoď.
3. Všemi čarami na místech prolož přímku, která dá nový začátek a rozestup, a udělej to ještě jednou.
4. Z čar do `tolerance` od místa nech tu nejbližší, na každém místě jednu, bez těch daleko na kraji, a zeptej se,
   jestli jsou řada: dost obsazených míst, čtyři z pěti od prvního do posledního a žádný rastr kanálů.
5. Ze dvou řad nech tu s víc čarami a ze dvou stejně plných tu širší: `spacing`, `start`, `at`, `places`.

## Předpoklady

- lines obsahuje nejvýš 42 celých čísel od -1e10 do 1e10, žádné z nich -0, každé větší než předchozí.
- tolerance je celé číslo od 1 do 1000000.
- rasters obsahuje nejvýš 8 celých čísel, každé aspoň čtyři tolerance a nejvýš 1e10.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `lines` | seznam celých čísel | `[149995300, 150002700, 150098800, 150190200, … 12 položek]` | nejvýše 42 položek | kde čáry stojí, v celých hertzech do ±1e10, od nejnižší, nejvýš 42 |
| `rasters` | seznam celých čísel | `[12500, 25000, 100000]` | nejvýše 8 položek | rozestupy kanálů, které řadu netvoří, v celých hertzech, každý aspoň čtyři tolerance |
| `tolerance` | celé číslo | `2930` | od 1, do 1000000 | jak daleko od svého místa smí čára stát, v celých hertzech, 1 až 1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `at` | seznam celých čísel |
| `places` | celé číslo |
| `spacing` | celé číslo |
| `start` | celé číslo |
| `steps` | seznam záznamů (at, from, spacing, start, to) |

## Složitost

**Nejvýš O(n⁴) porovnání čáry s místem pro n čar; 42 náhodných čar potřebuje asi 2 miliony kroků skriptu**

Každé dvě čáry se zkusí s každým počtem kroků, při kterém zůstane dost míst obsazených, a každý odhad
projde čáry mezi nimi. V nejhorším případě je to čtvrtá mocnina počtu čar. Většina odhadů skončí po několika
čarách, takže 42 náhodných čar stojí asi dva miliony kroků skriptu. Nejdražší požadavek, který cílené
hledání našlo, stojí asi 3,5 milionu a stránka jich dovolí pět.

## Cíle učení

- Vysvětlit, proč dvě čáry a počet kroků mezi nimi stačí k návrhu celé řady.
- Posoudit, kolik míst musí řada obsadit, když je víc čar v záběru, a proč ten počet určuje náhoda.
- Pojmenovat, co samotný pravidelný rozestup nepozná, třeba kanály od rušení.

## Časté omyly

- Pravidelná řada není důkaz napájecího zdroje; stanice na rastru kanálů stojí stejně pravidelně.
- Nejmenší mezera mezi dvěma čarami není rozestup; cizí čára mezi dvěma místy udělá menší.
- Nejplnější řada, na kterou hledání narazí, nemusí být nejplnější možná; hledání bere jen to, co navrhnou dvě čáry.

## Cvičení

- **five-are-always-enough** · Nech stačit pět čar, ať je jich v záběru kolik chce, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Šest z těchto patnácti čar stojí zhruba po 100 kHz; mezi tolika čarami se to stane náhodou.
- **check-lies** · Odpověď rozbitá tak, že rozestup je o hertz větší, a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines) a spusť požadavek
níže. Pět čar stojí na šesti místech po 96 kHz; páté místo je prázdné. Vyndej ze seznamu 288000 a spusť
znovu: zbudou čtyři čáry a neoznačí se nic. Vrať ji a přidej 12000 do `rasters`: každá čára je teď kanálem
toho rastru a řada zase není žádná. Vyprázdni `rasters`, vyndej znovu 288000 a přidej místo ní 95000: čar je
pět, dvě z nich na jednom místě, a to jsou pořád jen čtyři místa.

Druhá zkouška je obraz stránky: cizí čáry v něm mohou výsledek ohnout. S výchozím nastavením je nalezený rozestup
do půl kilohertzu od vyslaného u 397 ze semínek 1 až 400 a u zbylých tří nejvýš 0,7 kHz vedle.

```json input
{"lines":[0,96000,192000,288000,480000],"tolerance":3000,"rasters":[]}
```

## Co kontroluje nezávislé orákulum

- `given-lines-near-even-places`: at obsahuje zadané čáry v jejich pořadí, každou nejbližší k vlastnímu místu a nejvýš toleranci od něj; místa jdou od start po jednom rozestupu
- `enough-lines-few-gaps-no-channels`: řada obsadí tolik míst, kolik jich mezi tolika čarami potřebuje, čtyři z každých pěti od prvního do posledního, a nedrží žádný rastr
- `best-row-of-the-search`: spacing, start a at patří řadě s nejvíc čarami, a ze dvou stejně plných té širší, mezi všemi, které dvě čáry navrhnou
- `each-step-a-better-row`: steps obsahuje každou řadu, která byla zatím nejlepší, se dvěma čarami, které ji navrhly

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model hledání nad celými čísly, že čáry řady stojí na místech, která jsou všechna různá a každé další je za předchozím, že jich je tolik, kolik řada s takovým rozestupem mezi tolika čarami potřebuje, a obsadí čtyři místa z každých pěti od prvního do posledního, že jsou to zadané čáry ve svém pořadí a každá do tolerance od vlastního místa, že rozestup má aspoň tři tolerance a řada nedrží žádný rastr, že ze zadaných čar do tolerance od některého místa řady je označená ta nejbližší, ze dvou stejně blízkých ta nižší, že méně než pět čar, v záběru nebo po druhé přímce, nedá nic a víc čar v záběru nikdy nežádá méně, že čáry na jmenovaném rastru, každá do poloviny tolerance, se nikdy neoznačí, že přeskočit to, co už se zkusilo, odpověď nezmění a každý krok je lepší než předchozí, že čáry přesně na místech vzdálených aspoň devět tolerancí, čtyři z pěti obsazená, dost na řadu a na žádném jmenovaném rastru, se označí všechny, když v záběru nic jiného není, a je-li čára na každém místě, pak s vlastním rozestupem, nebo s takovým, který se přes celou řadu liší nejvýš o dvě tolerance, že přijímač posunutý všude o totéž najde tutéž řadu a že každý referenční případ má uvedený rozestup, začátek, místa a čáry. Nic nedokazuje, že řada je nejplnější možná, že přímka má nejmenší čtverce ze všech, že se najde každá řada, jejíž čáry stojí do tolerance od nějakých pravidelných míst, že kroky obsahují každou řadu, která byla zatím nejlepší, že se řada mezi cizími čarami nebo mimo svá místa najde i jinde než v těchto případech, jak zřídka řadu vytvoří náhoda, že se čísla vejdou do 64 bitů skriptu nebo do čísla s plovoucí čárkou v kresbě, ani to, že skript v Rhai, jádro v Rustu nebo kresba počítá tento model.

## Poznámky pro výuku

Napiš na tabuli osm čar zdroje a mezi ně čtyři cizí a zeptej se na rozestup. Většina zkusí nejdřív nejmenší
mezeru a ta je špatně. Pak se zeptej, kolik čar by je přesvědčilo, a nech je hledat pravidelné mezi dvanácti
náhodnými čísly. Právě to dělá první rozbité cvičení. Řekni nahlas, že důkaz mluví o tom, co se označí,
a že to, jak zřídka to udělá náhoda, je spočítané, a ne dokázané.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na nalezenou řadu, se dvěma čarami, které ji navrhly,
rozestupem, prvním místem a čarami. V kresbě jsou čáry řady delší než ostatní, takže nic nezávisí jen na barvě. Posuvník
kroků prochází řady šipkami a každá má větu, kterou čtečka obrazovky přečte.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"lines":[149995300,150002700,150098800,150190200,150286300,150384800,150440800,150480900,150565400,150577000,150673000,150681000],"rasters":[12500,25000,100000],"tolerance":2930}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.evenly-spaced-lines) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/evenly-spaced-lines) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/evenly-spaced-lines?file=algorithms%2Fevenly-spaced-lines%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"lines":[149995300,150002700,150098800,150190200,150286300,150384800,150440800,150480900,150565400,150577000,150673000,150681000],"rasters":[12500,25000,100000],"tolerance":2930}' \| just capabilities invoke algoglyph.evenly-spaced-lines -` |
| HTTP | `POST /capabilities/algoglyph.evenly-spaced-lines/invoke` (`just capabilities http`) |
| MCP | `algoglyph_evenly-spaced-lines` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:87b10eacf1fcbccc60f557bb485a61f5d1a9269294bb28bd5085ce50683ec7ed` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/evenly-spaced-lines/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:589fdf59e6f533a546bcfbea38158b4c73b66f4f2a3db30a4d2e2951f8b605d6` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
