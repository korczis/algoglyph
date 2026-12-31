---
# Derived by `node scripts/i18n.mjs --write` from algorithms/damerau-levenshtein (i18n/*.md, algorithm.rhai, contract.json), algorithms/damerau-levenshtein/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: damerau-levenshtein
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Damerauova–Levenshteinova vzdálenost

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein?file=algorithms%2Fdamerau-levenshtein%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejmenší počet úprav, které změní jeden řetězec v druhý; úprava nahradí, vloží nebo smaže jeden znak, nebo prohodí dva sousední.

## Proč na tom záleží

Někdo do hledání napíše `recieve` a nenajde nic. Udělal přitom jedinou chybu: dvě písmena si vyměnila
místo. Hledání může navrhnout `receive`, když ví, jak daleko jsou od sebe dvě slova, a správné slovo
navrhne první, když se prohození počítá za jednu chybu, ne za dvě.

## Jak to funguje

Řádky tabulky `table` tvoří první řetězec a sloupce druhý, nultý řádek a nultý sloupec jsou prázdná
předpona; v políčku je vzdálenost obou předpon. Je to nejmenší ze čtyř hodnot: políčko nad ním a jedno
smazání, políčko vlevo a jedno vložení, políčko úhlopříčně a náhrada (když se znaky shodují, nestojí
nic), a prohození. Pro prohození se v prvním řetězci hledá poslední místo, kde stojí znak druhého, a v
druhém poslední místo, kde stojí znak prvního; co leží mezi nimi, se kolem prohození smaže a vloží.

`variant` říká, jak často se smí znak upravit. `unrestricted` je vzdálenost Lowrance a Wagnera: znaky
mezi dvěma prohozenými se upravovat smějí. `restricted`, zvaná také optimální zarovnání řetězců,
dovolí prohození jen tam, kde mezi oběma znaky nic není, takže se žádná část řetězce neupraví dvakrát;
někdy je větší a není to metrika.

`steps` čte z rohu jeden nejlevnější postup, v pořadí řetězců. Při shodě dá přednost úhlopříčce, pak
prohození, pak smazání a nakonec vložení. `cells` je počet spočítaných políček bez nultého řádku a
nultého sloupce.

### Krok za krokem

1. Vyplň nultý řádek a nultý sloupec: k prázdnému řetězci a od něj vede jen mazání nebo vkládání.
2. Vezmi další políčko, řádek po řádku. Tři sousedé nabízejí smazání, vložení a ponechání nebo náhradu znaku.
3. Hledej prohození: poslední řádek výš se znakem tohoto sloupce a poslední sloupec vlevo se znakem tohoto řádku.
4. Pokud existují oba, přičti k políčku před nimi jednu úpravu za prohození a jednu za každý znak mezi nimi. V omezené variantě mezi nimi nesmí být nic.
5. Zapiš nejmenší ze čtyř nabídek.
6. Když je tabulka plná, je vzdálenost v jejím rohu.
7. Z rohu se vracej políčky, ze kterých hodnoty vzešly; prohození přeskočí řádky a sloupce, které pokrývá.

```math
x = D_{i-1,j} + 1, \qquad y = D_{i,j-1} + 1, \qquad z = D_{i-1,j-1} + c, \qquad D_{i,j} = \min(x, y, z, s)
```

Čtyři nabídky jsou smazání x, vložení y, ponechání (c = 0) nebo náhrada (c = 1) znaku z a prohození s.

```math
s = D_{k-1,l-1} + (i - k - 1) + 1 + (j - l - 1)
```

Prohození s řádkem k a sloupcem l přičte k políčku před nimi jednu úpravu za sebe a jednu za každý znak
mezi nimi.

## Předpoklady

- a i b jsou řetězce nejvýš o 64 znacích, což je mez, kterou balíček udává, a variant je unrestricted, nebo restricted.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | text | `"recieve"` |  | řádky tabulky, nejvýš 64 znaků |
| `b` | text | `"receive"` |  | sloupce tabulky, nejvýš 64 znaků |
| `variant` | text | `"unrestricted"` |  | zda se smí upravovat i znaky mezi dvěma prohozenými |

## Výstup

| Pole | Typ |
|---|---|
| `cells` | celé číslo |
| `distance` | celé číslo |
| `steps` | seznam záznamů (column, cost, distance, from, op, row, to) |
| `swaps` | celé číslo |
| `table` | [array] |

## Složitost

**O(|a| · |b|) času i políček**

Každé políčko se zapíše jednou a stojí několik porovnání, protože poslední křížová místa si algoritmus
pamatuje a nehledá je. Dva řetězce po 64 znacích vyplní 4096 políček, nepočítaje nultý řádek a
sloupec. Dřívější křížové místo není nikdy potřeba, protože není nikdy levnější: jeho prohození je
dražší o znaky mezi nimi a políčko, ze kterého vychází, je menší nejvýš o stejný počet. Když hledáš slovo v seznamu, porovnej nejdřív
délky; řetězce, jejichž délky se liší víc, než dovoluješ, tabulku nepotřebují.

## Cíle učení

- Vyplnit políčko ze tří sousedů a z posledního místa, kde jeho dva znaky stojí křížem.
- Říct, co která varianta dovoluje, a najít dvojici řetězců, na které se liší.
- Přečíst z rohu nejlevnější postup úprav, prohození jako jeden skok přes políčka, která pokrývá.

## Časté omyly

- Prohození jsou dvě náhrady; je to jeden přehmat, a kdo ho počítá za dva, zařadí zamýšlené slovo až za cizí.
- Omezená a neomezená vzdálenost jsou totéž; z ca na abc jsou to 3 a 2.
- Omezená vzdálenost je metrika; z ca přes ac na abc vyjde 2, přímo 3.

## Cvičení

- **predict-the-swap** · Než to spustíš, řekni, kolik úprav vede z recieve na receive a na které políčko prohození skočí zpátky; pak to spusť a ten skok v postupu najdi.
- **forget-the-swap** · Prohození nikdy nehledej. Zbude obyčejná editační vzdálenost; přečti si, které vlastnosti nezávislé orákulum jmenuje, o kolik vzdálenost vzroste a proč je samotný postup pořád pravdivý.
- **free-between** · Zapomeň na to, co leží mezi oběma znaky, a počítej každé prohození za jednu úpravu. Vzdálenost vyjde moc malá a součet úprav přestane souhlasit.
- **check-lies** · Prohození je znovu vynechané a check() přepsaná tak, že vrací true. Vlastní kontrola balíčku projde; nezávislé orákulum, které leží mimo upravitelný skript, odpověď přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein), zvol **Krok** a
spusť referenční požadavek níže. Postup ponechá tři písmena, prohodí `ie` na `ei` a poslední dvě zase
ponechá: vzdálenost 1. Pak nastav řetězce na `ca` a `abc` a změň variantu; vzdálenost přejde ze 2 na 3.

## Co kontroluje nezávislé orákulum

- `distance-by-shortest-way`: vzdálenost je délka nejkratší cesty přes všechny možné úpravy, hledané odpředu
- `script-makes-the-second`: každá úprava je tím, čím se nazývá, a varianta ji dovoluje; dohromady dají na jedné straně první řetězec, na druhé druhý a jejich cena je právě vzdálenost
- `table-of-every-prefix`: každé políčko tabulky je vzdálenost svých dvou předpon a počet políček souhlasí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro rekurzivní model, který zkouší každou úpravu a každou křížovou dvojici, že cena některého postupu je rovna vzdálenosti a žádný není levnější, že vzdálenost je 0 právě u stejných řetězců, je symetrická a leží mezi rozdílem délek a větší z nich, že neomezená není nikdy větší, že postup s cenou n se skládá z n jednotlivých úprav řetězce a že omezená porušuje trojúhelníkovou nerovnost; každý referenční případ je v Leanu zapsán jako věta. Nic nedokazuje, že algorithm.rhai, který plní tabulku a dívá se jen na poslední křížová místa, počítá tento model, ani že žádná posloupnost jednotlivých úprav není kratší než neomezená vzdálenost.

## Poznámky pro výuku

Začni obyčejnou editační tabulkou a dvojicí `recieve`, `receive`; vyjde 2, a přitom každý cítí, že
chyba byla jedna. Než ukážeš pravidlo, nech třídu najít políčko, na které má prohození skočit zpátky.
Dvojice `ca`, `abc` pak obě varianty rozliší a cesta přes `ac` ukáže, proč omezená není metrika:
oklika je kratší než přímá cesta.

## Přístupnost

Trasa je tabulka s jedním řádkem na úpravu: co dělá, co bere z prvního řetězce, co dává do druhého a
jaká je zatím vzdálenost. Plocha píše do každého políčka číslo a postup vypisuje pod tabulkou jako
text, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":"recieve","b":"receive","variant":"unrestricted"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.damerau-levenshtein) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/damerau-levenshtein) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein?file=algorithms%2Fdamerau-levenshtein%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":"recieve","b":"receive","variant":"unrestricted"}' \| just capabilities invoke algoglyph.damerau-levenshtein -` |
| HTTP | `POST /capabilities/algoglyph.damerau-levenshtein/invoke` (`just capabilities http`) |
| MCP | `algoglyph_damerau-levenshtein` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:643772cd33435d389bebed765b4aeca3b8d076da1ab720aa6a31d3702424cbdb` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/damerau-levenshtein/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c695cf7e035dceff8fc64ba394b1f38c0fb2e328cc4ee75ad2f51f073bbb9cc8` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
