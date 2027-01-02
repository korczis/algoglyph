---
schema: algoglyph.i18n/v1
id: tarjan-scc
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:a5a907be97c7bf3b"
  summary: "sha256:45b6f605a365ee03"
  explanation: "sha256:c3ac55416d7fa373"
  complexity: "sha256:2f838c97687d0598"
  exercise.another-numbering: "sha256:ede805e6d961e7c0"
  exercise.look-at-finished-vertices: "sha256:6ca86e921c9c4793"
  exercise.keep-it-from-the-parent: "sha256:811ecffb68d316ae"
  exercise.check-lies: "sha256:561ba41a437cd47b"
  precondition.digraph-in-range: "sha256:de0a7287e4289434"
  property.components-by-mutual-reachability: "sha256:29dad41274ebc823"
  property.none-into-a-later-component: "sha256:6812c07d6ca8ffb6"
  property.components-match-documented-search: "sha256:c3cdd8a0a636da3a"
  property.low-link-trace-replays: "sha256:e650bdc2a4a49077"
  formal.scope: "sha256:822aff1887c2665a"
  param.edges: "sha256:b8aa20789a910545"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:696c25141378c6a5"
  steps: "sha256:0677f25a68d30bcf"
  complexity-interpretation: "sha256:38ebaa491ac88212"
  experiment: "sha256:648917f1c6cd9d32"
  teaching: "sha256:94d2ca25936ac6ae"
  accessibility: "sha256:e35673c9a82e7e73"
  objective.pop-as-completed: "sha256:9d899a794842769b"
  objective.waiting-stack: "sha256:d0bf4ab1fd54460d"
  objective.reverse-topological: "sha256:88e08dc630a0a44b"
  misconception.low-link-is-any-number: "sha256:9dfdd626b7a510fc"
  misconception.one-low-link: "sha256:45acf661f12aa1ff"
  misconception.component-is-a-cycle: "sha256:2e7db533f28265e2"
  misconception.one-way-is-enough: "sha256:638a2476a77f371a"
identical: [complexity]
---

## title

Silně souvislé komponenty (Tarjan)

## summary

Rozdělí vrcholy orientovaného grafu na silně souvislé komponenty, největší množiny, ve kterých se z každého vrcholu dá po hranách dojít do každého jiného: jedním Tarjanovým prohledáváním do hloubky.

## explanation

Když hledání vstoupí do vrcholu, dá mu další číslo objevení a vrchol čeká na druhém zásobníku. Jeho dolní odkaz (low link) je nejmenší číslo objevení, které zatím potkal jeho podstrom přes vrcholy, jež ještě čekají. Vrchol, kterému dolní odkaz zůstane roven vlastnímu číslu, je kořenem komponenty; tvoří ji on a vše, co leží na druhém zásobníku nad ním. Hledání začínají z vrcholů ve vzestupném pořadí a hrany každého vrcholu sledují v pořadí, v jakém jsou vypsané, takže se každá hrana prozkoumá jednou.

`component` dává každému vrcholu číslo jeho komponenty v pořadí, v jakém se komponenty odebírají; `components` vypisuje členy každé z nich vzestupně. Do komponenty odebrané později nevede žádná hrana, takže čísla čtená pozpátku jsou topologickým uspořádáním komponent. `later` počítá hrany, které by to porušily: na každém grafu 0. `cyclic` vypisuje komponenty, které obsahují orientovaný cyklus: ty se dvěma a více vrcholy a jednotlivé vrcholy s hranou do sebe. Každý řádek `events` je vstup do vrcholu s číslem objevení, snížení dolního odkazu, nebo odebrání vrcholu s číslem jeho komponenty.

## complexity

O(V + E)

## exercise.another-numbering

Spouštěj hledání od posledního vrcholu dolů místo od 0 nahoru. Komponenty jsou stejné množiny a z žádné nevede hrana do té, která se odebere později, jen mají jiná čísla; přečti, které vlastnosti stále platí a které mluví jen o dokumentovaném hledání.

## exercise.look-at-finished-vertices

Dovol, aby dolní odkaz snížila i hrana do vrcholu, který už je odebraný. Najdi vrchol, který se pak nikdy nestane kořenem, a řekni, která hotová komponenta ho zmátla.

## exercise.keep-it-from-the-parent

Když se vrchol dokončí, nepředávej jeho dolní odkaz rodiči. Na cyklu vidí hranu zpět jen poslední vrchol; přečti, co se stane s těmi před ním.

## exercise.check-lies

Dolní odkaz se zase nepředává rodiči, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.digraph-in-range

vertices je celé číslo od 1 do 300 a edges je seznam nejvýše 3000 dvojic [odkud, kam], oba konce v rozsahu 0 až vertices − 1; smyčky, opakované hrany i cykly jsou povolené.

## property.components-by-mutual-reachability

dva vrcholy sdílejí komponentu právě tehdy, když prohledávání do šířky z každého z nich dojde do toho druhého; seznamy, největší komponenta i komponenty s cyklem říkají totéž

## property.none-into-a-later-component

žádná hrana nevede do komponenty odebrané později a hrany mezi komponentami jsou spočítané

## property.components-match-documented-search

z mnoha možných číslování to, které dává dokumentované hledání: starty od vrcholu 0 nahoru, hrany v pořadí vstupu; počty se rovnají nezávislému přepočtu

## property.low-link-trace-replays

události jsou dokumentované hledání na tomto grafu krok po kroku: vstup do každého vrcholu s jeho číslem, každé snížení dolního odkazu, odebrání každého vrcholu s jeho komponentou

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností pro model dvou lineárních kontrol, které odpověď potvrzují. Dokazuje, že když žádná hrana nevede do komponenty s větším číslem a uvnitř každé komponenty jeden vrchol dosáhne na všechny ostatní a oni na něj, sdílejí dva vrcholy číslo právě tehdy, když se dosáhnou navzájem; že dvě potvrzené odpovědi dávají dohromady tytéž vrcholy; že cesty mezi dvěma komponentami vedou jen jedním směrem, od většího čísla k menšímu; že vrchol leží na orientovaném cyklu právě tehdy, když má jeho komponenta další vrchol nebo z něj vede hrana do něj samého; že každá správná odpověď takto očíslovaná je potvrzená; a že spuštění obou kontrol na konečném grafu jeho odpověď potvrzuje, což dělá pro každý referenční případ. Nic nedokazuje, že algorithm.rhai provádí Tarjanovo hledání správně, ani že orákulum v JavaScriptu nebo funkce strong_components v Rustu počítají tento model; Rhai je testován na shodu orákulem, referenčními případy a pokaženými variantami.

## param.edges

orientované hrany [odkud, kam]

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Úkol čeká na druhý, druhý na třetí a třetí na první. Pořadí práce neexistuje a ze seznamu úkolů není vidět proč. Silně souvislé komponenty to ukážou: každá komponenta s více než jedním úkolem je skupina, která čeká sama na sebe, a vše mimo takové skupiny se dá seřadit. Stejná otázka najde firmy, které se vlastní dokola, i moduly, které se navzájem importují.

## steps

1. Projdi vrcholy od 0 nahoru a z každého, do kterého se ještě nevstoupilo, spusť prohledávání do hloubky.
2. Při vstupu dej vrcholu další číslo objevení, na totéž číslo nastav jeho dolní odkaz a polož ho na čekací zásobník.
3. Procházej jeho hrany v pořadí, v jakém jsou vypsané. Hrana k vrcholu, do kterého se ještě nevstoupilo: vstup do něj.
4. Hrana k vrcholu, který ještě čeká: sniž dolní odkaz na jeho číslo objevení, pokud je menší. Hrana k už odebranému vrcholu: pokračuj.
5. Když vrcholu nezbývá žádná hrana a jeho dolní odkaz se stále rovná vlastnímu číslu, je kořenem komponenty: odeber z čekacího zásobníku vrcholy až po něj, včetně jeho.
6. Potom předej dolní odkaz vrcholu, odkud hledání přišlo, a sniž jeho, pokud je větší.

```math
l_v \leftarrow \min(l_v, n_u), \qquad l_p \leftarrow \min(l_p, l_v)
```

Hrana z v do dosud čekajícího vrcholu u sníží dolní odkaz l na číslo objevení n vrcholu u. Dokončený v
předá svůj dolní odkaz vrcholu p, ze kterého prohledávání přišlo.

## complexity-interpretation

Do každého vrcholu se jednou vstoupí, jednou čeká a jednou se odebere a každá vypsaná hrana se prozkoumá jednou, takže práce roste s V + E. `edges_examined` se vždy rovná počtu hran. `most_waiting` je největší počet vrcholů, které čekaly najednou; to je vše, co si hledání musí pamatovat kromě své cesty, a na kruhu jsou to všechny.

## experiment

1. Spusť referenční graf a projdi záznam krok po kroku: jako první se odebere kruh 3, 4, 5 s číslem 0, protože z něj nic nevede ven.
2. Přidej hranu `[5, 6]`. Kruh 3, 4, 5 a dvojice 6, 7 na sebe teď navzájem dosáhnou a stane se z nich jedna komponenta.
3. Místo ní přidej hranu `[4, 0]` a přečti, které komponenty se spojí.
4. Přeházej hrany. Množiny zůstanou stejné, jejich čísla se mohou změnit.
5. Spusť pokažené varianty a přečti, které vlastnosti nezávislé orákulum u každé jmenuje.

## teaching

Začni obrázkem a dřív, než cokoli pojmenuješ, se zeptej, které vrcholy se dostanou k sobě navzájem a zpět. Pak se ptej, čeho si může všimnout jediné hledání: hrana zpět k vrcholu, který ještě čeká, dokazuje, že vše, do čeho se od té doby vstoupilo, patří k sobě. Nejtěžší je pochopit, proč se dokončené vrcholy musí přehlížet; cvičení, které se na ně dívá, spojí komponentu s takovou, která na ni nikdy nedosáhne. Skonči kontrolou: jak si být odpovědí jistý bez opakování hledání.

## accessibility

Obrázek říká svůj stav textem: kolik událostí je zobrazeno, kolik vrcholů čeká a kolik komponent je hotových; každý vrchol navíc uvádí, zda se do něj nevstoupilo, zda čeká (s číslem a dolním odkazem), nebo je odebraný (s komponentou). Každá událost má popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## objective.pop-as-completed

Odebírat každou silně souvislou komponentu ve chvíli, kdy je celá, jedním prohledáváním do hloubky, zásobníkem a dolními odkazy.

## objective.waiting-stack

Sledovat, jak vrcholy čekají na zásobníku komponent a barvu své komponenty dostanou, až když se odebere celá, ve chvíli, kdy hledání opouští její kořen, vrchol s dolním odkazem rovným vlastnímu číslu objevení.

## objective.reverse-topological

Vidět, že komponenty vycházejí v opačném topologickém pořadí: z žádné nevede hrana do té, která se odebere po ní.

## misconception.low-link-is-any-number

Dolní odkaz je nejmenší číslo objevení, na které se z vrcholu dá dosáhnout; dívá se jen na vrcholy, které ještě čekají, protože už odebraný vrchol patří k hotové komponentě.

## misconception.one-low-link

Všechny vrcholy komponenty skončí se stejným dolním odkazem; jen kořen ho má rovný vlastnímu číslu a ostatní se shodovat nemusí.

## misconception.component-is-a-cycle

Komponenta je cyklus; může obsahovat mnoho cyklů se společnými vrcholy, nebo být jediným vrcholem, který na žádném cyklu neleží.

## misconception.one-way-is-enough

Dva vrcholy spojené cestou jsou v jedné komponentě; je potřeba i cesta zpátky.
