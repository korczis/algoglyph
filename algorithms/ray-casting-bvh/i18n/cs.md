---
schema: algoglyph.i18n/v1
id: ray-casting-bvh
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:e5a1920246fca797"
  summary: "sha256:25853dacaec7a9d5"
  explanation: "sha256:42591c8aa525d7dd"
  complexity: "sha256:c1a4e2ff5b290e69"
  exercise.prune-by-the-far-side: "sha256:c5e411742555f4d0"
  exercise.check-lies: "sha256:42dfcfd097c6783f"
  precondition.bvh-triangles-on-the-grid: "sha256:2497540e7e7934a8"
  precondition.bvh-rays-have-a-direction: "sha256:7086953b6eb0c76c"
  precondition.bvh-split-and-leaf: "sha256:3c3016c30ab97216"
  property.bvh-nearest-by-brute-force: "sha256:b1c27131d13ce51a"
  property.bvh-tree-holds-every-triangle-once: "sha256:27859f5f2bc0dcc1"
  property.bvh-splits-by-the-rule: "sha256:ba026d8cc7c8031b"
  property.bvh-walk-replays: "sha256:1ed33162eab9a3df"
  property.bvh-tests-counted: "sha256:2a084349ac8b5ccb"
  formal.scope: "sha256:599b597e632321b1"
  param.leaf: "sha256:1d6e2ad5a0a314ef"
  param.rays: "sha256:dc56d7b5865a7347"
  param.split: "sha256:a3875b03b654ee4a"
  param.triangles: "sha256:1806c038108c5453"
  motivation: "sha256:86f89e8d398eb5f8"
  steps: "sha256:bd363b03458b2c14"
  complexity-interpretation: "sha256:bab44e0f1a667af4"
  experiment: "sha256:67df7334bede514a"
  teaching: "sha256:e2311b1138d6cc4f"
  accessibility: "sha256:bc74baa8623168f0"
  objective.count-the-tests: "sha256:ab5db29c90afd37d"
  objective.read-the-heat-map: "sha256:60ac53b33ee02adf"
  objective.compare-the-splits: "sha256:18ec542e1fa88e7c"
  objective.see-the-hard-case: "sha256:9941b097f93f3b33"
  misconception.every-ray-cheap: "sha256:d55e9fd212a89478"
  misconception.shadow-ray-nearest: "sha256:9a0f586118557af5"
---

## title

Vrhání paprsků s hierarchií obalových těles

## summary

Nejbližší trojúhelník, který každý paprsek zasáhne, nalezený přes strom kvádrů, díky němuž paprsek skoro všechny ostatní trojúhelníky přeskočí.

## explanation

Trojúhelník je devět celých čísel, tři vrcholy `[x, y, z]`; paprsek je šest čísel, počátek a směr. `nodes` je strom: kvádr každého uzlu, pak u vnitřního uzlu jeho levý potomek (pravý následuje hned za ním) a u listu jeho úsek v `order`. Dělení půlí trojúhelníky v mediánu jejich těžišť (`median`), bere nejlevnější z 11 řezů na každé ose podle povrchu (`sah`), nebo se neprovede vůbec (`none`), a pak každý paprsek testuje každý trojúhelník.

`time` zásahu je přesný zlomek t, ve kterém počátek + t · směr protne trojúhelník, v základním tvaru; `[1, 0]` znamená nikdy. `steps` má jeden řádek na každý kvádr nebo list, na který se průchod podívá: kvádr může být minutý (`missed`), ležet za počátkem (`behind`), začínat až za dosud nejbližším zásahem (`beyond`), nebo do něj paprsek vstoupí (`entered`). Každý strom dává stejné časy; z trojúhelníků zasažených ve stejném čase jmenuje ten, který testuje první.

## complexity

O(N) testů trojúhelníků na paprsek bez hierarchie; asi O(log N) s dobrou hierarchií

## exercise.prune-by-the-far-side

Přeskoč kvádr, když dosavadní zásah leží před místem, kde paprsek kvádr opouští, ne kde do něj vstupuje. Strom dál drží každý trojúhelník a mnoho časů zůstane správných; najdi paprsek, kterému se nejbližší zásah zahodil.

## exercise.check-lies

Průchod sestoupí jen do bližšího potomka a na druhého zapomene a check() je přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.bvh-triangles-on-the-grid

triangles je seznam 1 až 64 trojúhelníků, každý z devíti celých čísel o velikosti nejvýše 100.

## precondition.bvh-rays-have-a-direction

rays je seznam nejvýše 32 paprsků, každý ze šesti celých čísel o velikosti nejvýše 100, a směr není nulový.

## precondition.bvh-split-and-leaf

split je median, sah nebo none a leaf celé číslo od 1 do 16.

## property.bvh-nearest-by-brute-force

čas každého paprsku je nejmenší ze všech trojúhelníků otestovaných jeden po druhém a jmenovaný trojúhelník je v něm zasažen

## property.bvh-tree-holds-every-triangle-once

uzly tvoří jeden binární strom, jehož listy drží každý trojúhelník jednou, a každý kvádr je nejmenší kolem svých trojúhelníků

## property.bvh-splits-by-the-rule

každý uzel je rozříznutý tam, kde ho řeže zvolené pravidlo, je listem jen tehdy, když ho listem dělá pravidlo, a jeho trojúhelníky stojí v pořadí, v jakém je pravidlo nechá

## property.bvh-walk-replays

do každého kvádru se vstoupí nebo se přeskočí z důvodu, který najde druhý průchod týmž stromem, bližší potomek první

## property.bvh-tests-counted

součty jsou sečtené z průchodu a vedle stojí trojúhelníky × paprsky pro hrubou sílu

## formal.scope

Lean pro svůj vlastní model v přesných zlomcích dokazuje, že test trojúhelníku odpovídá geometrii trojúhelníku, že přeskočený kvádr neskrývá bližší zásah, že průchod libovolným stromem najde nejbližší zásah a že vrhání stromem podle kteréhokoli z obou pravidel dělení dá čas hrubé síly a žádný trojúhelník netestuje dvakrát; u každého referenčního případu vyslovuje zásahy i počty testů. Nic nedokazuje, že algorithm.rhai nebo plocha počítá tento model, a zaokrouhlování plochy je mimo něj.

## param.triangles

trojúhelníky [ax, ay, az, bx, by, bz, cx, cy, cz], celá čísla o velikosti nejvýše 100

## param.rays

paprsky [ox, oy, oz, dx, dy, dz], celá čísla o velikosti nejvýše 100, směr nesmí být nulový

## param.split

jak se strom dělí: medián objektů, heuristika podle povrchu, nebo žádný strom

## param.leaf

kolik trojúhelníků smí list držet, aniž se zkusí rozdělit

## motivation

Obrázek scény s milionem trojúhelníků klade pro každý pixel milion otázek: protíná tento paprsek tento
trojúhelník, a kde? Skoro všechny odpovědi jsou ne. Hierarchie obalových těles se nejdřív ptá levněji.
Trojúhelníky uloží do kvádrů a kvádry do větších kvádrů; paprsek, který kvádr mine, má odpověď pro
všechno uvnitř. S takovými stromy kreslí filmy i hry a grafické karty jimi procházejí přímo v hardwaru.

## steps

1. Dej všechny trojúhelníky do jednoho kvádru, kořene.
2. Rozřízni množinu na dvě. `median` půlí těžiště podél osy, na které jsou nejvíc rozptýlená. `sah`
   zkusí 11 řezů na každé ose a vezme ten s nejmenším součtem povrchu krát počet trojúhelníků; když
   žádný řez není levnější než otestovat celou množinu, zůstane uzel listem. Skonči u `leaf` trojúhelníků.
3. Pro paprsek najdi časový úsek, který stráví v kvádru kořene: nejpozdější vstup do tří vrstev a
   nejčasnější výstup z nich. Prázdný úsek znamená, že ho minul.
4. Ve vnitřním uzlu se podívej na oba potomky. Přeskoč toho, jehož kvádr paprsek mine, má za sebou, nebo
   do něj nevstoupí dřív, než je dosud nejbližší zásah. Projdi nejdřív toho, do kterého vstoupí dřív.
5. V listu otestuj každý trojúhelník a zásah si nech, jen když je ostře bližší.

Přeskakovat je bezpečné, protože trojúhelník leží uvnitř svého kvádru: paprsek, který ho protne v čase t,
je v čase t v kvádru, takže do něj vstoupil nejpozději v čase t.

## complexity-interpretation

Meze počítají testy, ne sekundy. Bez stromu stojí paprsek vždy N testů trojúhelníků. Se stromem stojí
nejvýše jeden test kvádru na uzel a jeden test na trojúhelník, takže nejhorší případ není lepší než hrubá
síla, a nastává: scéna, ve které se všechny kvádry překrývají, je otevře všechny. Asi log N ze stránky je
pozorování o scénách s malými a oddělenými trojúhelníky, ne věta. `box_tests` a `triangle_tests` říkají,
co požadavek doopravdy stál, vedle `brute_tests`, což je N krát počet paprsků.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh), zvol **Step** a spusť
referenční požadavek níže. Tři paprsky vyzkoušejí 4 trojúhelníky tam, kde hrubá síla 18, a
kvádr testují 25krát, ve stromu o 11 uzlech. Sleduj červené kvádry: paprsek k nim dorazí, ale později než k zásahu, který už má.
Pak nastav `split` na `none`: časy zůstanou stejné a všech 18 pokusů je zpátky. Nastav `leaf` na 16 s `median`:
jeden list drží všechno a ušetřit paprsku práci může jen kvádr kořene.

```json input
{"triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]],"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","leaf":1}
```

## teaching

Začni jedním kvádrem a jedním paprskem na papíře, v rovině: dvě vrstvy, dva časové úseky a jejich průnik.
Pak se zeptej, kdy se smí kvádr přeskočit, i když do něj paprsek vstupuje. První pokažené cvičení dělá z té
otázky chybu: porovnává zásah s místem, kde paprsek kvádr opouští, a bližší zásah zahodí. Druhé ukazuje, že
kvádr, do kterého paprsek vstoupí první, nemusí obsahovat nejbližší zásah.

## accessibility

`steps` ve výsledku má jeden řádek na každý kvádr nebo list: paprsek, uzel, jeho kvádr, co se s ním stalo, a
dosud nejbližší trojúhelník, takže čtečka obrazovky může průchod sledovat i bez obrázku. Na obrázku jsou
přeskočené kvádry čárkované, nejen barevné, a popisek říká každý výsledek slovy. Posuvník Step se ovládá
šipkami. Plocha se otáčí tažením nebo posuvníky azimutu a výšky.

## objective.count-the-tests

Spočítej testy trojúhelníků, které stojí jeden paprsek bez hierarchie (každý trojúhelník, tedy N) a s ní (několik desítek kvádrů a hrstka trojúhelníků).

## objective.read-the-heat-map

Čti tepelnou mapu jako cenu každého pixelu a podívej se, kde se platí: podél obrysů a u paprsků, které se povrchu sotva dotknou.

## objective.compare-the-splits

Porovnej na stejném modelu heuristiku podle povrchu s mediánem objektů podle počtu testů na paprsek, který každá stavba nechá.

## objective.see-the-hard-case

Pochop, proč je změť překrývajících se trojúhelníků pro hierarchii těžký případ: překrývají se i její kvádry.

## misconception.every-ray-cheap

Hierarchie nezlevní každý paprsek: paprsek, který se otře o mnoho kvádrů, je přesto otevře, a tepelná mapa to ukazuje podél každého obrysu.

## misconception.shadow-ray-nearest

Stínový paprsek nemusí najít nejbližší překážku: stačí kterákoli, takže skončí u prvního trojúhelníku, který zasáhne, a stojí míň než primární paprsek.
