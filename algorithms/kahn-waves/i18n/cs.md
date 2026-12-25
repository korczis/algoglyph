---
schema: algoglyph.i18n/v1
id: kahn-waves
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
identical: [complexity]
translates:
  title: "sha256:97d23d9b871d8604"
  summary: "sha256:a51c0c56c154cb9e"
  explanation: "sha256:50c67f27194c207e"
  complexity: "sha256:2f838c97687d0598"
  exercise.free-by-the-first: "sha256:7601d8993ce6a932"
  exercise.skip-a-wave: "sha256:bb07b2c5f1459673"
  exercise.any-cycle: "sha256:32601e7c98afea74"
  exercise.check-lies: "sha256:996dc22c0ff5a1a9"
  precondition.digraph-in-range: "sha256:de0a7287e4289434"
  property.wave-is-the-longest-chain: "sha256:66aa2da732a217da"
  property.nothing-waits-in-its-wave: "sha256:65d3ddf348fa71d4"
  property.cycle-matches-documented-walk: "sha256:8d4f9c60f6e90f89"
  property.wave-trace-replays: "sha256:b409640e05a3ace0"
  formal.scope: "sha256:da5e110f4e4aefad"
  param.edges: "sha256:7d0694682c5090f3"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:079cbe6f4d9a651d"
  steps: "sha256:730208c1bed889c1"
  complexity-interpretation: "sha256:0a062c5c4e26f6f5"
  experiment: "sha256:dc31acdb2019d8e5"
  teaching: "sha256:7546f906616b00ba"
  accessibility: "sha256:2a9bd8f6af6ae9ed"
  objective.rounds-are-waves: "sha256:79144364002d90cd"
  objective.width-of-a-wave: "sha256:9f219066c3807db3"
  objective.waves-and-chain: "sha256:e2e14aa46e8900b9"
  misconception.waits-for-the-last: "sha256:1c3d76f06bbeb7e1"
  misconception.as-many-workers: "sha256:53cdcce8a4754fa1"
  misconception.behind-the-cycle: "sha256:0bea76c5a81250e6"
  misconception.listed-twice: "sha256:34b916beae2a7e5b"
---

## title

Kahnův algoritmus a souběžné vlny

## summary

Odebírá naráz všechny vrcholy, do kterých nevede žádná hrana, a opakuje to: každé kolo je vlna, jejíž vrcholy na sobě nezávisejí, takže se dají udělat současně.

## explanation

Hrana [odkud, kam] říká, že `kam` závisí na `odkud`. První vlnu tvoří vrcholy, do kterých nic nevede. S vlnou zmizí i hrany, které z ní vycházejí, a vrcholy, kterým nezbyla žádná příchozí hrana, jsou další vlna. Vlna vrcholu je počet hran na nejdelším řetězci závislostí, který v něm končí, takže nic nejde udělat dřív než ve své vlně a nic v ní nemusí čekat déle.

Vrchol na orientovaném cyklu, nebo za ním, svou poslední příchozí hranu nikdy neztratí: jeho `wave` je −1 a je uvedený v `left`. `cycle` pak jmenuje jeden cyklus, z každého vrcholu vede hrana do následujícího a z posledního do prvního; najde se cestou zpět od nejmenšího zbylého vrcholu, vždy po první hraně z jiného zbylého vrcholu. `waves` vypisuje vrcholy každé vlny vzestupně a `widest` je velikost té největší: nejvíc, co může běžet najednou, když každý úkol trvá jeden krok. Každý řádek `events` je vrchol, který se uvolnil, protože zmizela jeho poslední příchozí hrana, nebo vrchol odebraný ve své vlně.

## complexity

O(V + E)

## exercise.free-by-the-first

Uvolni vrchol hned, jak zmizí první z jeho příchozích hran. Najdi vrchol, který teď běží současně s něčím, na čem závisí, a řekni, kterou hranu orákulum jmenuje.

## exercise.skip-a-wave

Zařaď každý uvolněný vrchol o dvě vlny dál místo do té následující. Pořadí stále respektuje každou závislost; přečti, která vlastnost říká, že něco čeká zbytečně.

## exercise.any-cycle

Na grafu s cyklem vyjmenuj cyklus z druhého konce, po každém vrcholu ten, na který čeká. Přečti, proč ho orákulum odmítne, i když jsou vrcholy správné.

## exercise.check-lies

Vrchol se zase uvolní po první příchozí hraně, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.digraph-in-range

vertices je celé číslo od 1 do 300 a edges je seznam nejvýše 3000 dvojic [odkud, kam], oba konce v rozsahu 0 až vertices − 1; smyčky, opakované hrany i cykly jsou povolené.

## property.wave-is-the-longest-chain

vlna každého vrcholu je počet hran na nejdelším řetězci závislostí, který v něm končí, nalezeném uvolňováním všech hran; co cyklus zdrží, zůstane, a jmenovaný cyklus je z vlastních hran grafu

## property.nothing-waits-in-its-wave

každá hrana do odebraného vrcholu vede z dřívější vlny a do každého vrcholu za první vlnou vede hrana z vlny těsně před ním

## property.cycle-matches-documented-walk

z možných cyklů ten, který najde dokumentovaná cesta zpět; počty vrcholů, hran a prozkoumaných hran se rovnají nezávislému přepočtu

## property.wave-trace-replays

události jsou dokumentovaná kola na tomto grafu krok po kroku: každý vrchol se uvolní se svou poslední příchozí hranou a odebere se ve své vlně

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností pro model tří faktů o hranách, které odpověď potvrzují. Dokazuje, že když vše, co vede do odebraného vrcholu, bylo odebráno v dřívější vlně, do vrcholu za první vlnou něco vede z vlny těsně předchozí a do každého neodebraného vrcholu vede něco neodebraného, pak je vlna vrcholu počet hran na nejdelším řetězci, který v něm končí; že žádný rozvrh neudělá vrchol dřív než v jeho vlně; že žádný řetězec nespojuje dva vrcholy téže vlny; že žádný odebraný vrchol neleží na orientovaném cyklu; že vrchol zbude právě tehdy, když v něm končí řetězce každé délky; a že dvě potvrzené odpovědi jsou totožné. Potvrzuje také vlny každého referenčního případu, takže každá z těch odpovědí je pro svůj graf jediná potvrzená. Nic nedokazuje, že algorithm.rhai počítá příchozí hrany správně, že zbylé vrcholy konečného grafu obsahují cyklus, ani že orákulum v JavaScriptu nebo funkce waves v Rustu počítají tento model; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## param.edges

orientované hrany [odkud, kam]: kam závisí na odkud

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Plán má sto úkolů a některé čekají na jiné. Každé ráno jsou důležité dvě otázky: co může začít hned a co nezačne nikdy, protože to čeká samo na sebe? Vlny odpovídají na obě. První vlna je to, co na nic nečeká, další to, co ta první uvolní, a kam žádná vlna nedojde, to drží cyklus, který musí někdo rozpojit. Používají to nástroje pro sestavení, plánovače i týmy.

## steps

1. U každého vrcholu spočítej hrany, které do něj vedou.
2. Každý vrchol bez příchozí hrany dej do vlny 0.
3. Ber vrcholy současné vlny vzestupně a u každého odeber hrany, které z něj vycházejí.
4. Vrchol, který právě ztratil poslední příchozí hranu, je volný: dej ho do další vlny.
5. Když je současná vlna hotová, pokračuj další, dokud není vlna prázdná.
6. Vrcholy, které stále čekají, jsou na cyklu nebo za ním. Od nejmenšího z nich jdi zpět po hranách z jiných čekajících; první vrchol, na který narazíš podruhé, uzavírá cyklus.

## complexity-interpretation

Každá hrana se jednou započítá na začátku a nejvýš jednou odebere, takže práce roste s V + E. `edges_examined` počítá odebrané hrany: bez cyklu všechny, jinak méně, protože hran vycházejících ze zdržených vrcholů se nic nedotkne. Počet vln je nejmenší počet kol, ve kterých se dá vše udělat, ať je pracovníků kolik chce.

## experiment

1. Spusť referenční graf. Z vrcholu 0 vede hrana rovnou do 7, a přesto je 7 ve vlně 3: rozhoduje delší cesta přes 2 a 4.
2. Odeber hranu `[8, 5]` a spusť znovu. Nic se nepohne, protože 5 stejně čeká na 3.
3. Přidej hranu `[7, 3]`. Teď na sebe navzájem čekají 3, 4, 5 a 7; přečti `left` a `cycle`.
4. Zadej řetězec deseti vrcholů a potom deset vrcholů bez hran: deset vln po jednom, jedna vlna po deseti.
5. Spusť pokažené varianty a přečti, které vlastnosti nezávislé orákulum u každé jmenuje.

## teaching

Rozdej úkoly skutečného plánu na kartičkách a nech třídu vyložit první vlnu a pak další. Někdo položí kartičku moc brzo, protože jedna z jejích závislostí už je hotová; to je cvičení, které uvolňuje po první hraně. Pak přidej kartičku, která uzavře cyklus, a zeptej se, co uvázlo: víc kartiček než cyklus sám. Skonči mezí: šlo by plán s libovolným počtem pomocníků udělat na méně kol? Nejdelší řetězec říká, že ne.

## accessibility

Obrázek má pro každou vlnu jeden sloupec a svůj stav říká textem: kolik událostí je zobrazeno a kolik vrcholů je odebraných, volných a zdržených. Každý vrchol uvádí svůj stav a vlnu a každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## objective.rounds-are-waves

Odebrat naráz všechny vrcholy bez příchozích hran, takže každé kolo je vlna, jejíž úkoly mohou běžet současně.

## objective.width-of-a-wave

Přečíst šířku každé vlny jako největší počet úkolů, které by mohly běžet najednou, kdyby každý trval jeden krok.

## objective.waves-and-chain

Dát počet vln do souvislosti se závislostmi: je o jednu větší než počet hran na nejdelším řetězci závislostí.

## misconception.waits-for-the-last

Vrchol může začít, když je hotová první z jeho závislostí; čeká na poslední, takže rozhoduje nejdelší cesta k němu, ne nejkratší.

## misconception.as-many-workers

Každý takový plán potřebuje tolik pracovníků, kolik má nejširší vlna; s tolika skončí nejdřív a s méně později, ale stejně správně.

## misconception.behind-the-cycle

Nikdy nejde udělat jen vrcholy na cyklu; čeká na něj i vše za ním.

## misconception.listed-twice

Závislost uvedená dvakrát drží vrchol dvakrát déle; obě kopie zmizí najednou, jakmile se odebere to, odkud vedou.
