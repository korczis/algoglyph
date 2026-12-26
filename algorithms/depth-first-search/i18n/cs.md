---
schema: algoglyph.i18n/v1
id: depth-first-search
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:6385a3a1dda73a43"
  summary: "sha256:187133fa863f3698"
  explanation: "sha256:1b2680feb10fb826"
  complexity: "sha256:2f838c97687d0598"
  exercise.another-valid-search: "sha256:ede8a984e90c0bea"
  exercise.every-old-vertex-is-back: "sha256:40a8b02e0b170a74"
  exercise.skip-the-first-edge: "sha256:2e24e769c2a393de"
  exercise.check-lies: "sha256:c5d1c5946515167b"
  precondition.graph-with-start: "sha256:2b175896f52fce79"
  property.forest-of-real-edges: "sha256:7fc576678493fd12"
  property.no-edge-was-skipped: "sha256:5082c8c85e61ae84"
  property.times-match-documented-search: "sha256:de52fbbf5571ff15"
  property.dfs-counts-recount: "sha256:5d56deef75084c89"
  property.dfs-trace-replays: "sha256:7a9a334298be12d0"
  formal.scope: "sha256:eaf79004402a33e3"
  param.edges: "sha256:8e7b92ff108c78a5"
  param.start: "sha256:cb56608025b7d911"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:2f44bf6f9bae33bd"
  steps: "sha256:940b9002366279c8"
  complexity-interpretation: "sha256:9831851287f934d7"
  experiment: "sha256:a6a2cb1b71d82f9f"
  teaching: "sha256:afbea5f4acaecba2"
  accessibility: "sha256:519a7fc9ca39b7c4"
  objective.grey-and-black: "sha256:d786e3dd21460dd9"
  objective.tree-and-back-edges: "sha256:cd3582f77464e12a"
  objective.count-the-trees: "sha256:ce565e315136c4f9"
  objective.stack-against-frontier: "sha256:3f5a19b264e4afe9"
  misconception.entry-times-suffice: "sha256:5a8c39dec93bb970"
  misconception.one-forest: "sha256:502c5c72e6f01142"
---

## title

Prohledávání do hloubky

## summary

Projde graf tak hluboko, jak to jde, než se začne vracet: vstoupí do vrcholu, jde po jeho první
hraně do vrcholu, kde ještě nebyl, a vrací se, teprve když vrcholu žádná hrana nezbývá. Začíná ve
`start`, potom ve všech dosud nenavštívených vrcholech vzestupně, takže výsledkem je les.

## explanation

Zásobník dvojic (vrchol, další hrana) jde přesně tak, jak by šla rekurzivní verze, hrany každého
vrcholu v pořadí, v jakém jsou vypsané. `pre` je čas vstupu do vrcholu a `post` čas jeho dokončení,
obojí počítané od 0; `parent` je vrchol, ze kterého se vstoupilo, −1 u kořene stromu. Hrana k
vrcholu, který je ještě na zásobníku, uzavírá cyklus: je to zpětná hrana a `back` je počítá. Když je
`directed` false, dá se po každé hraně jít oběma směry a hranou, kterou se do vrcholu vstoupilo, se
zpět nejde. `scans` počítá prozkoumané hrany. Každý řádek `events` je jeden krok: vrchol, do kterého
se vstoupilo nebo který se dokončil, s rodičem v poli `other`, nebo zpětná hrana s otevřeným
vrcholem, ke kterému vede; `depth` říká, kolik vrcholů je nad ním otevřených.

## complexity

O(V + E), tedy lineárně v počtu vrcholů a hran

## exercise.another-valid-search

Začínej další stromy od posledního vrcholu dolů místo od 0 nahoru. Výsledek je pořád les
prohledávání do hloubky, takže se intervaly vnořují a žádná hrana není vynechaná, ale není to
dokumentované hledání; přečti, které vlastnosti to říkají.

## exercise.every-old-vertex-is-back

Prohlas za zpětnou každou hranu k vrcholu, do kterého se už vstoupilo, ať je ještě otevřený, nebo už
dokončený. Najdi v referenčním grafu hranu, která se teď počítá, a přitom žádný cyklus neuzavírá.

## exercise.skip-the-first-edge

Ať každý kořen zapomene na svou první hranu. Do vrcholu, na který kořen ukazuje, se pak vstoupí až
po dokončení kořene, a to žádné prohledávání do hloubky nedovolí; orákulum tu hranu jmenuje.

## exercise.check-lies

Znovu zapomenutá první hrana, ale check() je přepsané tak, aby vracelo true. Vlastní kontrola
balíčku projde; nezávislé orákulum mimo editovatelný skript odpověď přesto odmítne.

## precondition.graph-with-start

vertices je celé číslo od 1 do 300, start je jeden z vrcholů 0 až vertices − 1, directed je true
nebo false a edges je seznam nejvýše 3000 hran [odkud, kam] mezi těmito vrcholy; smyčky a opakované
hrany jsou povolené a třetí číslo v hraně se nečte.

## property.forest-of-real-edges

pre i post číslují vrcholy od 0; každého rodiče spojuje s potomkem hrana grafu a jeho interval
obsahuje interval potomka; do startu se vstoupí jako do prvního

## property.no-edge-was-skipped

žádná hrana nevede z vrcholu do jiného, do kterého se vstoupilo až po jeho dokončení: prohledávání
do hloubky by po ní šlo

## property.times-match-documented-search

z mnoha prohledávání téhož grafu to dokumentované: ze startu, potom od vrcholu 0 nahoru, hrany v
pořadí vstupu

## property.dfs-counts-recount

počty zpětných hran, stromů a prozkoumaných hran se rovnají nezávislému přepočtu

## property.dfs-trace-replays

události jsou dokumentované hledání krok po kroku: vstup do každého vrcholu, jeho dokončení a každá
zpětná hrana ve chvíli, kdy se na ni narazí

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu a referenční případy jako věty. Dokazuje, že
když každá hrana vede k dříve dokončenému vrcholu, žádná orientovaná procházka se nevrátí na
začátek, takže hledání bez zpětné hrany ukázalo, že graf nemá cyklus, a že vnoření intervalů je
částečné uspořádání. Nedokazuje opačný směr ani nic o neorientovaných grafech a o počtech. Nic
nedokazuje, že algorithm.rhai počítá tento model; Rhai je testován na shodu nezávislým orákulem,
referenčními případy a pokaženými variantami.

## param.edges

hrany [odkud, kam]; oběma směry, když graf není orientovaný

## param.start

vrchol, ze kterého roste první strom

## param.vertices

vrcholy jsou 0 až n − 1

## motivation

Hledat cestu z bludiště s jednou rukou na zdi je prohledávání do hloubky: jdi dál, dokud to jde, a
vrať se až ve slepé uličce. Stejná procházka řekne překladači, zda se moduly neimportují v kruhu,
seřadí úkoly podle závislostí a je první polovinou algoritmů pro mosty, artikulační body i silně
souvislé komponenty. Užitečné na ní není ani tak pořadí návštěv jako dva časy, které po sobě u
každého vrcholu nechá.

## steps

1. Vstup do startu: dej mu další čas vstupu a polož ho na zásobník.
2. Podívej se na další nepoužitou hranu vrcholu na vrcholu zásobníku.
3. Vede k vrcholu, kam se ještě nevstoupilo: vstup do něj a pokračuj odtud.
4. Vede k vrcholu, který je ještě na zásobníku: je to zpětná hrana a uzavírá cyklus.
5. Vede k dokončenému vrcholu: přejdi na další hranu.
6. Žádná hrana nezbývá: dokonči vrchol, dej mu další čas dokončení a odeber ho ze zásobníku.

Když je zásobník prázdný, začni nový strom v nejmenším vrcholu, kam se ještě nevstoupilo.

## complexity-interpretation

Do každého vrcholu se jednou vstoupí a jednou se dokončí a na každou hranu se hledání podívá jednou
z každého konce, odkud se po ní dá jít: v orientovaném grafu jednou, v neorientovaném dvakrát, bez
cesty zpět po hranách stromu. Tento počet hlásí `scans`, takže dvojnásobek hran znamená dvojnásobek
práce, zatímco počet možných cest, který může být exponenciální, nehraje roli. Na zásobníku nikdy
není víc než V vrcholů.

## experiment

1. Spusť referenční graf a krokuj k první zpětné hraně: vrchol, ke kterému vede, je ještě otevřený.
2. Porovnej časy vstupu a dokončení rodiče a potomka: interval potomka leží uvnitř intervalu rodiče.
3. Nastav `directed` na false. Zpětných hran je teď tolik, kolik je všech hran bez hran stromů.
4. Změň `start` na 7 a sleduj, jak jeden strom pokryje vrcholy, ke kterým 7 vede.
5. Spusť pokažené varianty a přečti, kterou vlastnost nezávislé orákulum u každé jmenuje.

## teaching

Ptej se na časy dřív než na kód. Dej třídě graf s časy vstupu a dokončení a nech ji najít zpětné
hrany: hrana je zpětná právě tehdy, když interval jejího vzdáleného konce obsahuje interval
blízkého. Pak se zeptej, jak by vypadala hrana k vrcholu, do kterého se vstoupilo až po dokončení
blízkého konce, a proč ji žádné prohledávání do hloubky nemůže nechat ležet. Právě tenhle chybějící
druh hrany je celý důkaz, že hledání bez zpětné hrany ukázalo graf bez cyklu.

## accessibility

Obrázek říká svůj stav textem: kolik vrcholů je otevřených, kolik dokončených a kolik zpětných hran
se našlo. Každý vrchol i každá hrana má svůj stav popsaný slovy, nejen barvou, a každá událost má
popisek, takže čtečka obrazovky může sledovat běh krok po kroku. Posuvník kroků se ovládá šipkami.

## objective.grey-and-black

Sleduj, jak vrchol při vstupu zešedne a po vyčerpání svých hran zčerná a jak zásobník roste do
hloubky, než se hledání začne vracet.

## objective.tree-and-back-edges

Rozliš hrany stromu od zpětných hran, z nichž každá vede z vrcholu k předkovi, který je ještě na
zásobníku, a všimni si, že každá zpětná hrana uzavírá cyklus.

## objective.count-the-trees

Spočítej stromy lesa, který dá nesouvislý nebo orientovaný vstup, když hledání znovu začíná z
nejmenšího dosud nenavštíveného vrcholu.

## objective.stack-against-frontier

Porovnej hloubku zásobníku na mřížce s čelem prohledávání do šířky na stejném vstupu.

## misconception.entry-times-suffice

Samotné časy vstupu řeknou, které hrany jsou zpětné; hrana k dříve navštívenému vrcholu ale může
vést k už dokončenému a cyklus uzavírá jen hrana k vrcholu, který je ještě otevřený.

## misconception.one-forest

Graf má jediný les prohledávání do hloubky; časy i rodiče závisí na startu a na pořadí, v jakém jsou
hrany každého vrcholu vypsané.
