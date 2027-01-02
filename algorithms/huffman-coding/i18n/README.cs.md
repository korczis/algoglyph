---
# Derived by `node scripts/i18n.mjs --write` from algorithms/huffman-coding (i18n/*.md, algorithm.rhai, contract.json), algorithms/huffman-coding/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: huffman-coding
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Huffmanovo kódování

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/huffman-coding?file=algorithms%2Fhuffman-coding%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sestaví prefixový kód z vah symbolů: dva nejlehčí stromy spojí pod nového rodiče, dokud nezbude jediný,
a kódem symbolu je jeho cesta od kořene, 0 doleva a 1 doprava.

## Proč na tom záleží

Některá písmena jsou v textu častá a jiná téměř chybějí, a přesto jim prosté kódování dává stejný počet
bitů. Morse dal častým písmenům krátké značky a potřeboval mezi nimi mezery. David Huffman v roce 1952
ještě jako student přišel na to, jak se bez mezer obejít a o nic nepřijít: jeho kódy jsou dodnes uvnitř
formátů ZIP, PNG, JPEG a MP3.

## Jak to funguje

Fronta je binární halda stromů seřazených podle váhy a `comparisons` počítá její porovnání vah, stejně
jako tabule. Každý řádek `merges` je jedno spojení, první vybraný strom je vlevo. `encoded_length` je
součet váhy krát délky kódu přes všechny symboly: tolik bitů kód spotřebuje na text, ve kterém se každý
symbol vyskytuje tolikrát, kolik udává jeho váha. `message` je libovolný text nad symboly; `bits` je
tento text zakódovaný a `decoded` text přečtený zpátky jen z bitů průchodem stromem. Jediný symbol je
jeden list s prázdným kódem, který žádnou zprávu nenese. Mez danou entropií, kterou ukazuje tabule,
balíček neuvádí: potřebuje logaritmus, jehož poslední bity závisejí na platformě.

### Krok za krokem

1. Z každého symbolu udělejte strom o jednom listu, který váží tolik, kolikrát se symbol vyskytuje.
2. Vyberte z fronty dva nejlehčí stromy.
3. Spojte je pod nového rodiče, jehož váha je jejich součtem, a vraťte ho do fronty.
4. Opakujte, dokud nezbude jediný strom.
5. Kód každého symbolu přečtěte cestou od kořene k jeho listu: 0 doleva, 1 doprava.

Vzácné symboly se spojují první a skončí hluboko ve stromu, takže dostanou dlouhé kódy.

```math
L = \sum_s w_s d_s
```

Délka zakódovaného textu L je součet přes všechny symboly s: počet výskytů krát hloubka listu.

## Předpoklady

- symbols obsahuje 1 až 64 různých znaků, weights ke každému jedno celé číslo od 1 do 10 000 000 000 000 a message nejvýše 1 000 těchto znaků, při jediném symbolu žádný.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `message` | text | `"feedbackhelm"` |  | text nad symboly k zakódování a dekódování, nejvýše 1 000 znaků; při jediném symbolu prázdný |
| `symbols` | text | `"abcdefghijklmn"` |  | abeceda, 1 až 64 různých znaků, ke každému jedna váha |
| `weights` | seznam celých čísel | `[125, 200, 71, 111, … 14 položek]` | nejvýše 64 položek | jak často se každý symbol vyskytuje, v pořadí symbolů, celá čísla od 1 do 10 000 000 000 000 |

## Výstup

| Pole | Typ |
|---|---|
| `bits` | text |
| `codes` | seznam záznamů (code, length, symbol, weight) |
| `comparisons` | celé číslo |
| `decoded` | text |
| `encoded_length` | celé číslo |
| `longest_code` | celé číslo |
| `merges` | seznam záznamů (left, right, weight) |
| `message_bits` | celé číslo |
| `total_weight` | celé číslo |

## Složitost

**n lg n pro n symbolů s binární haldou**

Spojení je n − 1, každé vybere z haldy dva stromy a jeden do ní vrátí, takže práce roste jako n lg n
s počtem symbolů, ne s délkou textu. Abeceda bývá malá; spočítat symboly a zapsat bity, po jednom
průchodu textem, stojí víc než strom.

## Cíle učení

- Spojovat dva nejlehčí stromy pod nového rodiče, dokud nezbude jediný strom.
- Číst kód symbolu jako jeho cestu a vidět, proč žádný kód není začátkem jiného.
- Porovnat zakódovanou délku, součet váhy krát hloubky, s mezí danou entropií.

## Časté omyly

- Kód bez oddělovačů se nedá přečíst zpátky; dá, když žádný kód není začátkem jiného, protože první kód, který sedí, je potom jediný možný.
- Huffmanův kód je jen jeden; prohození dvou potomků uzlu nebo jiné rozhodnutí při shodě však dá jiné kódy se stejnou zakódovanou délkou.
- Huffmanovo kódování je nejlepší možná komprese; je nejlepší z těch, které dávají každému symbolu vlastní celý počet bitů, a metoda, která kóduje mnoho symbolů dohromady, může být lepší.

## Cvičení

- **rise-past-lighter-parents** · Obraťte porovnání, podle kterého nový strom stoupá v haldě, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Kód se dá pořád dekódovat; co ztratil?
- **one-bit-for-both-children** · Dejte oběma potomkům uzlu bit 0. Který slib se poruší první a proč se text nedá přečíst zpátky?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/huffman-coding?lang=cs) a spusťte
níže uvedený požadavek. Váhy se zdvojnásobují, takže strom je cestou a `e` dostane jeden bit. Potom
nastavte všechny váhy na 1: kódy mají dva nebo tři bity a `encoded_length` klesne na 12, nejmenší
možnou hodnotu pro pět stejných symbolů.

```json input
{"symbols":"abcde","weights":[1,2,4,8,16],"message":"decade"}
```

## Co kontroluje nezávislé orákulum

- `codes-are-prefix-free`: každý symbol má svou váhu a kód z bitů, žádný kód není začátkem jiného a žádný další by se nevešel
- `encoded-length-is-least`: součet váhy krát délky kódu je nejmenší ze všech prefixových kódů, nalezený metodou package-merge
- `lightest-trees-merged`: každé spojení bere dva nejlehčí stromy, lehčí vlevo, dokud jediný nenese celou váhu
- `message-reads-back`: bity jsou kódy zprávy za sebou a zprávu z nich přečte samotná tabulka
- `comparisons-replayed`: porovnání je tolik, kolik jich udělá přehraná binární halda samotných vah

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že kód stromu je prefixový a dá se přečíst zpátky, že jeho Kraftův součet je 1 a že
zakódovaná délka je součtem vah spojení, a tento součet formuluje pro každý referenční případ; že žádný
prefixový kód není kratší, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nechte třídu posílat slova zvedáním levé a pravé ruky, nejdřív vlastním kódem a potom Huffmanovým.
První rozbité cvičení pokazí pořadí ve frontě: text se přečte zpátky dál, jen je delší, takže test,
který dekóduje, by prošel. Druhé rozbije samo čtení. Orákulum hledá nejmenší délku metodou
package-merge, která žádný strom nestaví, takže tutéž chybu zopakovat nemůže.

## Přístupnost

Stopa je tabulka s jedním řádkem na spojení: váhy obou stromů a jejich rodiče. Kódy jsou zapsané
číslicemi, nikdy se nesdělují jen barvou. Tabule popisuje každý list textem, symbolem a vahou. Četnosti
se volí v seznamu a počet symbolů jezdcem ovladatelným šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"message":"feedbackhelm","symbols":"abcdefghijklmn","weights":[125,200,71,111,91,1000,250,100,500,83,77,333,167,143]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.huffman-coding) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/huffman-coding) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/huffman-coding?file=algorithms%2Fhuffman-coding%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"message":"feedbackhelm","symbols":"abcdefghijklmn","weights":[125,200,71,111,91,1000,250,100,500,83,77,333,167,143]}' \| just capabilities invoke algoglyph.huffman-coding -` |
| HTTP | `POST /capabilities/algoglyph.huffman-coding/invoke` (`just capabilities http`) |
| MCP | `algoglyph_huffman-coding` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:00a71500b8b38664db835d19298b39aae1c1fca79c9c74453eabe320bcf16892` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/huffman-coding/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5beb63a1f18b755b5be2c383ad3334f2f9f22a64b95ab00f9d788dcb25baa9d5` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
