---
schema: algoglyph.i18n/v1
id: bipartite-matching
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:d9ad78f50c5381bd"
  summary: "sha256:f58da1c55b6c2a6e"
  explanation: "sha256:763e6642074e6b74"
  complexity: "sha256:173c6a9499301182"
  exercise.never-ask-for-a-change: "sha256:6793acb3254c9150"
  exercise.meet-each-only-once: "sha256:d049a3b041e61faa"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.edges-between-two-sides: "sha256:5dfb303683545269"
  property.pairs-are-edges-apart: "sha256:e130353b633d22b9"
  property.no-matching-is-larger: "sha256:f2f44bd7a049c678"
  property.koenig-cover-as-large-as-the-matching: "sha256:625721dcc183ba7e"
  property.kuhn-searches-replay: "sha256:f6bffc2aca1dd845"
  formal.scope: "sha256:2b57827aab43fd24"
  param.edges: "sha256:9818b4e90cf8036d"
  param.left: "sha256:6e28818d5ef473c8"
  param.right: "sha256:bd0d7f90ffef9ec5"
  motivation: "sha256:4e6454751bc59d74"
  steps: "sha256:31b06a56e3fcd273"
  complexity-interpretation: "sha256:0b30a9ac1cc3693a"
  experiment: "sha256:e2c206d9604eb606"
  teaching: "sha256:f3382e25d85cd0a7"
  accessibility: "sha256:e98d606156ba3e84"
  objective.search-and-flip: "sha256:77f2bae1748e8f97"
  objective.a-flow-in-disguise: "sha256:81eff08f4e421595"
  objective.certify-with-a-cover: "sha256:ee60d4437d536358"
  misconception.try-again-later: "sha256:04d2d3c2da2d064e"
  misconception.full-means-largest: "sha256:cd18204aa7140732"
  misconception.partner-lost-again: "sha256:1e01a44f840003c2"
identical:
  - complexity
---

## title

Párování v bipartitním grafu

## summary

Spáruje co nejvíc vrcholů levé strany s vrcholy pravé strany, kolik hrany dovolí, žádný vrchol dvakrát:
z každého levého vrcholu postupně hledá volný pravý vrchol po hranách, které mohou už spárovaný levý vrchol
požádat o jiného partnera (Kuhnův algoritmus).

## explanation

Nalezená cesta se jmenuje zlepšující: její hrany z levé strany do párování vstoupí, ostatní ho opustí a
párování vzroste o jednu. Levý vrchol, jehož hledání selže, se už znovu nezkouší. `cover_left` a
`cover_right` jsou Kőnigovo vrcholové pokrytí: dotýkají se každé hrany a je jich stejně jako dvojic, a
protože každá dvojice potřebuje v každém pokrytí vlastní vrchol, žádné párování není větší. Každý řádek
`searches` je jeden levý vrchol: prozkoumané hrany, délka cesty v hranách (0, když hledání selhalo) a
velikost párování po něm.

## complexity

O(V E)

## motivation

Uchazeči a místa, taxíky a cestující, zkoušky a učebny: každá dvojice je možná, nebo ne, a uskutečnit se jich
má co nejvíc. Kdo bere prvního volného partnera, brzy uvázne, i když by pár výměn pustilo dovnitř všechny.
Jak takové výměny hledat, popsal roku 1955 Harold Kuhn s využitím práce Maďarů Kőniga a Egerváryho.

## steps

1. Vezměte další levý vrchol a procházejte jeho hrany jednu po druhé.
2. Je-li pravý vrchol na konci volný, spárujte je a pokračujte dalším levým vrcholem.
3. Má-li už partnera, požádejte ho stejným způsobem, ať si najde jiný pravý vrchol. V jednom hledání se na žádný pravý vrchol neptáme dvakrát.
4. Když řetěz dotazů skončí u volného vrcholu, každý na něm přejde k právě nalezenému partnerovi a dvojic je o jednu víc.
5. Když selžou všechny dotazy, nechte levý vrchol samotný; znovu ho zkoušet netřeba.

## complexity-interpretation

Jedno hledání se na každou hranu podívá nejvýš jednou a hledání je tolik, kolik je levých vrcholů, takže
dvojnásobek vrcholů i hran znamená asi čtyřnásobnou práci. V praxi většina hledání skončí po několika
hranách, protože volný partner je blízko.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?lang=cs) a spusťte
níže uvedený požadavek. Poslední levý vrchol chce jen pravý vrchol 0 a jeho hledání přesune všechny tři
dřívější dvojice: cesta má sedm hran. Odeberte hranu `[2,3]` a hledání selže; pokrytí ukáže proč.

```json input
{"left":4,"right":4,"edges":[[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[3,0]]}
```

## teaching

Rozdejte studentům kartičky s názvy míst a nechte je měnit se u tabule. Až uváznou, chtějte důkaz, že už se
nikdo další nevejde: několik lidí a míst, kteří se dohromady účastní každé možné dvojice. První rozbité
cvičení výměny zakáže. Druhé zapomene, že každé hledání začíná nanovo.

## accessibility

Stopa je tabulka s jedním řádkem na levý vrchol: prozkoumané hrany, délka nalezené cesty a velikost párování.
Dvojice i pokrytí jsou seznamy čísel, takže nezáleží na tom, zda někdo vidí zvýrazněné hrany. Tabule uvádí
velikost párování i pokrytí v textu a její jezdec funguje z klávesnice.

## objective.search-and-flip

Z každého levého vrcholu postupně hledat do hloubky po střídavých cestách, libovolnou hranou doprava a
párovací hranou zpět, dokud se nenajde volný pravý vrchol, a převrácením cesty zvětšit párování o jednu.

## objective.a-flow-in-disguise

Párovat dvě strany po střídavých cestách jako úlohu o toku v přestrojení, tedy Fordův–Fulkersonův algoritmus
na síti s jednotkovými kapacitami.

## objective.certify-with-a-cover

Doložit, že párování je největší, stejně velkým vrcholovým pokrytím, které v bipartitním grafu zaručuje
Kőnigova věta.

## misconception.try-again-later

Levý vrchol, jehož hledání selhalo, je třeba zkusit znovu, až párování vzroste; vrchol, který jednou neuspěje,
však neuspěje ani později, takže jeden průchod levou stranou stačí.

## misconception.full-means-largest

Párování, ke kterému se nedá přidat hrana, je největší; může však ještě vzrůst, když některé dvojice vymění
partnery, a že už to nejde, dokáže jen to, že neexistuje zlepšující cesta.

## misconception.partner-lost-again

Levý vrchol, který našel partnera, o něj může zase přijít; zlepšující cesta mu však dá jiného a samotného ho
nikdy nenechá.

## exercise.never-ask-for-a-change

Když má pravý vrchol partnera, vzdejte to, místo abyste partnera požádali o jiného, výpočet spusťte a
přečtěte si, které vlastnosti nezávislé orákulum označí. Který levý vrchol zůstane sám?

## exercise.meet-each-only-once

Přeskakujte pravý vrchol, který potkalo kterékoli dřívější hledání, nejen toto. Proč teď druhý levý vrchol
nikoho nenajde?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.edges-between-two-sides

left a right jsou celá čísla od 1 do 100 a edges je seznam nejvýš 2 000 celočíselných dvojic [levý vrchol,
pravý vrchol], každý číslovaný od 0 na své straně.

## property.pairs-are-edges-apart

každá dvojice je hrana, žádný vrchol není ve dvou dvojicích a size je počítá

## property.no-matching-is-larger

párování má stejně dvojic jako to, které se najde z druhé strany prohledáváním do šířky

## property.koenig-cover-as-large-as-the-matching

pokrytí se dotýká každé hrany a má tolik vrcholů, kolik má párování dvojic, což dokazuje, že žádné párování
není větší

## property.kuhn-searches-replay

každý levý vrchol hledá jednou po svých hranách v daném pořadí a prozkoumané hrany, cesty i dvojice jsou ty,
které dá znovu napsané hledání

## formal.scope

Lean dokazuje, že párování nikdy nemá víc hran, než kolik má vrcholové pokrytí vrcholů, takže dvojice stejně
velkých je největší párování a nejmenší pokrytí, a ověřuje toto osvědčení u každého referenčního případu;
nic nedokazuje, že takové pokrytí vždy existuje, ani že algorithm.rhai počítá právě tento model.

## param.left

levé vrcholy jsou 0 až left − 1

## param.right

pravé vrcholy jsou 0 až right − 1

## param.edges

hrany [levý vrchol, pravý vrchol]
