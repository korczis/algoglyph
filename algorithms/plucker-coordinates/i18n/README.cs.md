---
# Derived by `node scripts/i18n.mjs --write` from algorithms/plucker-coordinates (i18n/*.md, algorithm.rhai, contract.json), algorithms/plucker-coordinates/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: plucker-coordinates
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Plückerovy souřadnice přímky

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/plucker-coordinates?file=algorithms%2Fplucker-coordinates%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Šest čísel pro přímku v prostoru a z nich to, jak se dvě přímky míjejí: jeden součet šesti součinů, smíšený součin, bez výpočtu průsečíku a bez dělení.

## Proč na tom záleží

Paprsek zasáhne trojúhelník, když všechny tři jeho hrany míjí na stejné straně. Paprsky kamery, osy
kloubů robota i hrany scény jsou přímky v prostoru a milionkrát se u nich ptáme na totéž: na které
straně jedna míjí druhou. Kdo nejdřív počítá nejbližší body, potřebuje dělení, které u rovnoběžek
selže a u skoro rovnoběžných přímek zaokrouhluje. Šest čísel na přímku odpoví jedním součtem součinů.

## Jak to funguje

Přímka je `[x1, y1, z1, x2, y2, z2]`, orientovaná od prvního bodu a k druhému bodu b, na celočíselných
souřadnicích o velikosti nejvýš 50 000. Jejími souřadnicemi jsou směr b − a a moment a × b. Smíšený
součin dvou přímek je směr každé z nich krát moment té druhé. Vede-li první přímka z bodu a do b a druhá
z c do d, je to totéž číslo jako smíšený součin tří vektorů b − a, c − a a d − a. Kladný je, když druhá přímka míjí první
proti směru hodinových ručiček, díváme-li se tak, že první míří na pozorovatele, a záporný, když ji
míjí po směru. Nulový je právě tehdy, když přímky leží v jedné rovině: protínají se v jednom bodě
(`meet`), jsou rovnoběžné (`parallel`), nebo jde o tutéž přímku (`same`), a který z těchto případů
nastal, se přečte z týchž šesti čísel. Každé číslo zůstává pod 2^53, takže se nic nezaokrouhluje tady
ani v programu, který odpověď čte jako čísla typu double.

### Krok za krokem

1. Vezmi přímku procházející body a a b, orientovanou od a k b. Zapiš její směr u = b − a a moment a × b.
2. U dvou přímek vynásob směr každé z nich momentem té druhé, souřadnici po souřadnici, a šest součinů sečti. To je smíšený součin.
3. Kladný součet znamená, že druhá přímka míjí první proti směru hodinových ručiček, když první míří na tebe; záporný znamená po směru.
4. Je-li součet nulový, leží přímky v jedné rovině. Porovnej směry: nejsou-li úměrné, přímky se protínají v jednom bodě.
5. Jsou-li směry úměrné, porovnej týmž poměrem momenty: když souhlasí, jde o jedinou přímku, jinak jsou přímky rovnoběžné.

## Předpoklady

- lines je seznam 2 až 60 přímek [x1, y1, z1, x2, y2, z2] z celých čísel o velikosti nejvýš 50 000, každá prochází dvěma různými body; přímky se smějí protínat, být rovnoběžné i opakovat se.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `lines` | [array] | `[[0, 0, -5, 0, 0, 5], [2, -3, 0, 2, 3, 1], [-2, -3, 1, -2, 3, 0], [-4, 0, 0, 4, 0, 0], [3, 1, 0, 3, 1, 7], [0, 0, 9, 0, 0, 2]]` | nejvýše 60 položek | přímky [x1, y1, z1, x2, y2, z2] procházející dvěma body z celých čísel o velikosti nejvýš 50 000 |

## Výstup

| Pole | Typ |
|---|---|
| `coordinates` | [array] |
| `coplanar` | celé číslo |
| `multiplications` | celé číslo |
| `pairs` | seznam záznamů (i, j, relation, side) |
| `passing` | celé číslo |
| `side_products` | celé číslo |

## Složitost

**O(n) na převod n přímek na šest čísel, pak jeden součet šesti součinů pro každou z n(n − 1)/2 dvojic**

Převod přímky stojí šest násobení a dělá se jednou. Každá dvojice pak stojí šest násobení a pět
sčítání a jen dvojice v jedné rovině o něco víc. Dvojic ale přibývá s druhou mocninou počtu přímek,
takže se ve scéně neporovnává všechno se vším; nejdřív strom krabic rozhodne, ke kterým hranám se
paprsek vůbec může přiblížit. Smíšený součin má asi třikrát tolik číslic co souřadnice. Proto jsou
tu souřadnice omezené na 50 000: do této velikosti je každé číslo celé a double ho uloží přesně.

## Cíle učení

- Zapsat přímku v prostoru šesti čísly, směrem od prvního bodu k druhému a momentem, a říct, proč moment vychází stejně v každém bodě přímky.
- Ze znaménka jednoho součtu šesti součinů přečíst, na které straně druhá přímka míjí první, a spojit to číslo s objemem čtyřstěnu ze čtyř bodů.
- Z týchž šesti čísel rozlišit tři způsoby, jak může být součet nulový: přímky, které se protínají, rovnoběžky a jednu přímku zadanou dvakrát.

## Časté omyly

- Dvě přímky v prostoru se většinou někde protnou; v prostoru se ale většinou míjejí a průsečík je zvláštní případ, kdy je smíšený součin přesně nula.
- Nulový smíšený součin znamená, že se přímky protínají; znamená ale jen, že leží v jedné rovině, a to platí i pro rovnoběžky, které společný bod nemají.
- Šest čísel patří těm dvěma bodům; jiné body téže přímky ale vynásobí všech šest čísel jedním činitelem a s nimi i smíšený součin, takže znaménko zůstane, dokud se směr neobrátí.

## Cvičení

- **half-the-product** · Vynásob jen směr první přímky momentem druhé a druhou polovinu vynech. Spusť to a zjisti, proč teď odpověď závisí na tom, kde leží počátek.
- **zero-means-meet** · Tvrď, že se přímky protínají, kdykoli je smíšený součin nulový, a na směry se nedívej. Spusť to a najdi dvojice, které leží v jedné rovině, a přece se neprotínají v jednom bodě.
- **turned-moment** · Vezmi moment jako b × a místo a × b. Každý smíšený součin změní znaménko; přečti si, které vlastnosti si toho všimnou a která čísla zůstala stejná.
- **check-lies** · Znovu moment jako b × a, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## Experiment

1. Spusť referenční zadání a najdi přímku 0, osu. U každé další přímky odhadni, na které straně ji míjí, a pak si přečti prvních pět dvojic.
2. Spusť `unit-turn`, `turned-around` a `both-reversed`. Řekni, co se znaménkem udělá obrácení jedné přímky a co obrácení obou.
3. Spusť `longer-pieces`: jsou to přímky z `unit-turn`, zadané body vzdálenými 3 a 5. Odkud se bere násobek 15?
4. Spusť `meet-off-the-grid`. Přímky se protínají v bodě (1/2, 1/2, 1/2), ale žádný krok skriptu ten bod nepočítá. Jak to tedy ví?
5. Spusť `miss-by-one-at-the-bound` a `meet-at-the-bound`, které se liší o jednotku v jediné souřadnici velké 50 000, a porovnej oba smíšené součiny.
6. Spusť rozbité varianty a přečti si, co o každé dvojici říká nezávislý soudce.

## Co kontroluje nezávislé orákulum

- `coordinates-hold-both-points`: každá přímka má šest souřadnic: směr od prvního bodu k druhému a moment p × směr, který vychází v obou bodech stejně
- `sides-are-volumes`: pairs obsahuje každou dvojici i < j jednou a po řadě a side je determinant čtyř bodů, šestinásobek orientovaného objemu jejich čtyřstěnu
- `relations-by-rank`: relation odpovídá hodnosti čtyř bodů: 4 a znaménko objemu, 3 pro přímky, které se protínají nebo jsou rovnoběžné, 2 pro tutéž přímku
- `counts-are-the-closed-form`: n(n − 1)/2 smíšených součinů, rozdělených na dvojice míjející se a ležící v jedné rovině, a 6 násobení na přímku, 6 na dvojici, dalších 6 na dvojici v jedné rovině a dalších 6 na rovnoběžnou

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Zralost v Leanu: přeložené důkazy vlastností modelu na celočíselných bodech. Smíšený součin je šestinásobek orientovaného objemu čtyř bodů, jeho znaménko nezávisí na tom, kterými body je orientovaná přímka zadaná, nulový je právě tehdy, když obě přímky leží v jedné rovině, každá z pěti odpovědí padne právě tehdy, když je pravdivá, protínající se přímky mají jen jeden společný bod a při souřadnicích do 50 000 žádný součin ani součet nedosáhne 2^53. Není dokázáno, že tento model počítá algorithm.rhai nebo soudce, ani uvedené počty; shodu Rhai ověřuje soudce, referenční případy a rozbité varianty.

## Poznámky pro výuku

Drž jednu tužku tak, aby ti mířila do oka: vidíš z ní jen bod. Druhou tužkou kolem ní projeď a řekni,
zda bod obchází po směru hodin, nebo proti němu. Otoč první tužku a zeptej se znovu, pak otoč i druhou.
Znaménko se mění s každým otočením, ale prohození obou tužek ho nezmění. Teprve pak napiš šest čísel.
Nulu nech nakonec a nech třídu najít všechny tři způsoby, jak mohou dvě tužky ležet v jedné rovině.

## Přístupnost

Výsledkem je seznam dvojic, u každé jedno číslo a jedno slovo, takže se dá číst i bez obrázku. Každý
krok má popisek, který jmenuje obě přímky, řekne, jak vůči sobě leží, a uvede smíšený součin. Druhá
přímka dvojice je nejen barevná, ale i čárkovaná a rovnoběžka je kroužek tam, kde míjející přímka má
šipku, takže se nic nesděluje jen barvou. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"lines":[[0,0,-5,0,0,5],[2,-3,0,2,3,1],[-2,-3,1,-2,3,0],[-4,0,0,4,0,0],[3,1,0,3,1,7],[0,0,9,0,0,2]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.plucker-coordinates) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/plucker-coordinates) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/plucker-coordinates?file=algorithms%2Fplucker-coordinates%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"lines":[[0,0,-5,0,0,5],[2,-3,0,2,3,1],[-2,-3,1,-2,3,0],[-4,0,0,4,0,0],[3,1,0,3,1,7],[0,0,9,0,0,2]]}' \| just capabilities invoke algoglyph.plucker-coordinates -` |
| HTTP | `POST /capabilities/algoglyph.plucker-coordinates/invoke` (`just capabilities http`) |
| MCP | `algoglyph_plucker-coordinates` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:71dd2f50406edb2d90152dcd76274ab9b3ac06ae4b308c5e500ed148749f07fd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/plucker-coordinates/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f1ebd8c42db60b2a76d573aa7bb15753d74f61fa55bbb052b10e29fc6c4fd1d8` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
