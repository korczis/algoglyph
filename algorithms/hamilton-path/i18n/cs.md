---
schema: algoglyph.i18n/v1
id: hamilton-path
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:49161ae943b3b7d4"
  summary: "sha256:5faa9aaa1c3d9746"
  explanation: "sha256:39df08393422927d"
  complexity: "sha256:69302a362fb16d12"
  exercise.stop-one-vertex-short: "sha256:d0e673f4cd70e87b"
  exercise.forget-to-clear: "sha256:8e5a9a2b7511577b"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.graph-and-step-budget: "sha256:e1897b5c3a34c5eb"
  property.path-visits-every-vertex: "sha256:86bbb53efebc8dc2"
  property.verdict-by-counting: "sha256:13fec54237878220"
  property.search-replayed: "sha256:07a0153474a21697"
  formal.scope: "sha256:27ad351882ee6e99"
  param.edges: "sha256:ce6b23c881666e84"
  param.max_steps: "sha256:24d8deec03eed607"
  param.prune: "sha256:3fade73d6f002da9"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:9afa57f180a92fd2"
  steps: "sha256:da46240f0f4d5b07"
  complexity-interpretation: "sha256:2830794fb2721d25"
  experiment: "sha256:21845f1445541745"
  teaching: "sha256:28adab0d4d5f0524"
  accessibility: "sha256:63285008be62af92"
  objective.search-exhaustively: "sha256:6a5c33f231d1d5fb"
  objective.order-and-abandon: "sha256:3c4ab891022df691"
  objective.use-the-structure: "sha256:e2676deb86726ccf"
  objective.compare-with-plain: "sha256:d72951cfbd7fa913"
  misconception.pruning-is-inexact: "sha256:a0fda18955fd7f1d"
  misconception.connected-is-enough: "sha256:bcc897b7a7401166"
  misconception.stopped-means-none: "sha256:379e777e1e9d11e4"
---

## title

Hamiltonovská cesta prohledáváním s návratem

## summary

Najde cestu, která projde každým vrcholem neorientovaného grafu právě jednou, prohledáváním s návratem:
prodlužuje cestu o souseda, který na ní neleží, při uváznutí krok vrátí a postupně zkouší každý výchozí
vrchol, dokud cesta nepokryje všechny vrcholy nebo se nevyčerpají všechny možnosti.

## explanation

Sousedé se zkoušejí od toho, který má nejméně dalších voleb (při shodě podle indexu hrany). Se zapnutým
`prune` dvě ořezání odstraní jen větve, které uspět nemohou, takže hledání zůstává úplné: cesta, z jejíhož
konce už nejsou dosažitelné všechny vrcholy mimo ni, se opustí, a pokud existuje vrchol stupně jedna
(musí být koncem), zkoušejí se jako výchozí jen takové vrcholy; tři a více z nich nebo vrchol bez hrany
znamenají, že cesta není. Problém je NP-úplný, proto je hledání omezené: `status` je `found`, `none`,
když se vyzkoušely všechny větve, nebo `stopped`, když dřív došlo `max_steps` prodloužení a návratů.
`steps` je počítá, `path` uvádí vrcholy a `edges` indexy hran mezi nimi. `moves` popisuje prvních 500
tahů hledání: začátek, prodloužení nebo návrat, vrchol, kterého se týká, a délku cesty po něm.

## complexity

v nejhorším případě exponenciální; problém je NP-úplný

## motivation

Vrtačka navštíví každý otvor desky plošných spojů, návštěvník každý sál muzea a ani jeden nechce projít
stejným místem dvakrát. Zda taková trasa existuje, se snadno ověří, když ji někdo ukáže, a těžko
zjišťuje: není známa žádná metoda, která by v nejhorším případě nemusela zkoušet tolik cest, že jejich
počet s velikostí grafu exploduje.

## steps

1. Začněte cestu v jednom vrcholu.
2. Prodlužte ji k sousedovi, který na ní ještě neleží, nejdřív k tomu s nejméně volnými sousedy.
3. Leží-li na cestě všechny vrcholy, je nalezena.
4. Nemá-li konec žádného volného souseda, vraťte se: poslední vrchol odeberte a zkuste další volbu.
5. Když je výchozí vrchol vyčerpaný, začněte v dalším. Když jsou vyčerpané všechny, cesta neexistuje.

Se zapnutým ořezáváním se cesta opustí i tehdy, když z jejího konce nejsou dosažitelné všechny chybějící
vrcholy, a vrchol s jedinou hranou, který může být jen koncem, je jediným druhem zkoušeného začátku.

## complexity-interpretation

Každý přidaný vrchol může počet zkoušených cest znásobit, takže dvacet vrcholů může být hned hotových a
čtyřicet beznadějných. Ořezávání odstraní celé větve a na odpovědi nic nezmění, ale není známo žádné,
které by pomohlo na každém grafu. Proto má hledání rozpočet a může odpovědět `stopped`.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/hamilton-path?lang=cs) a spusťte
níže uvedený požadavek: hvězda se třemi cípy cestu nemá a ořezané hledání to řekne za 0 kroků. Nastavte
`prune` na false a podívejte se, kolik `steps` potřebuje ke stejné jistotě. Potom přidejte hranu `[1,2]`
a cesta se objeví.

```json input
{"vertices":4,"prune":true,"max_steps":100,"edges":[[0,1],[0,2],[0,3]]}
```

## teaching

Nakreslete malou mapu a nechte studenty hledat trasu tužkou a gumou: guma je návrat. Zeptejte se, jak
vědí, že žádná není; tam začíná zkoušení všeho. Druhé rozbité cvičení na gumu zapomene a popře cestu,
která existuje. Orákulum cesty počítá, aniž by nějakou sestavilo, přičítáním a odčítáním sledů.

## accessibility

Stopa je tabulka s jedním řádkem na tah: start, extend nebo retreat, vrchol a délka cesty. Nic se
nesděluje jen barvou. Tabule konce nalezené cesty pojmenuje textem. Počet vrcholů i kroky jsou jezdce
ovladatelné šipkami a ořezávání je přepínač.

## objective.search-exhaustively

Prohledávat úplně s návratem: prodlužovat cestu o souseda, který na ní neleží, při každém návratu
poslední vrchol uvolnit a postupně zkusit každý výchozí vrchol.

## objective.order-and-abandon

Zkoušet nejdřív sousedy s nejméně volnými sousedy a cestu opustit, jakmile z jejího konce nejsou
dosažitelné všechny zbývající vrcholy.

## objective.use-the-structure

Využít stavbu vstupu: obdélníková mřížka má cestu vždy (řádek po řádku jako had) a tři vrcholy stupně
jedna cestu hned vylučují.

## objective.compare-with-plain

Vypnout ořezávání a sledovat, jak prosté hledání místo toho zkouší každý začátek a každou větev.

## misconception.pruning-is-inexact

Ořezávání nedělá hledání nepřesným; obě ořezání odstraňují jen větve, které uspět nemohou, takže s nimi
i bez nich se cesta najde právě tehdy, když existuje.

## misconception.connected-is-enough

Graf, kde má každý vrchol hranu, takovou cestu má; hvězda se třemi paprsky ji však nemá, protože špička
každého paprsku by musela být koncem.

## misconception.stopped-means-none

Stopped znamená, že cesta není; znamená však, že došly kroky, a delší hledání ji ještě může najít.

## exercise.stop-one-vertex-short

Přijměte cestu o jeden vrchol dřív, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum
označí.

## exercise.forget-to-clear

Nechte vrchol označený, i když se z něj hledání vrátí. Tento graf cestu má; proč se teď tvrdí, že ne?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.graph-and-step-budget

vertices je 1 až 36, edges obsahuje nejvýše 700 dvojic vrcholů od 0 do vertices − 1, prune je true nebo
false a max_steps je 1 až 2 000 000.

## property.path-visits-every-vertex

nalezená cesta projde každým vrcholem jednou po hranách, které uvádí, a jiný verdikt žádnou neuvádí

## property.verdict-by-counting

none se řekne jen o grafu bez takové cesty, což se do 14 vrcholů ověří počítáním sledů, a stopped jen
tehdy, když došly kroky

## property.search-replayed

verdikt, cesta, kroky i prvních 500 tahů jsou stejné jako u popsaného hledání

## formal.scope

Lean dokazuje, že vrchol s jedním sousedem může být jen koncem takové cesty, a pro každý referenční
případ formuluje verdikt vlastního úplného hledání; že ořezání podle dosažitelnosti žádnou cestu
neztratí, dokázáno není, a nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.prune

odříznout větve, které nemohou uspět

## param.max_steps

kolik prodloužení a návratů se udělá, než se hledání zastaví

## param.edges

neorientované hrany [from, to]
