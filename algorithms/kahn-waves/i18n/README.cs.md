---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kahn-waves (i18n/*.md, algorithm.rhai, contract.json), algorithms/kahn-waves/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kahn-waves
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Kahnův algoritmus a souběžné vlny

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/kahn-waves?file=algorithms%2Fkahn-waves%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Odebírá naráz všechny vrcholy, do kterých nevede žádná hrana, a opakuje to: každé kolo je vlna, jejíž vrcholy na sobě nezávisejí, takže se dají udělat současně.

## Proč na tom záleží

Plán má sto úkolů a některé čekají na jiné. Každé ráno jsou důležité dvě otázky: co může začít hned a co nezačne nikdy, protože to čeká samo na sebe? Vlny odpovídají na obě. První vlna je to, co na nic nečeká, další to, co ta první uvolní, a kam žádná vlna nedojde, to drží cyklus, který musí někdo rozpojit. Používají to nástroje pro sestavení, plánovače i týmy.

## Jak to funguje

Hrana [odkud, kam] říká, že `kam` závisí na `odkud`. První vlnu tvoří vrcholy, do kterých nic nevede. S vlnou zmizí i hrany, které z ní vycházejí, a vrcholy, kterým nezbyla žádná příchozí hrana, jsou další vlna. Vlna vrcholu je počet hran na nejdelším řetězci závislostí, který v něm končí, takže nic nejde udělat dřív než ve své vlně a nic v ní nemusí čekat déle.

Vrchol na orientovaném cyklu, nebo za ním, svou poslední příchozí hranu nikdy neztratí: jeho `wave` je −1 a je uvedený v `left`. `cycle` pak jmenuje jeden cyklus, z každého vrcholu vede hrana do následujícího a z posledního do prvního; najde se cestou zpět od nejmenšího zbylého vrcholu, vždy po první hraně z jiného zbylého vrcholu. `waves` vypisuje vrcholy každé vlny vzestupně a `widest` je velikost té největší: nejvíc, co může běžet najednou, když každý úkol trvá jeden krok. Každý řádek `events` je vrchol, který se uvolnil, protože zmizela jeho poslední příchozí hrana, nebo vrchol odebraný ve své vlně.

### Krok za krokem

1. U každého vrcholu spočítej hrany, které do něj vedou.
2. Každý vrchol bez příchozí hrany dej do vlny 0.
3. Ber vrcholy současné vlny vzestupně a u každého odeber hrany, které z něj vycházejí.
4. Vrchol, který právě ztratil poslední příchozí hranu, je volný: dej ho do další vlny.
5. Když je současná vlna hotová, pokračuj další, dokud není vlna prázdná.
6. Vrcholy, které stále čekají, jsou na cyklu nebo za ním. Od nejmenšího z nich jdi zpět po hranách z jiných čekajících; první vrchol, na který narazíš podruhé, uzavírá cyklus.

## Předpoklady

- vertices je celé číslo od 1 do 300 a edges je seznam nejvýše 3000 dvojic [odkud, kam], oba konce v rozsahu 0 až vertices − 1; smyčky, opakované hrany i cykly jsou povolené.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,2], [1,2], [1,3], [2,4], … 12 položek]` | nejvýše 3000 položek | orientované hrany [odkud, kam]: kam závisí na odkud |
| `vertices` | celé číslo | `10` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `acyclic` | ano, nebo ne |
| `count` | celé číslo |
| `cycle` | seznam celých čísel |
| `edges` | celé číslo |
| `edges_examined` | celé číslo |
| `events` | seznam záznamů (event, vertex, wave) |
| `left` | seznam celých čísel |
| `removed` | celé číslo |
| `vertices` | celé číslo |
| `wave` | seznam celých čísel |
| `waves` | [array] |
| `widest` | celé číslo |

## Složitost

**O(V + E)**

Každá hrana se jednou započítá na začátku a nejvýš jednou odebere, takže práce roste s V + E. `edges_examined` počítá odebrané hrany: bez cyklu všechny, jinak méně, protože hran vycházejících ze zdržených vrcholů se nic nedotkne. Počet vln je nejmenší počet kol, ve kterých se dá vše udělat, ať je pracovníků kolik chce.

## Cíle učení

- Odebrat naráz všechny vrcholy bez příchozích hran, takže každé kolo je vlna, jejíž úkoly mohou běžet současně.
- Přečíst šířku každé vlny jako největší počet úkolů, které by mohly běžet najednou, kdyby každý trval jeden krok.
- Dát počet vln do souvislosti se závislostmi: je o jednu větší než počet hran na nejdelším řetězci závislostí.

## Časté omyly

- Vrchol může začít, když je hotová první z jeho závislostí; čeká na poslední, takže rozhoduje nejdelší cesta k němu, ne nejkratší.
- Každý takový plán potřebuje tolik pracovníků, kolik má nejširší vlna; s tolika skončí nejdřív a s méně později, ale stejně správně.
- Nikdy nejde udělat jen vrcholy na cyklu; čeká na něj i vše za ním.
- Závislost uvedená dvakrát drží vrchol dvakrát déle; obě kopie zmizí najednou, jakmile se odebere to, odkud vedou.

## Cvičení

- **free-by-the-first** · Uvolni vrchol hned, jak zmizí první z jeho příchozích hran. Najdi vrchol, který teď běží současně s něčím, na čem závisí, a řekni, kterou hranu orákulum jmenuje.
- **skip-a-wave** · Zařaď každý uvolněný vrchol o dvě vlny dál místo do té následující. Pořadí stále respektuje každou závislost; přečti, která vlastnost říká, že něco čeká zbytečně.
- **any-cycle** · Na grafu s cyklem vyjmenuj cyklus z druhého konce, po každém vrcholu ten, na který čeká. Přečti, proč ho orákulum odmítne, i když jsou vrcholy správné.
- **check-lies** · Vrchol se zase uvolní po první příchozí hraně, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční graf. Z vrcholu 0 vede hrana rovnou do 7, a přesto je 7 ve vlně 3: rozhoduje delší cesta přes 2 a 4.
2. Odeber hranu `[8, 5]` a spusť znovu. Nic se nepohne, protože 5 stejně čeká na 3.
3. Přidej hranu `[7, 3]`. Teď na sebe navzájem čekají 3, 4, 5 a 7; přečti `left` a `cycle`.
4. Zadej řetězec deseti vrcholů a potom deset vrcholů bez hran: deset vln po jednom, jedna vlna po deseti.
5. Spusť pokažené varianty a přečti, které vlastnosti nezávislé orákulum u každé jmenuje.

## Co kontroluje nezávislé orákulum

- `wave-is-the-longest-chain`: vlna každého vrcholu je počet hran na nejdelším řetězci závislostí, který v něm končí, nalezeném uvolňováním všech hran; co cyklus zdrží, zůstane, a jmenovaný cyklus je z vlastních hran grafu
- `nothing-waits-in-its-wave`: každá hrana do odebraného vrcholu vede z dřívější vlny a do každého vrcholu za první vlnou vede hrana z vlny těsně před ním
- `cycle-matches-documented-walk`: z možných cyklů ten, který najde dokumentovaná cesta zpět; počty vrcholů, hran a prozkoumaných hran se rovnají nezávislému přepočtu
- `wave-trace-replays`: události jsou dokumentovaná kola na tomto grafu krok po kroku: každý vrchol se uvolní se svou poslední příchozí hranou a odebere se ve své vlně

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností pro model tří faktů o hranách, které odpověď potvrzují. Dokazuje, že když vše, co vede do odebraného vrcholu, bylo odebráno v dřívější vlně, do vrcholu za první vlnou něco vede z vlny těsně předchozí a do každého neodebraného vrcholu vede něco neodebraného, pak je vlna vrcholu počet hran na nejdelším řetězci, který v něm končí; že žádný rozvrh neudělá vrchol dřív než v jeho vlně; že žádný řetězec nespojuje dva vrcholy téže vlny; že žádný odebraný vrchol neleží na orientovaném cyklu; že vrchol zbude právě tehdy, když v něm končí řetězce každé délky; a že dvě potvrzené odpovědi jsou totožné. Potvrzuje také vlny každého referenčního případu, takže každá z těch odpovědí je pro svůj graf jediná potvrzená. Nic nedokazuje, že algorithm.rhai počítá příchozí hrany správně, že zbylé vrcholy konečného grafu obsahují cyklus, ani že orákulum v JavaScriptu nebo funkce waves v Rustu počítají tento model; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## Poznámky pro výuku

Rozdej úkoly skutečného plánu na kartičkách a nech třídu vyložit první vlnu a pak další. Někdo položí kartičku moc brzo, protože jedna z jejích závislostí už je hotová; to je cvičení, které uvolňuje po první hraně. Pak přidej kartičku, která uzavře cyklus, a zeptej se, co uvázlo: víc kartiček než cyklus sám. Skonči mezí: šlo by plán s libovolným počtem pomocníků udělat na méně kol? Nejdelší řetězec říká, že ne.

## Přístupnost

Obrázek má pro každou vlnu jeden sloupec a svůj stav říká textem: kolik událostí je zobrazeno a kolik vrcholů je odebraných, volných a zdržených. Každý vrchol uvádí svůj stav a vlnu a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[0,6],[4,7],[5,7],[6,7],[0,7],[8,5]],"vertices":10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kahn-waves) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/kahn-waves) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/kahn-waves?file=algorithms%2Fkahn-waves%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[0,6],[4,7],[5,7],[6,7],[0,7],[8,5]],"vertices":10}' \| just capabilities invoke algoglyph.kahn-waves -` |
| HTTP | `POST /capabilities/algoglyph.kahn-waves/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kahn-waves` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:094aec6e6faa7499c5d1701bd6bfbdc09b648fa6f63726d92afaa05f827da348` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/kahn-waves/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f89e95ba76db835c0126b91645ffc7476c1fc1659f778cb3fdc8e2e925c7359c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
