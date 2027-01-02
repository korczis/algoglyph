---
# Derived by `node scripts/i18n.mjs --write` from algorithms/polyphase-resampler (i18n/*.md, algorithm.rhai, contract.json), algorithms/polyphase-resampler/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: polyphase-resampler
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Polyfázové převzorkování v racionálním poměru

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler?file=algorithms%2Fpolyphase-resampler%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Signál převedený z jedné vzorkovací frekvence na druhou v poměru `up`/`down` filtrem rozděleným na `up` fází, takže se nikdy nenásobí žádná nula.

## Proč na tom záleží

Převodník rádia běží na milionech vzorků za sekundu, zvuková karta na 48 000. Krok od jednoho k druhému
nesmí vpustit nic, co leží nad polovinou nové frekvence, takže k němu patří filtr, a filtr na vysoké
frekvenci je drahý. Díky fázím stojí stejně málo jako filtr na nízké frekvenci a odpověď je stejná.

## Jak to funguje

V principu přijde za každý vzorek `up` − 1 nul, přes všechno přejde filtr a nechá se každá `down`-tá hodnota. Až na jeden z `up` jsou všechny ty součiny s nulou a až na jednu z `down` se všechny hodnoty zahodí. Výstup m leží na místě m·`down` rychlé frekvence: místo dělené `up` je nejnovější vzorek, který potřebuje, a zbytek je fáze, koeficient z `filter`, u kterého se začíná; odtud každý `up`-tý koeficient potká jeden vzorek. `filter` se zadává na rychlé frekvenci a musí řezat pod polovinou té pomalejší z obou frekvencí. `gains` drží součet každé fáze: kde jsou všechny 1, vyjde konstanta tak, jak vešla. `multiplications` počítá vytvořené součiny a `stuffed` ty, které by vytvořil filtr přes všechny nuly. `steps` drží pro každý výstup jeho nejnovější vzorek, fázi a hodnotu.

### Krok za krokem

1. Výstup `m` leží na místě `m · down` frekvence, která je `up`-krát rychlejší.
2. Vyděl místo číslem `up`: podíl je nejnovější vzorek (`newest`), zbytek fáze (`phase`).
3. Vynásob ten vzorek koeficientem číslo `phase`, vzorek před ním koeficientem o `up` dál a tak pokračuj zpět.
4. Součet je výstup; posuň se o `down` míst.
5. Zisky fází (`gains`) řeknou, jestli konstanta zůstane konstantou.

```math
n = \left\lfloor \frac{mM}{L} \right\rfloor, \qquad \varphi = mM \bmod L, \qquad y_m = \sum_j h_{\varphi + jL}\,x_{n-j}
```

S L za `up` a M za `down` dá místo výstupu m jako podíl nejnovější vzorek n a jako zbytek fázi φ. Výstup
sčítá každý L-tý koeficient od φ dál krát vzorky od n zpět.

## Předpoklady

- samples drží 1 až 512 čísel a filter 1 až 1024 čísel, všechna v mezích ±1e6.
- up a down jsou celá čísla od 1 do 64 a vyjde nejvýše 4096 hodnot.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `down` | celé číslo | `2` | od 1, do 64 | kolikrát se potom sníží, M |
| `filter` | seznam čísel | `[1, 2, 3, 2, 1]` | nejvýše 1024 položek | dolní propust na rychlé frekvenci, 1 až 1024 koeficientů, jejichž součet je asi up |
| `samples` | seznam čísel | `[0, 3, 6, 3, … 8 položek]` | nejvýše 512 položek | signál, 1 až 512 hodnot v mezích ±1e6 |
| `up` | celé číslo | `3` | od 1, do 64 | kolikrát se frekvence zvýší, L |

## Výstup

| Pole | Typ |
|---|---|
| `gains` | seznam čísel |
| `multiplications` | celé číslo |
| `steps` | seznam záznamů (m, newest, phase, value) |
| `stuffed` | celé číslo |

## Složitost

**O(K/L) násobení na výstup pro filtr o K koeficientech a frekvenci zvýšenou L-krát, ať se pak snižuje kolikrát chce**

Výstup stojí délku filtru dělenou `up`, ničím se nenásobí. Delší filtr je potřeba při velkém poměru,
protože se počítá ve vzorcích té pomalejší frekvence; přijímač, který schází z milionů vzorků, to proto
dělá po stupních, nejlevnější první, a lichý poměr si nechá nakonec.

## Cíle učení

- Najít nejnovější vzorek a fázi kteréhokoli výstupu jen z jeho čísla a poměru.
- Vysvětlit, odkud se berou kopie tónu a proč musí filtr řezat v polovině té pomalejší frekvence.
- Spočítat násobení, která výstup stojí, s nulami a bez nich.

## Časté omyly

- Polyfázový tvar není přiblížení; vynechává jen součiny s nulou.
- Větší L nestojí na výstup víc; každá fáze je tak krátká, kolik vzorků pomalejší frekvence je filtr dlouhý.
- Vynechat vzorky bez filtru neznamená jen ztratit podrobnosti; tóny nad polovinou nové frekvence se vrátí jako falešné.

## Cvičení

- **always-the-first-phase** · Začni každý výstup u prvního koeficientu, jako by všechny fáze byly stejné, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Signál, který se skoro nemění, tu chybu skryje.
- **check-lies** · Stejná chyba a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler) a spusť požadavek
níže. Čti `phase` v tabulce shora dolů: 0, 2, 1 a znovu, protože se každý výstup posune o dvě místa po
třech. Všechny tři `gains` jsou 3, takže tenhle filtr konstantu ztrojnásobí; vyděl jeho koeficienty třemi
a výstupy si podrží velikost vzorků.

```json input
{"samples":[0,3,6,3,0,-3,-6,-3],"up":3,"down":2,"filter":[1,2,3,2,1]}
```

## Co kontroluje nezávislé orákulum

- `places-in-the-fast-rate`: na každý výstup připadá jeden krok, v pořadí, a jeho nejnovější vzorek s fází dávají místo m·down rychlé frekvence
- `values-are-the-whole-convolution`: každá hodnota je ta, kterou dá celý filtr přes signál s vypsanými nulami
- `gains-of-the-phases`: každý zisk je součet své fáze filtru
- `only-real-samples-multiplied`: násobení jsou součiny, které potkaly vzorek a ne nulu, a stuffed je každý koeficient na každém místě

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že na každém místě rychlé frekvence se součet přes jednu fázi filtru rovná celé konvoluci se signálem doplněným nulami, takže každý výstup je tato konvoluce na svém místě, že konstanta projde beze změny všude, kde fáze dává součet jedna, a že každý referenční případ má hodnoty uvedené o konvoluci s nulami. Nic nedokazuje, co filtr odstraní, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nech studenty jednou vypsat nuly na papír, pro třikrát nahoru a dvakrát dolů, a škrtnout každý součin
s nulou a každý výstup, který se zahodí. Co zbude, je algoritmus. Rozbité cvičení začíná každý výstup
u prvního koeficientu; zeptej se, proč to pomalý signál skryje. Řekni nahlas, že soubor v Leanu dokazuje
strukturu pro každý filtr, dobrý i špatný, a neříká nic o tom, který je dobrý.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na výstup s nejnovějším vzorkem, fází a hodnotou, takže pořadí
fází se čte jako čísla. `multiplications` a `stuffed` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází výstupy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"down":2,"filter":[1,2,3,2,1],"samples":[0,3,6,3,0,-3,-6,-3],"up":3}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.polyphase-resampler) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/polyphase-resampler) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/polyphase-resampler?file=algorithms%2Fpolyphase-resampler%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"down":2,"filter":[1,2,3,2,1],"samples":[0,3,6,3,0,-3,-6,-3],"up":3}' \| just capabilities invoke algoglyph.polyphase-resampler -` |
| HTTP | `POST /capabilities/algoglyph.polyphase-resampler/invoke` (`just capabilities http`) |
| MCP | `algoglyph_polyphase-resampler` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:2bcb3e52a30e86de5a16abb6962bb137e6d03a592ce069dc3a153dca86aac68a` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/polyphase-resampler/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3c96cc5b5d95e7a8d36ef9b9cce2a0dc9656055aaf9eee0a76684a5823cf7a45` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
