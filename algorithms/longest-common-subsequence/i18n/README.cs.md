---
# Derived by `node scripts/i18n.mjs --write` from algorithms/longest-common-subsequence (i18n/*.md, algorithm.rhai, contract.json), algorithms/longest-common-subsequence/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: longest-common-subsequence
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Nejdelší společná podposloupnost

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence?file=algorithms%2Flongest-common-subsequence%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Nejdelší posloupnost znaků, kterou oba řetězce obsahují ve stejném pořadí, ne nutně těsně za sebou: vyplň tabulku přes všechny dvojice předpon a pak jednu takovou posloupnost přečti zpět od jejího rohu.

## Proč na tom záleží

Nejdelší společná podposloupnost je míra podobnosti za nástrojem `diff`, za porovnáváním sekvencí DNA
a bílkovin i za slučováním dvou upravených verzí textu: co dvě posloupnosti zachovají ve stejném
pořadí, když se všechno ostatní smaže. Zkoušet každou podposloupnost jednoho řetězce stojí 2^m
kontrol; tabulka přes dvojice předpon odpoví v m·n buňkách, protože každá buňka potřebuje jen tři už
vyplněné sousedy. Je to nejjasnější první příklad dynamického programování: exponenciální rekurze,
jejíž podúlohy se překrývají, převedená na tabulku vyplněnou jednou.

## Jak to funguje

Řádky `table` hláskují první řetězec a sloupce druhý, řádek a sloupec 0 jsou prázdná předpona. Buňka drží délku nejdelší společné podposloupnosti obou předpon: o jedna víc než její diagonální soused, když se znaky shodují, jinak větší z buněk nad ní a vlevo od ní. Zpětný průchod začíná v pravém dolním rohu: diagonální krok bere shodný znak, každý jiný krok jde k většímu sousedovi (při rovnosti nahoru); `path` uvádí buňky, kterými prochází, jako [řádek, sloupec]. Posbírané znaky v obráceném pořadí jsou jedna nejdelší společná podposloupnost; může jich být víc stejné délky. Tatáž tabulka s cenami místo délek je editační vzdálenost a globální zarovnání.

### Krok za krokem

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

## Předpoklady

- a a b jsou řetězce o nejvýše 64 znacích, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | text | `"ABCBDAB"` |  | řádky, nejvýše 64 znaků |
| `b` | text | `"BDCABA"` |  | sloupce, nejvýše 64 znaků |

## Výstup

| Pole | Typ |
|---|---|
| `cells` | celé číslo |
| `lcs` | text |
| `length` | celé číslo |
| `matching_cells` | celé číslo |
| `path` | [array] |
| `table` | [array] |

## Složitost

**Θ(mn) času i paměti pro řetězce délek m a n**

Mez počítá buňky tabulky: každá z m·n vnitřních buněk se spočítá jednou v konstantní práci, takže čas
i paměť jsou Θ(mn), 4 096 buněk na mezi 64 znaků každého řetězce. Zpětný průchod přidá nejvýše m + n
kroků. Samotná délka nepotřebuje víc než dva řádky tabulky; svědek potřebuje celou tabulku, nebo
chytřejší rozděl a panuj (Hirschberg), aby se dal přečíst v lineární paměti. Hrubá síla, kterou spouští
vlastní check balíčku, je exponenciální, a proto končí u dvanácti znaků.

## Cíle učení

- Vyplň tabulku přes předpony dvou řetězců ze tří sousedů na buňku.
- Přečti jednu nejdelší společnou podposloupnost zpětným průchodem od rohu.

## Časté omyly

- Zpětný průchod najde jedinou nejdelší společnou podposloupnost; stejně dlouhých jich může být víc a jednu z nich vybere pravidlo pro rovnost.

## Cvičení

- **predict-the-textbook-pair** · Než to spustíš, vyplň ručně tabulku ABCBDAB proti BDCABA a odhadni délku a svědka, kterého zpětný průchod přečte (při rovnosti nahoru); pak to spusť a porovnej každou buňku.
- **take-the-smaller-neighbour** · Pokaz tabulku tak, aby buňka bez shody brala menšího ze svých dvou sousedů, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **left-on-a-tie** · Nech zpětný průchod při rovnosti jít doleva místo nahoru. Svědek je stále nejdelší společná podposloupnost; spusť to a přečti, kterou vlastnost orákulum odmítne a proč je pro opakovatelnou odpověď popsané pravidlo důležité.
- **check-lies** · Tatáž pokažená tabulka, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence), zvol
**Step** a spusť referenční požadavek níže, pak sleduj zpětný průchod buňku po buňce od rohu: každý
zelený, diagonální krok bere znak. Potom oba řetězce prohoď a spusť znovu: délka zůstane 4, ale svědek
se může změnit, protože pravidlo pro rovnost se teď dívá nejdřív na druhý řetězec.

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

## Co kontroluje nezávislé orákulum

- `lcs-length-matches-reference`: délka se rovná délce dvouřádkového dynamického programu napsaného odděleně od balíčku
- `lcs-witness-is-common`: svědek je podposloupností obou řetězců a je stejně dlouhý jako hlášená délka
- `lcs-table-replays`: tabulka má řádek na každou předponu a a sloupec na každou předponu b, její okraje jsou nulové, každá buňka plyne ze svých tří sousedů a její roh je délka
- `lcs-path-replays`: zpětný průchod začíná v rohu, při shodě jde diagonálně, jinak k většímu sousedovi (při rovnosti nahoru), končí na okraji a jeho diagonální kroky hláskují svědka pozpátku
- `lcs-cells-counted`: buněk je m·n a shodných buněk je tolik, kolik je dvojic stejných znaků, přepočteno z řetězců

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní rekurzivní model vrací podposloupnost obou řetězců, od které žádná společná podposloupnost není delší, a délku každého referenčního případu vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho tabulku, zpětný průchod či počty.

## Poznámky pro výuku

Nech žáky vyplnit ručně tabulku 8 × 7 referenční dvojice, než ji spustí, a vypsat každou nejdelší
společnou podposloupnost, kterou najdou: délky 4 jich je několik. Pokažená cvičení staví proti sobě
hlasité a tiché selhání: braní menšího souseda zkrátí odpověď a orákulum jmenuje délku a tabulku,
kdežto krok doleva při rovnosti stále vrací nejdelší společnou podposloupnost a odmítne ho jen přehrání
popsaného zpětného průchodu. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní rekurzivní model
vrací společnou podposloupnost, od které žádná společná podposloupnost není delší, ne že toto Rhai ji
počítá; Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí tabulku jako mřížku buněk a označí každou buňku, do které zpětný průchod došel: zeleně
diagonální krok, který bere znak, jantarově krok k většímu sousedovi. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo kroku, jeho řádek a sloupec a to, zda vzal znak, slovy a
čísly. `path` ve výsledku drží tytéž buňky jako data, takže čtečka obrazovky může zpětný průchod
sledovat buňku po buňce. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":"ABCBDAB","b":"BDCABA"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.longest-common-subsequence) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/longest-common-subsequence) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/longest-common-subsequence?file=algorithms%2Flongest-common-subsequence%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":"ABCBDAB","b":"BDCABA"}' \| just capabilities invoke algoglyph.longest-common-subsequence -` |
| HTTP | `POST /capabilities/algoglyph.longest-common-subsequence/invoke` (`just capabilities http`) |
| MCP | `algoglyph_longest-common-subsequence` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:6791eee2106ade6729d985587d0fd979397217d2ba9a96bf2e1f46b94f8c49da` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/longest-common-subsequence/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:9e71ef3d788d093ab114bd80f1a2a209484111788d07d1bbe856b1d67ba5b6df` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
