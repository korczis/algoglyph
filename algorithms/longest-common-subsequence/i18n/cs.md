---
schema: algoglyph.i18n/v1
id: longest-common-subsequence
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:8457db3889003820"
  summary: "sha256:161211e622122951"
  explanation: "sha256:c193e0cc0dcf907f"
  complexity: "sha256:dd6406134b7d92c9"
  exercise.predict-the-textbook-pair: "sha256:5bbf7f0fe95abfd4"
  exercise.take-the-smaller-neighbour: "sha256:db933bd4050c32d9"
  exercise.left-on-a-tie: "sha256:aa9e1bf0c663c87e"
  exercise.check-lies: "sha256:1da09c8992c76dc7"
  precondition.lcs-strings-at-most-64: "sha256:a3cd04ff2375b967"
  property.lcs-length-matches-reference: "sha256:2ba1848d6ead63b2"
  property.lcs-witness-is-common: "sha256:9fd38b234abaab7d"
  property.lcs-table-replays: "sha256:29c07630640e6691"
  property.lcs-path-replays: "sha256:c3080aea7eb473de"
  property.lcs-cells-counted: "sha256:08100701edfe77b4"
  formal.scope: "sha256:cf1d1dd64a4aacad"
  param.a: "sha256:f7099fa815cbea61"
  param.b: "sha256:8d790613cc8a12a2"
  motivation: "sha256:06b6846a97f2f4d2"
  steps: "sha256:a6e6a642a972422d"
  complexity-interpretation: "sha256:648df7daa0f19902"
  experiment: "sha256:74d198b17e0a6d81"
  teaching: "sha256:138ca3c29a11e1f3"
  accessibility: "sha256:585b3a0312a422eb"
  objective.fill-the-table: "sha256:7070c0cde2e41b27"
  objective.read-the-traceback: "sha256:4fb15f8e1f2a9315"
  misconception.only-one-answer: "sha256:23ce1f17383676c2"
---

## title

Nejdelší společná podposloupnost

## summary

Nejdelší posloupnost znaků, kterou oba řetězce obsahují ve stejném pořadí, ne nutně těsně za sebou: vyplň tabulku přes všechny dvojice předpon a pak jednu takovou posloupnost přečti zpět od jejího rohu.

## explanation

Řádky `table` hláskují první řetězec a sloupce druhý, řádek a sloupec 0 jsou prázdná předpona. Buňka drží délku nejdelší společné podposloupnosti obou předpon: o jedna víc než její diagonální soused, když se znaky shodují, jinak větší z buněk nad ní a vlevo od ní. Zpětný průchod začíná v pravém dolním rohu: diagonální krok bere shodný znak, každý jiný krok jde k většímu sousedovi (při rovnosti nahoru); `path` uvádí buňky, kterými prochází, jako [řádek, sloupec]. Posbírané znaky v obráceném pořadí jsou jedna nejdelší společná podposloupnost; může jich být víc stejné délky. Tatáž tabulka s cenami místo délek je editační vzdálenost a globální zarovnání.

## complexity

Θ(mn) času i paměti pro řetězce délek m a n

## exercise.predict-the-textbook-pair

Než to spustíš, vyplň ručně tabulku ABCBDAB proti BDCABA a odhadni délku a svědka, kterého zpětný průchod přečte (při rovnosti nahoru); pak to spusť a porovnej každou buňku.

## exercise.take-the-smaller-neighbour

Pokaz tabulku tak, aby buňka bez shody brala menšího ze svých dvou sousedů, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.left-on-a-tie

Nech zpětný průchod při rovnosti jít doleva místo nahoru. Svědek je stále nejdelší společná podposloupnost; spusť to a přečti, kterou vlastnost orákulum odmítne a proč je pro opakovatelnou odpověď popsané pravidlo důležité.

## exercise.check-lies

Tatáž pokažená tabulka, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.lcs-strings-at-most-64

a a b jsou řetězce o nejvýše 64 znacích, tedy deklarovaná mez balíčku.

## property.lcs-length-matches-reference

délka se rovná délce dvouřádkového dynamického programu napsaného odděleně od balíčku

## property.lcs-witness-is-common

svědek je podposloupností obou řetězců a je stejně dlouhý jako hlášená délka

## property.lcs-table-replays

tabulka má řádek na každou předponu a a sloupec na každou předponu b, její okraje jsou nulové, každá buňka plyne ze svých tří sousedů a její roh je délka

## property.lcs-path-replays

zpětný průchod začíná v rohu, při shodě jde diagonálně, jinak k většímu sousedovi (při rovnosti nahoru), končí na okraji a jeho diagonální kroky hláskují svědka pozpátku

## property.lcs-cells-counted

buněk je m·n a shodných buněk je tolik, kolik je dvojic stejných znaků, přepočteno z řetězců

## formal.scope

Lean dokazuje, že jeho vlastní rekurzivní model vrací podposloupnost obou řetězců, od které žádná společná podposloupnost není delší, a délku každého referenčního případu vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho tabulku, zpětný průchod či počty.

## param.a

řádky, nejvýše 64 znaků

## param.b

sloupce, nejvýše 64 znaků

## motivation

Nejdelší společná podposloupnost je míra podobnosti za nástrojem `diff`, za porovnáváním sekvencí DNA
a bílkovin i za slučováním dvou upravených verzí textu: co dvě posloupnosti zachovají ve stejném
pořadí, když se všechno ostatní smaže. Zkoušet každou podposloupnost jednoho řetězce stojí 2^m
kontrol; tabulka přes dvojice předpon odpoví v m·n buňkách, protože každá buňka potřebuje jen tři už
vyplněné sousedy. Je to nejjasnější první příklad dynamického programování: exponenciální rekurze,
jejíž podúlohy se překrývají, převedená na tabulku vyplněnou jednou.

## steps

1. Vytvoř tabulku o (m + 1) × (n + 1) buňkách, řádky pro předpony `a`, sloupce pro předpony `b`; řádek 0 a sloupec 0 zůstávají 0, prázdná předpona.
2. Vyplňuj buňky po řádcích: když se znak řádku i a sloupce j shoduje, buňka je o jedna větší než její diagonální soused.
3. Jinak je buňka větší z buňky nad ní a buňky vlevo od ní.
4. Pravý dolní roh je délka nejdelší společné podposloupnosti.
5. Jdi zpět od rohu: při shodě udělej diagonální krok a vezmi znak; jinak jdi k většímu sousedovi, při rovnosti nahoru, dokud nedojdeš k okraji. Vzaté znaky čtené pozpátku jsou jedna nejdelší společná podposloupnost.

```math
x = L_{i-1,j-1} + 1, \qquad y = \max(L_{i-1,j}, L_{i,j-1}), \qquad L_{i,j} = \begin{cases} x & a_i = b_j \\ y & a_i \ne b_j \end{cases}
```

Kde se oba znaky shodují, je buňka x, o jedna větší než její diagonální soused; jinde je to y, větší z
buňky nad ní a buňky vlevo.

## complexity-interpretation

Mez počítá buňky tabulky: každá z m·n vnitřních buněk se spočítá jednou v konstantní práci, takže čas
i paměť jsou Θ(mn), 4 096 buněk na mezi 64 znaků každého řetězce. Zpětný průchod přidá nejvýše m + n
kroků. Samotná délka nepotřebuje víc než dva řádky tabulky; svědek potřebuje celou tabulku, nebo
chytřejší rozděl a panuj (Hirschberg), aby se dal přečíst v lineární paměti. Hrubá síla, kterou spouští
vlastní check balíčku, je exponenciální, a proto končí u dvanácti znaků.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence), zvol
**Step** a spusť referenční požadavek níže, pak sleduj zpětný průchod buňku po buňce od rohu: každý
zelený, diagonální krok bere znak. Potom oba řetězce prohoď a spusť znovu: délka zůstane 4, ale svědek
se může změnit, protože pravidlo pro rovnost se teď dívá nejdřív na druhý řetězec.

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

## teaching

Nech žáky vyplnit ručně tabulku 8 × 7 referenční dvojice, než ji spustí, a vypsat každou nejdelší
společnou podposloupnost, kterou najdou: délky 4 jich je několik. Pokažená cvičení staví proti sobě
hlasité a tiché selhání: braní menšího souseda zkrátí odpověď a orákulum jmenuje délku a tabulku,
kdežto krok doleva při rovnosti stále vrací nejdelší společnou podposloupnost a odmítne ho jen přehrání
popsaného zpětného průchodu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní rekurzivní model
vrací společnou podposloupnost, od které žádná společná podposloupnost není delší, ne že toto Rhai ji
počítá; Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí tabulku jako mřížku buněk a označí každou buňku, do které zpětný průchod došel: zeleně
diagonální krok, který bere znak, jantarově krok k většímu sousedovi. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo kroku, jeho řádek a sloupec a to, zda vzal znak, slovy a
čísly. `path` ve výsledku drží tytéž buňky jako data, takže čtečka obrazovky může zpětný průchod
sledovat buňku po buňce. Posuvník Step se ovládá šipkami.

## objective.fill-the-table

Vyplň tabulku přes předpony dvou řetězců ze tří sousedů na buňku.

## objective.read-the-traceback

Přečti jednu nejdelší společnou podposloupnost zpětným průchodem od rohu.

## misconception.only-one-answer

Zpětný průchod najde jedinou nejdelší společnou podposloupnost; stejně dlouhých jich může být víc a jednu z nich vybere pravidlo pro rovnost.
