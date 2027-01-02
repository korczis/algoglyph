---
# Derived by `node scripts/i18n.mjs --write` from algorithms/modulation-and-demodulation (i18n/*.md, algorithm.rhai, contract.json), algorithms/modulation-and-demodulation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: modulation-and-demodulation
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Modulace a demodulace

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation?file=algorithms%2Fmodulation-and-demodulation%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Bity se stanou body čtvercové tabulky, kanál každý bod posune a přijímač přečte nejbližší bod zpátky na bity: kvadraturní amplitudová modulace v celých číslech.

## Proč na tom záleží

Rádiová vlna unese číslo jen tím, že se změní, a každou změnu je vidět skrz šum. Které změny použít
a jaké bity každá z nich znamená, rozhoduje o tom, kolik kanál unese a jak často se přečte špatně.
Televize, mobilní sítě i bezdrátové spoje na to odpovídají stejnou čtvercovou tabulkou: dvě osy,
rovnoměrně rozložené úrovně a označení zvolená tak, aby nejpravděpodobnější chyba stála jeden bit.

## Jak to funguje

Symbol vezme 2·`bits_per_axis` bitů, první polovinu na místo vodorovně a druhou na výšku. Každá polovina je Grayovo označení, takže dvě sousední úrovně se liší v jednom bitu a nejpravděpodobnější chyba stojí jeden bit. Úrovně jsou lichá čísla od −(`levels` − 1) do `levels` − 1, takže sousedi jsou od sebe 2 a střední energie je `mean_energy`. `push_i` a `push_q` jsou to, co kanál ke každému bodu přičte, v setinách poloviny té vzdálenosti; pod 100 na obě strany se vrátí každý bit. `steps` drží každý vyslaný bod a bod, za který byl přečten, `received` bity a `bit_errors` kolik z nich je špatně. Čtyři body jsou QPSK, šestnáct 16-QAM, 1024 bodů 1024-QAM.

### Krok za krokem

1. Vezmi na symbol `2 · bits_per_axis` bitů: první polovinu na místo vodorovně, druhou na výšku.
2. Přečti každou polovinu jako Grayovo označení a převeď ji zpět; vyjde úroveň od 0 do `levels - 1`.
3. Vyšli bod: každá úroveň má na ose své místo a sousedé jsou od sebe 2.
4. Kanál přičte `push_i` a `push_q`, v setinách poloviny té vzdálenosti.
5. Na každé ose přečti nejbližší úroveň, hodnotu za okrajem jako okraj, a její Grayovo označení zapiš jako bity.
6. Do `bit_errors` spočítej bity, které se liší od zprávy.

```math
c_l = 2l - (L - 1)
```

Při L úrovních na osu stojí úroveň l na dvojnásobku svého čísla minus L minus jedna, takže místa leží
souměrně kolem nuly a sousedé jsou od sebe 2.

## Předpoklady

- bits_per_axis je celé číslo od 1 do 5 a bits je seznam 1 až 640 nul a jedniček, jehož délka je násobkem dvojnásobku bits_per_axis.
- push_i a push_q jsou celá čísla od -6400 do 6400, setiny poloviny vzdálenosti dvou úrovní.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `bits` | seznam celých čísel | `[0, 0, 0, 0, … 16 položek]` | nejvýše 640 položek | zpráva, nuly a jedničky, v celých symbolech |
| `bits_per_axis` | celé číslo | `2` | od 1, do 5 | bitů v každé polovině symbolu: 1 je QPSK, 2 je 16-QAM, 5 je 1024-QAM |
| `push_i` | celé číslo | `60` | od -6400, do 6400 | co kanál přičte vodorovně, v setinách poloviny vzdálenosti dvou úrovní |
| `push_q` | celé číslo | `-80` | od -6400, do 6400 | co kanál přičte svisle, ve stejných setinách |

## Výstup

| Pole | Typ |
|---|---|
| `bit_errors` | celé číslo |
| `levels` | celé číslo |
| `mean_energy` | celé číslo |
| `received` | seznam celých čísel |
| `steps` | seznam záznamů (i, n, q, read_i, read_q) |

## Složitost

**O(N) vzorků každým směrem; rozhodnutí o symbolu stojí O(1) na čtvercové mřížce, O(M) na jakékoli jiné tabulce a O(počet stavů) u nejpravděpodobnější posloupnosti**

Protože je tabulka čtvercová, přijímač rozhodne každou osu jedním dělením, ať je bodů kolik chce.
Tabulka bez tohoto tvaru, třeba kruhy, potřebuje prohledat všechny své body. Jeden bit na osu navíc
zdvojnásobí počet úrovní a při stejné vzdálenosti zvětší střední energii asi čtyřikrát, o šest
decibelů; to je cena dvou bitů navíc v symbolu.

## Cíle učení

- Přečíst modulaci jako tabulku bodů, krok fáze, tón, pulz nebo vlnu z nich složenou.
- Říct, co stojí víc bodů na symbol, podle šumu, při kterém každá tabulka dosáhne stejné chybovosti.
- Rozlišit přijímač, který nosnou a hodiny dostal, od toho, který je hledá, a ztracený od špatného.

## Časté omyly

- Samotný počet bodů modulaci neurčuje; 16-QAM, 16-PSK a 16-APSK snášejí šum různě.
- Rozprostření signálu ho proti bílému šumu nezesílí; DSSS při stejné energii na symbol chybuje jako BPSK.

## Cvičení

- **plain-labels** · Nech vysílač číslovat úrovně obyčejně dvojkově, zatímco přijímač dál čte Grayova označení, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každý bod se přečte správně, a přesto se čtyři bity vrátí špatně; obě strany se musí shodnout na jménech, nejen na bodech.
- **check-lies** · Stejná obyčejná označení a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript to přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation) a spusť
požadavek níže. Každý symbol se posune o 0,6 doprava a o 0,8 dolů, a přesto se přečte správně, protože
obojí je pod 1, polovinou vzdálenosti. Nastav `push_i` na 101: `bit_errors` stoupne, o jeden bit za
každý symbol, který už není na pravém okraji.

```json input
{"bits_per_axis":2,"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"push_i":60,"push_q":-80}
```

## Co kontroluje nezávislé orákulum

- `points-are-gray-labelled`: na každý symbol připadá jeden krok, v pořadí, a jeho bod stojí na úrovních, které jeho dvě poloviny jmenují v zrcadlené Grayově posloupnosti
- `decisions-are-the-nearest-points`: žádná úroveň tabulky neleží posunutému bodu blíž než ta, za kterou byl přečten
- `received-bits-name-the-decisions`: přijaté bity jsou Grayova označení bodů, pro které se přijímač rozhodl, a bit_errors počítá ty, které se liší od zprávy
- `table-energy-is-the-mean`: levels je dvě na bits_per_axis a mean_energy průměr druhých mocnin vzdáleností bodů tabulky od středu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad celými čísly, že skládání posunů vrátí každé Grayovo označení, které tabulky používají, že se dvě sousední označení liší v jednom bitu, že přečtená úroveň není při žádném posunutí dál než jiná, že posunutí menší než polovina vzdálenosti dvou úrovní nezmění žádné rozhodnutí a že každý referenční případ má uvedenou tabulku, energii, počet chybných bitů a poslední bod. Nic nedokazuje o filtrech, obnově hodin nebo nosné ani o chybovosti v šumu, ani že skript v Rhai nebo jádro počítá tento model.

## Poznámky pro výuku

Zeptej se studentů, proč jsou označení v pořadí úrovní 00, 01, 11, 10, a ne 00, 01, 10, 11. Rozbité
cvičení dá vysílači druhé pořadí a přijímači nechá první. Obrázek ukazuje každý bod přečtený správně,
a bity se přesto vracejí špatně: obě strany musí sdílet jména. Řekni nahlas, že posunutí je tu jeden stálý posun zvolený ručně. Skutečný šum je náhodný a jeho chybovost
se na stránce měří, v Leanu se nedokazuje.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na symbol s vyslaným a přečteným bodem, takže chybné
rozhodnutí se čte jako dvě různá čísla. `bit_errors`, `levels` a `mean_energy` jsou jednotlivé
hodnoty, které čtečka obrazovky přečte. Posuvník kroků prochází symboly šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"bits_per_axis":2,"push_i":60,"push_q":-80}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.modulation-and-demodulation) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/modulation-and-demodulation) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/modulation-and-demodulation?file=algorithms%2Fmodulation-and-demodulation%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"bits":[0,0,0,0,0,1,1,1,1,0,0,1,1,1,1,0],"bits_per_axis":2,"push_i":60,"push_q":-80}' \| just capabilities invoke algoglyph.modulation-and-demodulation -` |
| HTTP | `POST /capabilities/algoglyph.modulation-and-demodulation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_modulation-and-demodulation` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:451fdce21d9fe0c85e6bffee9427e1df74faa1156f9a92e932ce12d954d8ed92` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/modulation-and-demodulation/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4966e011c406f889f9b150f30c8e1e5ecd0a26359c42fcb5b625fd7a5cd444ac` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
