---
# Derived by `node scripts/i18n.mjs --write` from algorithms/josephus-circle (i18n/*.md, algorithm.rhai, contract.json), algorithms/josephus-circle/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: josephus-circle
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Josephův problém

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/josephus-circle?file=algorithms%2Fjosephus-circle%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Lidé stojí v kruhu a každý M-tý odejde, dokud nezůstane jediný. Lidé jsou uzly kruhového spojového seznamu uloženého jako pole následníků: odpočítávání projde M − 1 odkazů a M-tý člověk odejde jediným přepojením toho, kdo stojí před ním.

## Proč na tom záleží

Rozpočítávadlo se ptá, kdo zůstane, když každý M-tý odejde. Tentýž kruh stojí za cyklickým plánováním,
kde hotové úlohy odcházejí z prstence, a je první lekcí o kruhových spojových seznamech: odebrat
někoho znamená jedno přepojení, ostatní se nikam neposouvají. Ukazuje také, že otázka na dlouhý děj
může mít krátkou odpověď, protože rekurence najde posledního člověka, aniž by se hra hrála.

## Jak to funguje

`order` vypisuje lidi v pořadí, v jakém odešli, a `survivor` je ten, kdo zůstal. `links` je cena vyřazování, celkem (N − 1)(M − 1) odkazů.

### Krok za krokem

1. Spoj lidi do kruhu: každý ukazuje na dalšího a poslední na prvního.
2. Postav se těsně před člověka 1. Projdi M − 1 odkazů.
3. Další člověk odchází: toho, na kom stojíš, přepoj na člověka za ním.
4. Pokračuj z místa, kde stojíš, dokud poslední člověk neukazuje sám na sebe.

Každé kolo odebere jednoho člověka, takže cyklus skončí po N − 1 kolech.

## Předpoklady

- people a every jsou celá čísla od 1 do 200, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `every` | celé číslo | `5` | od 1, do 200 |  |
| `people` | celé číslo | `9` | od 1, do 200 |  |

## Výstup

| Pole | Typ |
|---|---|
| `links` | celé číslo |
| `order` | seznam celých čísel |
| `removals` | celé číslo |
| `survivor` | celé číslo |

## Složitost

**(N − 1)(M − 1) kroků po odkazech a N − 1 odebrání**

Mez počítá prošlé odkazy: každé z N − 1 kol jich projde M − 1, ať čísla vyjdou jakkoli, takže nejlepší
a nejhorší případ jsou stejné. Zdvojnásobení kteréhokoli z obou čísel zdvojnásobí práci. Rekurence
v kontrole potřebuje jen N − 1 sčítání a zbytků, určí ale pouze toho, kdo zůstane, a o pořadí neříká nic.

## Cíle učení

- Odebírej každého M-tého člověka z kruhového spojového seznamu vždy jediným přepojením.
- Porovnej simulaci s uzavřeným vzorcem pro M = 2.

## Časté omyly

- Zůstane vždy někdo z konce kruhu; pro M = 2 a mocninu dvou je to první člověk.
- K nalezení posledního člověka je nutné celé vyřazování; rekurence podle počtu lidí ho dá v N − 1 krocích.

## Cvičení

- **count-one-more** · Před každým odebráním projdi o jeden odkaz víc, takže odejde každý (M + 1)-tý člověk, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · Stejně chybné počítání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/josephus-circle), zvol **Step** a spusť
referenční požadavek níže: první odejde člověk 5 a zůstane člověk 8. Pak nastav `every` na 2 a zkus
8, 9, 10 a 11 lidí: zůstane 1, 3, 5 a 7. Při 16 lidech je to znovu 1.

```json input
{"people":9,"every":5}
```

## Co kontroluje nezávislé orákulum

- `josephus-survivor-by-recurrence`: zůstane ten, koho určuje rekurence podle počtu lidí
- `josephus-order-replays`: lidé odcházejí v pořadí, které dává pole zkracované podle indexu
- `josephus-everyone-once`: každý je v pořadí právě jednou, nebo je tím, kdo zůstal
- `josephus-work-counted`: N − 1 odebrání a (N − 1)(M − 1) prošlých odkazů

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že vyřazování na seznamu skončí, že pro každý kruh a každé M zůstane právě ten, koho určuje rekurence z kontroly, a uzavřený vzorec pro M = 2, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## Poznámky pro výuku

Než ukážeš kód, zahrajte si to ve třídě a nech žáky zapsat, kdo zůstane pro M = 2 a 1 až 16 lidí:
řadu lichých čísel, která u každé mocniny dvou začíná znovu, mohou najít sami. První pokažené cvičení
projde o jeden odkaz víc, což je častý omyl, protože do počtu patří i ten, u koho odpočítávání končí.
Lean dokazuje rekurenci i vzorec pro M = 2 pro svůj vlastní model; samotný skript kontrolují testy
a orákulum.

## Přístupnost

Pořadí je ve výsledku seznam čísel, takže čtečka obrazovky může sledovat, kdo kdy odchází. Na obrázku
tětivy spojují každého odebraného s dalším a kroužek označuje toho, na kom odpočítávání stojí; barvy
jen opakují pořadí ze seznamu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"every":5,"people":9}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.josephus-circle) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/josephus-circle) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/josephus-circle?file=algorithms%2Fjosephus-circle%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"every":5,"people":9}' \| just capabilities invoke algoglyph.josephus-circle -` |
| HTTP | `POST /capabilities/algoglyph.josephus-circle/invoke` (`just capabilities http`) |
| MCP | `algoglyph_josephus-circle` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:f5d335415aa30b1a43615b409570401d409a02caaa6ca2d16d13421e43dbb229` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/josephus-circle/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:273d74e0e93ab6635d183337eacaa4e148fc76e9c4fee2e61649bf52de21a84b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
