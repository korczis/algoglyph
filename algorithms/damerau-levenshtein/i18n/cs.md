---
schema: algoglyph.i18n/v1
id: damerau-levenshtein
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:41b372947d34b102"
  summary: "sha256:eccd21abf3fa3d6e"
  explanation: "sha256:232df58833537bea"
  complexity: "sha256:d9be87e07ba78c61"
  exercise.predict-the-swap: "sha256:d03b75864ec22108"
  exercise.forget-the-swap: "sha256:a70e6e155b6cb6f6"
  exercise.free-between: "sha256:5aa21e32ebc25aac"
  exercise.check-lies: "sha256:a90baeadb104f08b"
  precondition.edit-strings-at-most-64: "sha256:c864b27ba07e3ca4"
  property.distance-by-shortest-way: "sha256:49954978a7eda2fc"
  property.script-makes-the-second: "sha256:da1b9f140c7156ed"
  property.table-of-every-prefix: "sha256:a1605f51eaff9113"
  formal.scope: "sha256:d48c62c3af6afc5b"
  param.a: "sha256:f7099fa815cbea61"
  param.b: "sha256:8d790613cc8a12a2"
  param.variant: "sha256:8df3c982a839e845"
  motivation: "sha256:dfd493c1eafe825a"
  steps: "sha256:db417e787cc84e32"
  complexity-interpretation: "sha256:805f207f1153a9b1"
  experiment: "sha256:4fc4ef0ed686195b"
  teaching: "sha256:981ff67dce9f0c26"
  accessibility: "sha256:7a59ee1a1822ad5c"
  objective.four-offers: "sha256:5c77142cf8ef1a31"
  objective.two-variants: "sha256:dfdfbe96f6e3bd4c"
  objective.read-the-script: "sha256:2357cbd275914471"
  misconception.two-replacements: "sha256:a726248b8a708473"
  misconception.same-distance: "sha256:d7f64b45e9f33c7d"
  misconception.a-metric: "sha256:d1c0914da91220b1"
---

## title

Damerauova–Levenshteinova vzdálenost

## summary

Nejmenší počet úprav, které změní jeden řetězec v druhý; úprava nahradí, vloží nebo smaže jeden znak, nebo prohodí dva sousední.

## explanation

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

## complexity

O(|a| · |b|) času i políček

## exercise.predict-the-swap

Než to spustíš, řekni, kolik úprav vede z recieve na receive a na které políčko prohození skočí zpátky; pak to spusť a ten skok v postupu najdi.

## exercise.forget-the-swap

Prohození nikdy nehledej. Zbude obyčejná editační vzdálenost; přečti si, které vlastnosti nezávislé orákulum jmenuje, o kolik vzdálenost vzroste a proč je samotný postup pořád pravdivý.

## exercise.free-between

Zapomeň na to, co leží mezi oběma znaky, a počítej každé prohození za jednu úpravu. Vzdálenost vyjde moc malá a součet úprav přestane souhlasit.

## exercise.check-lies

Prohození je znovu vynechané a check() přepsaná tak, že vrací true. Vlastní kontrola balíčku projde; nezávislé orákulum, které leží mimo upravitelný skript, odpověď přesto odmítne.

## precondition.edit-strings-at-most-64

a i b jsou řetězce nejvýš o 64 znacích, což je mez, kterou balíček udává, a variant je unrestricted, nebo restricted.

## property.distance-by-shortest-way

vzdálenost je délka nejkratší cesty přes všechny možné úpravy, hledané odpředu

## property.script-makes-the-second

každá úprava je tím, čím se nazývá, a varianta ji dovoluje; dohromady dají na jedné straně první řetězec, na druhé druhý a jejich cena je právě vzdálenost

## property.table-of-every-prefix

každé políčko tabulky je vzdálenost svých dvou předpon a počet políček souhlasí

## formal.scope

Lean dokazuje pro rekurzivní model, který zkouší každou úpravu a každou křížovou dvojici, že cena některého postupu je rovna vzdálenosti a žádný není levnější, že vzdálenost je 0 právě u stejných řetězců, je symetrická a leží mezi rozdílem délek a větší z nich, že neomezená není nikdy větší, že postup s cenou n se skládá z n jednotlivých úprav řetězce a že omezená porušuje trojúhelníkovou nerovnost; každý referenční případ je v Leanu zapsán jako věta. Nic nedokazuje, že algorithm.rhai, který plní tabulku a dívá se jen na poslední křížová místa, počítá tento model, ani že žádná posloupnost jednotlivých úprav není kratší než neomezená vzdálenost.

## param.a

řádky tabulky, nejvýš 64 znaků

## param.b

sloupce tabulky, nejvýš 64 znaků

## param.variant

zda se smí upravovat i znaky mezi dvěma prohozenými

## motivation

Někdo do hledání napíše `recieve` a nenajde nic. Udělal přitom jedinou chybu: dvě písmena si vyměnila
místo. Hledání může navrhnout `receive`, když ví, jak daleko jsou od sebe dvě slova, a správné slovo
navrhne první, když se prohození počítá za jednu chybu, ne za dvě.

## steps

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

## complexity-interpretation

Každé políčko se zapíše jednou a stojí několik porovnání, protože poslední křížová místa si algoritmus
pamatuje a nehledá je. Dva řetězce po 64 znacích vyplní 4096 políček, nepočítaje nultý řádek a
sloupec. Dřívější křížové místo není nikdy potřeba, protože není nikdy levnější: jeho prohození je
dražší o znaky mezi nimi a políčko, ze kterého vychází, je menší nejvýš o stejný počet. Když hledáš slovo v seznamu, porovnej nejdřív
délky; řetězce, jejichž délky se liší víc, než dovoluješ, tabulku nepotřebují.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/damerau-levenshtein), zvol **Krok** a
spusť referenční požadavek níže. Postup ponechá tři písmena, prohodí `ie` na `ei` a poslední dvě zase
ponechá: vzdálenost 1. Pak nastav řetězce na `ca` a `abc` a změň variantu; vzdálenost přejde ze 2 na 3.

## teaching

Začni obyčejnou editační tabulkou a dvojicí `recieve`, `receive`; vyjde 2, a přitom každý cítí, že
chyba byla jedna. Než ukážeš pravidlo, nech třídu najít políčko, na které má prohození skočit zpátky.
Dvojice `ca`, `abc` pak obě varianty rozliší a cesta přes `ac` ukáže, proč omezená není metrika:
oklika je kratší než přímá cesta.

## accessibility

Trasa je tabulka s jedním řádkem na úpravu: co dělá, co bere z prvního řetězce, co dává do druhého a
jaká je zatím vzdálenost. Plocha píše do každého políčka číslo a postup vypisuje pod tabulkou jako
text, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## objective.four-offers

Vyplnit políčko ze tří sousedů a z posledního místa, kde jeho dva znaky stojí křížem.

## objective.two-variants

Říct, co která varianta dovoluje, a najít dvojici řetězců, na které se liší.

## objective.read-the-script

Přečíst z rohu nejlevnější postup úprav, prohození jako jeden skok přes políčka, která pokrývá.

## misconception.two-replacements

Prohození jsou dvě náhrady; je to jeden přehmat, a kdo ho počítá za dva, zařadí zamýšlené slovo až za cizí.

## misconception.same-distance

Omezená a neomezená vzdálenost jsou totéž; z ca na abc jsou to 3 a 2.

## misconception.a-metric

Omezená vzdálenost je metrika; z ca přes ac na abc vyjde 2, přímo 3.
