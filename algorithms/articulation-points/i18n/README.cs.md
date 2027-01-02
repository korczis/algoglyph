---
# Derived by `node scripts/i18n.mjs --write` from algorithms/articulation-points (i18n/*.md, algorithm.rhai, contract.json), algorithms/articulation-points/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: articulation-points
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Artikulační body

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/articulation-points?file=algorithms%2Farticulation-points%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde vrcholy neorientovaného grafu, jejichž odebráním se jejich kus rozpadne na dva, a dvojitě
souvislé bloky mezi nimi: jedno prohledávání do hloubky s low-pointy, ze `start` a potom z každého
dosud nenavštíveného vrcholu.

## Proč na tom záleží

Který jediný směrovač při poruše odřízne část sítě? Který člověk je posledním poutem mezi dvěma
týmy? Takový vrchol je artikulační bod. Mezi nimi zůstávají bloky, části, které přežijí ztrátu
kteréhokoli jednoho vrcholu, a kdo zná obojí, ví, kde se druhé spojení vyplatí.

## Jak to funguje

Vrchol u, který není kořen, odděluje podstrom svého potomka v, když žádná zpětná hrana z toho
podstromu nestoupá nad u, tedy `low[v] >= disc[u]`; kořen odděluje, když má ve stromu dva potomky
nebo víc. Hrany, které přibyly na zásobník od hrany stromu z u do v, pak tvoří jeden dvojitě
souvislý blok a `block` dává každé hraně její blok v pořadí, v jakém se bloky uzavírají; smyčka do
žádného nepatří a má −1. `cut` má pro každý vrchol jeden příznak, `points` označené vrcholy; blok z
jediné hrany je most a `on_cycle` počítá artikulační body, které leží v bloku ze dvou nebo více
hran, kde každým vrcholem prochází cyklus. `scans` počítá prozkoumané hrany. Každý řádek `events` je
jeden krok: vstup do vrcholu, hrana, která stoupá k dříve navštívenému vrcholu (`back`), nebo
dokončení vrcholu, s hodnotou `low` známou v tu chvíli a s rodičem nebo vrcholem, ke kterému se
stoupá, v poli `other`. `block` je blok, který dokončení uzavře, −1 pro žádný.

### Krok za krokem

1. Prohledávej do hloubky a dej každému vrcholu čas vstupu; jeho low-point začíná na stejném čísle.
2. Každou hranu dej při prvním průchodu na druhý zásobník, ať je to hrana stromu, nebo cesta zpět
   nahoru.
3. Cesta zpět nahoru sníží low-point na čas vstupu vrcholu, ke kterému vede.
4. Když se vrchol dokončí, porovnej jeho low-point s časem vstupu rodiče. Není-li dřívější, nic pod
   ním nestoupá nad rodiče: odeber hrany z druhého zásobníku až po hranu mezi nimi. Tvoří jeden
   blok.
5. Rodič je pak artikulační bod, pokud to není kořen. Kořen jím je, jen když má ve stromu dva
   potomky nebo víc.

```math
l_v = \min \left( t_v, \min_{v \to u} t_u, \min_{c} l_c \right), \qquad l_c \ge t_v
```

Low-point l vrcholu v je nejmenší z jeho času vstupu t, z časů vstupu, kam vedou jeho cesty zpět nahoru,
a z low-pointů jeho potomků c. Není-li low-point potomka dřív než vstup do v, uzavírají spolu blok.

## Předpoklady

- vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1 a edges je seznam nejvýše 600 neorientovaných hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované hrany jsou povolené a třetí číslo v hraně se nečte.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 9 položek]` | nejvýše 600 položek | neorientované hrany [odkud, kam] |
| `start` | celé číslo | `0` | od 0, do 299 | vrchol, ze kterého začíná první hledání |
| `vertices` | celé číslo | `10` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `block` | seznam celých čísel |
| `blocks` | celé číslo |
| `count` | celé číslo |
| `cut` | seznam logických hodnot |
| `events` | seznam záznamů (block, event, low, other, vertex) |
| `on_cycle` | celé číslo |
| `points` | seznam celých čísel |
| `scans` | celé číslo |

## Složitost

**O(V + E), tedy lineárně v počtu vrcholů a hran**

Jediné prohledávání do hloubky najde artikulační body i bloky zároveň. Každá hrana se prozkoumá z
obou konců kromě hran stromu, po kterých se zpět nejde, a každá jde jednou na druhý zásobník a
jednou z něj, takže práce roste s V + E. Odebrat postupně každý vrchol a spočítat kusy, jak odpověď
posuzuje orákulum, stojí V-krát tolik.

## Cíle učení

- Najdi artikulační body jedním prohledáváním do hloubky s low-pointy: vrchol jím je právě tehdy, když podstrom některého potomka nemá zpětnou hranu, která by stoupala nad něj.
- Přečti low-pointy ze stromu hledání (silné hrany) a ze zpětných hran (barva čela), ze kterých se počítají.
- Spočítej dvojitě souvislé bloky, tedy kusy, které zůstanou souvislé po odebrání kteréhokoli jednoho vrcholu a sdílejí spolu nejvýše jeden vrchol, vždy artikulační bod.

## Časté omyly

- Ležet na cyklu vrchol neušetří; vrchol, kde se cyklus potkává s větví nebo s jiným cyklem, je pořád jedinou cestou mezi nimi a obrázek je počítá zvlášť jako artikulační body na cyklu.
- Každý konec mostu je artikulační bod; konec bez další hrany není, protože jeho odebráním zůstane zbytek v jednom kuse.

## Cvičení

- **any-root-separates** · Označ kořen už při jednom potomkovi ve stromu místo dvou. Start referenčního grafu leží v trojúhelníku a jeho odebráním se nic neoddělí; orákulum ho jmenuje.
- **climb-above-only** · Uzavři blok, jen když podstrom nedosáhne ani na samotný vrchol, tedy podle pravidla pro mosty. Vrcholy, kde se setkávají cykly, se pak přehlédnou a hrany cyklu zůstanou bez bloku.
- **bridge-counted-as-cycle** · Počítej blok z jediné hrany jako blok s cyklem. Na cestě je prostřední vrchol artikulační bod a na žádném cyklu neleží, a přesto teď `on_cycle` říká 1.
- **check-lies** · Znovu přehlédnuté artikulační body, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf a krokuj, dokud se neuzavře první blok: je to jediná hrana 5–6.
2. Přidej hranu `[6, 0]`. Oba trojúhelníky i hrany mezi nimi se spojí v jeden blok a žádný
   artikulační bod tam nezbude.
3. Změň `start` na 3. Bloky se uzavírají v jiném pořadí, artikulační body zůstanou.
4. Udělej z vrcholu 2 list tím, že odebereš hrany `[1, 2]` a `[2, 0]`: už nic neodděluje.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `cut-iff-deletion-separates`: vrchol je označený právě tehdy, když po jeho odebrání zůstane víc kusů, než graf měl
- `blocks-stay-joined`: dvě hrany sdílejí blok právě tehdy, když je spojuje řetěz hran, které se potkávají ve vrcholu a zůstanou spojené i bez něj; smyčka nemá žádný
- `blocks-in-order-closed`: bloky jsou číslované od 0 v pořadí, v jakém je dokumentované hledání uzavírá
- `cut-counts-recount`: seznam artikulačních bodů, jejich počet, počet bloků, artikulační body na cyklu a počet prozkoumaných hran se rovnají nezávislému přepočtu
- `cut-trace-replays`: události jsou dokumentované hledání krok po kroku, každá s low-pointem známým v tu chvíli a každý blok tam, kde se uzavře

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
vrchol s nejvýše jedním sousedem, nepočítaje smyčky, nikdy není artikulační bod: každá procházka
mezi dvěma jinými vrcholy má náhradu, která se mu vyhne. Low-pointy s definicí nespojuje a o blocích
neříká nic. Nic nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu
nezávislým orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Past je v kořeni. Každý jiný vrchol má nad sebou něco, od čeho může odříznout; kořen ne, takže jeden
potomek nedokazuje nic a dva dokazují všechno. Nech třídu prohledat trojúhelník z každého rohu a pak
cestu od prostředka. Stojí za to zeptat se i na to, proč tady porovnání připouští rovnost, a u mostů
ne: cyklus procházející vrcholem zachrání hranu nad ním, ale vrchol sám nezachrání.

## Přístupnost

Obrázek říká svůj stav textem: do kolika vrcholů se vstoupilo a kolik artikulačních bodů se našlo;
každý low-point stojí u svého vrcholu. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen
barvou, a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník
kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.articulation-points) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/articulation-points) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/articulation-points?file=algorithms%2Farticulation-points%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,5],[5,3],[5,6],[7,8]],"start":0,"vertices":10}' \| just capabilities invoke algoglyph.articulation-points -` |
| HTTP | `POST /capabilities/algoglyph.articulation-points/invoke` (`just capabilities http`) |
| MCP | `algoglyph_articulation-points` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:f0a8cbfe04a40ac40df2b576d2901eab8e0b6744654d1347d0f364bfa639966d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/articulation-points/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:fc9598e4dd0c71a712e8a95df03c3997e1f76967e935ebb2c98291f05909f802` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
