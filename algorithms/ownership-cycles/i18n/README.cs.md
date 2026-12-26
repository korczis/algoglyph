---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ownership-cycles (i18n/*.md, algorithm.rhai, contract.json), algorithms/ownership-cycles/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ownership-cycles
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Kruhové vlastnictví obarvením při prohledávání do hloubky

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?file=algorithms%2Fownership-cycles%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Najde kruhové vlastnictví v orientovaném grafu podílů, kde každá hrana je podíl společnosti `from` ve
společnosti `to`: prohledávání do hloubky, které každý vrchol barví bíle (neviděný), šedě (na
zásobníku) nebo černě (dokončený), postupně z každého ještě bílého vrcholu.

## Proč na tom záleží

Společnost A drží podíl v B, B v C a C v A. Na papíře má každá vlastníka; ve skutečnosti vlastní kruh
sám sebe, jeho kapitál se počítá víckrát a zvenčí nikdo nepozná, kdo rozhoduje. Auditoři a vyšetřovatelé
hledají takové kruhy mezi tisíci podílů, kde je na schématu žádné oko nenajde.

## Jak to funguje

Hrana do šedého vrcholu uzavírá cyklus, který se přečte ze zásobníku, a graf má cyklus právě tehdy, když
taková hrana existuje. Hrany každého vrcholu se zkoušejí v pořadí, v jakém jsou uvedeny. `cycles` uvádí
každý uzavřený cyklus, jeho vrcholy ve směru hran od vrcholu, do kterého uzavírací hrana vstupuje;
`edges` příslušné indexy hran, i-tá vede z i-tého vrcholu do dalšího a poslední zpátky do prvního.
`acyclic` je pravda, když se žádný cyklus neuzavřel; `on_cycle` uvádí vrcholy nalezených cyklů. `steps`
má jeden řádek na podíl v pořadí, v jakém se zkoumají, s barvou, kterou má v tu chvíli společnost, k níž
vede. Třetí číslo hrany, velikost podílu, se přijímá, ale nepoužívá.

### Krok za krokem

1. Obarvěte všechny společnosti bíle.
2. Začněte u první bílé společnosti a obarvěte ji šedě: leží na právě sledované cestě.
3. Prozkoumejte její další podíl. Do bílé společnosti se vstoupí a také se obarví šedě.
4. Šedá společnost už na cestě leží: podíl uzavírá kruh, který se přečte z cesty zpátky k ní.
5. Společnost, které žádný podíl nezbývá, obarvěte černě a opusťte.
6. Když je cesta prázdná, začněte znovu u další bílé společnosti.

Černá společnost potkaná znovu kruh neznamená: je dokončená, takže zpátky na cestu vést nemůže.

## Předpoklady

- vertices je 1 až 240 a edges obsahuje nejvýše 2 400 dvojic [vlastník, vlastněná] společností od 0 do vertices − 1, každou s velikostí podílu nebo bez ní.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,3], [3,1], … 10 položek]` | nejvýše 2400 položek | podíly [vlastník, vlastněná] nebo [vlastník, vlastněná, podíl] |
| `vertices` | celé číslo | `8` | od 1, do 240 | společnosti jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `acyclic` | ano, nebo ne |
| `count` | celé číslo |
| `cycles` | [array] |
| `edges` | [array] |
| `on_cycle` | seznam celých čísel |
| `scans` | celé číslo |
| `steps` | seznam záznamů (colour, from, holding, to) |

## Složitost

**O(V + E)**

Do každé společnosti se vstoupí jednou a každý podíl se prozkoumá jednou, takže hledání je lineární:
`scans` je vždy počet podílů. Vypsat všechny kruhy je něco jiného, jejich počet může růst exponenciálně;
toto hledání vypíše jeden na každý uzavírací podíl, což stačí k odpovědi, zda nějaký existuje.

## Cíle učení

- Barvit vrcholy bíle, šedě a černě podle toho, jak je prohledávání do hloubky potká, vstoupí do nich a dokončí je; hrana, která dojde do šedého vrcholu, uzavírá cyklus společností, které se navzájem vlastní.
- Přečíst každý cyklus ze zásobníku ve chvíli, kdy se narazí na jeho uzavírací hranu, a na konci vidět označený každý vrchol na nalezeném cyklu.
- Porovnat vstup s vlastnictvím, do kterého křížové podíly vkládají cykly, s vrstveným acyklickým grafem, který žádný nemá a vyjde jako acyklický.

## Časté omyly

- Obarvení při prohledávání do hloubky nevypíše všechny cykly grafu; ohlásí jeden cyklus na zpětnou hranu, takže překrývající se cykly se mohou schovat za jediné hlášení, a jen silné komponenty sdruží všechny společnosti, které na nějakém cyklu leží.
- Společnost potkaná podruhé uzavírá cyklus; platí to jen o šedé, protože černá je dokončená a má prostě dva vlastníky.
- Stačí jedno hledání z první společnosti; cyklus, ke kterému od ní žádná cesta nevede, se však najde jen proto, že hledání začíná z každé bílé společnosti.

## Cvičení

- **cycles-through-the-root-only** · Nechte šedou společnost uzavřít cyklus jen tehdy, když v ní hledání začalo, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které kruhy se přehlédnou?
- **first-company-only** · Hledejte jen z první společnosti a z žádné jiné. Kterou společnost tohoto požadavku hledání nepotká?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?lang=cs) a spusťte
níže uvedený požadavek. Vypíše se jeden kruh, 1 a 2, a poslední řádek `steps` najde společnost 3 bílou.
Přidejte podíl `[3,1]`: objeví se druhý kruh, který má s prvním společné dvě společnosti.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,1],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `verdict-by-reachability`: acyklický se řekne právě tehdy, když žádná společnost přes podíly nedojde sama k sobě, jinak je nějaký cyklus uveden
- `cycles-are-closed-walks`: každý cyklus vede po svých podílech přes různé společnosti zpátky do první a on_cycle tyto společnosti uvádí
- `holdings-trace-replays`: řádky jsou podíly tak, jak je zkoumá prohledávání do hloubky, a každý šedý uzavírá další cyklus

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že pořadí rostoucí podél každého podílu a ohlášený cyklus se vylučují, a pro každý
referenční případ formuluje verdikt vlastního odlupování a to, že uvedené cykly jsou řetězy podílů; že
hledání cyklus najde, kdykoli nějaký existuje, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá
právě tento model.

## Poznámky pro výuku

Dejte každému studentovi kartu se společnostmi, které ta jeho drží, a nechte je projít cestu
s provázkem: provázek je šedá cesta. Obvyklou chybou jsou jen dvě barvy, a společnost se dvěma vlastníky
potom vypadá jako kruh. První rozbité cvičení najde jen kruhy přes výchozí společnost, druhé jen ty,
které jsou dosažitelné ze společnosti 0.

## Přístupnost

Stopa je tabulka s jedním řádkem na podíl a barvy jsou v ní zapsané slovy white, grey a black. Tabule
navíc šedé společnosti kroužkuje a černé vyplňuje, takže barva není nikdy jediným znakem. Počet
společností i křížových podílů jsou jezdce ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,3],[3,1],[2,4],[4,5],[5,6],[6,4],[6,7],[0,7]],"vertices":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ownership-cycles) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ownership-cycles) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ownership-cycles?file=algorithms%2Fownership-cycles%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,3],[3,1],[2,4],[4,5],[5,6],[6,4],[6,7],[0,7]],"vertices":8}' \| just capabilities invoke algoglyph.ownership-cycles -` |
| HTTP | `POST /capabilities/algoglyph.ownership-cycles/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ownership-cycles` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:aa004940cf13abd683bef12b71161cbe4af4fd047333b04aac8b4a1f0f36ffaa` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ownership-cycles/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:00653c012b9f6403a03921ac8ce1b25634f403eb095ca7b5ef1de662abb9af60` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
