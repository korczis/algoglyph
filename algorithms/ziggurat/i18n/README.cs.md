---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ziggurat (i18n/*.md, algorithm.rhai, contract.json), algorithms/ziggurat/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ziggurat
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Algoritmus zikkurat

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ziggurat?file=algorithms%2Fziggurat%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Normální nebo exponenciální čísla za cenu jednoho součinu: křivku pokryjí vrstvy o stejné ploše.

## Proč na tom záleží

Šum v rádiovém kanálu, chvění částice, první váhy sítě: programy chtějí normální čísla bez konce. Tady se
skoro každé získá bez odmocniny, logaritmu i kosinu.

## Jak to funguje

Klesající polovina křivky se rozřeže na `layers` plochých vrstev, které mají všechny stejnou plochu; nejnižší v sobě drží i nekonečný ocas. Její vnější konec `r` se hledá půlením: se správným se poslední vrstva uzavře právě na vrcholu křivky. Při losování vybere jedno číslo vrstvu (a u normální křivky stranu), druhé místo v ní. Leží-li místo vlevo od konce další vrstvy, je určitě pod křivkou a hned se bere. Když ne, třetí číslo vybere výšku a rozhodne sama křivka. V nejnižší vrstvě leží takové místo v ocasu a tam se losuje logaritmy. Čísla se berou z `uniforms` jedno po druhém; losování, na které nestačí, se zahodí. `edges` drží konce vrstev od paty k vrcholu, `area` plochu každé, `steps` každý pokus a `drawn` to, co se vzalo.

### Krok za krokem

1. Jednou: najdi vnější konec, při kterém se vrstvy o stejné ploše uzavřou na vrcholu křivky.
2. Ať jedno číslo vybere vrstvu a u normální křivky i stranu.
3. Druhé ať vybere místo ve vrstvě. Vlevo od konce další vrstvy se bere.
4. Jinak ať třetí vybere výšku. Pod křivkou se místo bere, nad ní začni znovu od 2.
5. V nejnižší vrstvě losuj místo toho z ocasu.

## Předpoklady

- shape je normal nebo exponential a layers celé číslo od 4 do 256.
- uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `layers` | celé číslo | `8` | od 4, do 256 | kolik vrstev o stejné ploše, 4 až 256 |
| `shape` | text | `"normal"` |  | křivka: normal, e^(-x²/2) na obě strany, nebo exponential, e^(-x) od 0 dál |
| `uniforms` | seznam čísel | `[0.3, 0.5, 0.95, 0.2, … 14 položek]` | nejvýše 4096 položek | rovnoměrná čísla, ze kterých se losuje, od 0 těsně pod 1, nejvýš 4096; většina losování vezme dvě |

## Výstup

| Pole | Typ |
|---|---|
| `area` | číslo |
| `drawn` | seznam čísel |
| `edges` | seznam čísel |
| `steps` | seznam záznamů (how, layer, used, x) |

## Složitost

**O(n) na stavbu tabulky pro n vrstev, v průměru O(1) na každé číslo**

Tabulka se staví jednou, jeden krok na vrstvu a kolo hledání. Pak číslo stojí pořád stejně, ať je vrstev
kolik chce; víc jich jen zdlouhavou cestu dělá vzácnější, dokud se tabulka vejde do nejrychlejší paměti.

## Cíle učení

- Vysvětlit, proč má ve vrstvách o stejné ploše každý bod stejnou šanci.
- Vyjmenovat tři způsoby, jak pokus může skončit, a co který stojí.
- Říct, co víc vrstev přinese a co stojí.

## Časté omyly

- Schody výsledek nezhrubí; při každém počtu vrstev sledují losovaná čísla křivku samu.
- Ocas není uříznutý; nejnižší vrstva zastupuje celý.
- Vrstvy nemají stejnou výšku; mají stejnou plochu, takže široké jsou ploché.

## Cvičení

- **no-look-at-the-curve** · Ber každý bod vrstvy a křivky se neptej, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Ve vylosovaných číslech jsou pak vidět schody.
- **check-lies** · Nech si i minuté pokusy a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/ziggurat) a spusť požadavek níže: osm
vrstev a pět pokusů, skoro od každého druhu jeden. První se bere hned na 0,991. Třetí leží nad křivkou a je
minutý. Čtvrtý padne do nejnižší vrstvy za její roh na 2,338 a vezme se z ocasu. Pět pokusů tak dá čtyři čísla.

```json input
{"shape":"normal","layers":8,"uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

## Co kontroluje nezávislé orákulum

- `layers-of-one-area`: každá vrstva má uvedenou plochu, nejnižší i s ocasem, a poslední se uzavře na vrcholu
- `tries-under-the-curve`: každý pokus je bod, který dají jeho čísla, a skončil podle toho, kde ten bod leží
- `taken-in-order`: drawn drží místo každého pokusu kromě minutých, v pořadí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model, že mezi vrstvami o stejné ploše má každý bod stejnou šanci, že na celých číslech drží stoh, který křivku pokrývá, nad každým místem právě tolik bodů pod křivkou, jak je tam křivka vysoká, že se pod klesající křivkou bod vlevo od konce další vrstvy křivky ptát nemusí a že tabulky referenčních případů mají vrstvy o uvedené ploše s přesností na desetimiliontinu, přičemž exponenciála je prvních čtyřicet členů její řady a normální ocas šedesát kroků jeho řetězového zlomku. Nic nedokazuje, jak blízko ty jsou, že čísla za posledním koncem sledují ocas, cokoli o zaokrouhlování nebo o zdroji náhodných čísel ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakreslete na čtverečkovaný papír klesající křivku a ať ji skupiny odspodu pokryjí obdélníky o stejné ploše.
Poslední se napoprvé neuzavře nikdy. Zjistit proč a měnit první, dokud se neuzavře, je právě to hledání,
které dělá skript.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na pokus s vrstvou, místem a slovem, jak skončil. V obrázku je
minutý pokus křížek a vzatý tečka, takže nic nezávisí na barvě. Posuvník kroků prochází pokusy šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"layers":8,"shape":"normal","uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ziggurat) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ziggurat) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ziggurat?file=algorithms%2Fziggurat%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"layers":8,"shape":"normal","uniforms":[0.3,0.5,0.95,0.2,0.3,0.95,0.6,0.9,0.03,0.99,0.4,0.3,0.65,0.1]}' \| just capabilities invoke algoglyph.ziggurat -` |
| HTTP | `POST /capabilities/algoglyph.ziggurat/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ziggurat` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:efa5834fa7f849274fb26a6e38525a1c6aa389b51c27ada0f79b511e82723093` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ziggurat/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4883d35c1512bc4e2bf8dc0bc5d83f9d5733d872f7a6cb7c8c82b82889cc1631` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
