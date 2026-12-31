---
# Derived by `node scripts/i18n.mjs --write` from algorithms/ray-casting-bvh (i18n/*.md, algorithm.rhai, contract.json), algorithms/ray-casting-bvh/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: ray-casting-bvh
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Vrhání paprsků s hierarchií obalových těles

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh?file=algorithms%2Fray-casting-bvh%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejbližší trojúhelník, který každý paprsek zasáhne, nalezený přes strom kvádrů, díky němuž paprsek skoro všechny ostatní trojúhelníky přeskočí.

## Proč na tom záleží

Obrázek scény s milionem trojúhelníků klade pro každý pixel milion otázek: protíná tento paprsek tento
trojúhelník, a kde? Skoro všechny odpovědi jsou ne. Hierarchie obalových těles se nejdřív ptá levněji.
Trojúhelníky uloží do kvádrů a kvádry do větších kvádrů; paprsek, který kvádr mine, má odpověď pro
všechno uvnitř. S takovými stromy kreslí filmy i hry a grafické karty jimi procházejí přímo v hardwaru.

## Jak to funguje

Trojúhelník je devět celých čísel, tři vrcholy `[x, y, z]`; paprsek je šest čísel, počátek a směr. `nodes` je strom: kvádr každého uzlu, pak u vnitřního uzlu jeho levý potomek (pravý následuje hned za ním) a u listu jeho úsek v `order`. Dělení půlí trojúhelníky v mediánu jejich těžišť (`median`), bere nejlevnější z 11 řezů na každé ose podle povrchu (`sah`), nebo se neprovede vůbec (`none`), a pak každý paprsek testuje každý trojúhelník.

`time` zásahu je přesný zlomek t, ve kterém počátek + t · směr protne trojúhelník, v základním tvaru; `[1, 0]` znamená nikdy. `steps` má jeden řádek na každý kvádr nebo list, na který se průchod podívá: kvádr může být minutý (`missed`), ležet za počátkem (`behind`), začínat až za dosud nejbližším zásahem (`beyond`), nebo do něj paprsek vstoupí (`entered`). Každý strom dává stejné časy; z trojúhelníků zasažených ve stejném čase jmenuje ten, který testuje první.

### Krok za krokem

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

## Předpoklady

- triangles je seznam 1 až 64 trojúhelníků, každý z devíti celých čísel o velikosti nejvýše 100.
- rays je seznam nejvýše 32 paprsků, každý ze šesti celých čísel o velikosti nejvýše 100, a směr není nulový.
- split je median, sah nebo none a leaf celé číslo od 1 do 16.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `leaf` | celé číslo | `1` | od 1, do 16 | kolik trojúhelníků smí list držet, aniž se zkusí rozdělit |
| `rays` | [array] | `[[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]]` | nejvýše 32 položek | paprsky [ox, oy, oz, dx, dy, dz], celá čísla o velikosti nejvýše 100, směr nesmí být nulový |
| `split` | text | `"median"` |  | jak se strom dělí: medián objektů, heuristika podle povrchu, nebo žádný strom |
| `triangles` | [array] | `[[3, 3, 6, 9, 3, 9, 3, 9, 6], [0, 0, 6, 6, 0, 6, 0, 6, 6], [3, 3, 15, 9, 3, 21, 3, 9, 18], [9, 0, 12, 15, 0, 15, 9, 6, 18], [6, 0, 12, 12, 0, 12, 6, 6, 15], [6, 0, 12, 12, 0, 15, 6, 6, 12]]` | nejvýše 64 položek | trojúhelníky [ax, ay, az, bx, by, bz, cx, cy, cz], celá čísla o velikosti nejvýše 100 |

## Výstup

| Pole | Typ |
|---|---|
| `box_tests` | celé číslo |
| `brute_tests` | celé číslo |
| `depth` | celé číslo |
| `hits` | seznam záznamů (time, triangle) |
| `leaves` | celé číslo |
| `nodes` | seznam záznamů (box, count, depth, first) |
| `order` | seznam celých čísel |
| `steps` | seznam záznamů (box, nearest, node, outcome, ray, tests) |
| `triangle_tests` | celé číslo |

## Složitost

**O(N) testů trojúhelníků na paprsek bez hierarchie; asi O(log N) s dobrou hierarchií**

Meze počítají testy, ne sekundy. Bez stromu stojí paprsek vždy N testů trojúhelníků. Se stromem stojí
nejvýše jeden test kvádru na uzel a jeden test na trojúhelník, takže nejhorší případ není lepší než hrubá
síla, a nastává: scéna, ve které se všechny kvádry překrývají, je otevře všechny. Asi log N ze stránky je
pozorování o scénách s malými a oddělenými trojúhelníky, ne věta. `box_tests` a `triangle_tests` říkají,
co požadavek doopravdy stál, vedle `brute_tests`, což je N krát počet paprsků.

## Cíle učení

- Spočítej testy trojúhelníků, které stojí jeden paprsek bez hierarchie (každý trojúhelník, tedy N) a s ní (několik desítek kvádrů a hrstka trojúhelníků).
- Čti tepelnou mapu jako cenu každého pixelu a podívej se, kde se platí: podél obrysů a u paprsků, které se povrchu sotva dotknou.
- Porovnej na stejném modelu heuristiku podle povrchu s mediánem objektů podle počtu testů na paprsek, který každá stavba nechá.
- Pochop, proč je změť překrývajících se trojúhelníků pro hierarchii těžký případ: překrývají se i její kvádry.

## Časté omyly

- Hierarchie nezlevní každý paprsek: paprsek, který se otře o mnoho kvádrů, je přesto otevře, a tepelná mapa to ukazuje podél každého obrysu.
- Stínový paprsek nemusí najít nejbližší překážku: stačí kterákoli, takže skončí u prvního trojúhelníku, který zasáhne, a stojí míň než primární paprsek.

## Cvičení

- **prune-by-the-far-side** · Přeskoč kvádr, když dosavadní zásah leží před místem, kde paprsek kvádr opouští, ne kde do něj vstupuje. Strom dál drží každý trojúhelník a mnoho časů zůstane správných; najdi paprsek, kterému se nejbližší zásah zahodil.
- **check-lies** · Průchod sestoupí jen do bližšího potomka a na druhého zapomene a check() je přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh), zvol **Krok** a spusť
referenční požadavek níže. Tři paprsky vyzkoušejí 4 trojúhelníky tam, kde hrubá síla 18, a
kvádr testují 25krát, ve stromu o 11 uzlech. Sleduj červené kvádry: paprsek k nim dorazí, ale později než k zásahu, který už má.
Pak nastav `split` na `none`: časy zůstanou stejné a všech 18 pokusů je zpátky. Nastav `leaf` na 16 s `median`:
jeden list drží všechno a ušetřit paprsku práci může jen kvádr kořene.

```json input
{"triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]],"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","leaf":1}
```

## Co kontroluje nezávislé orákulum

- `bvh-nearest-by-brute-force`: čas každého paprsku je nejmenší ze všech trojúhelníků otestovaných jeden po druhém a jmenovaný trojúhelník je v něm zasažen
- `bvh-tree-holds-every-triangle-once`: uzly tvoří jeden binární strom, jehož listy drží každý trojúhelník jednou, a každý kvádr je nejmenší kolem svých trojúhelníků
- `bvh-splits-by-the-rule`: každý uzel je rozříznutý tam, kde ho řeže zvolené pravidlo, je listem jen tehdy, když ho listem dělá pravidlo, a jeho trojúhelníky stojí v pořadí, v jakém je pravidlo nechá
- `bvh-walk-replays`: do každého kvádru se vstoupí nebo se přeskočí z důvodu, který najde druhý průchod týmž stromem, bližší potomek první
- `bvh-tests-counted`: součty jsou sečtené z průchodu a vedle stojí trojúhelníky × paprsky pro hrubou sílu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro svůj vlastní model v přesných zlomcích dokazuje, že test trojúhelníku odpovídá geometrii trojúhelníku, že přeskočený kvádr neskrývá bližší zásah, že průchod libovolným stromem najde nejbližší zásah a že vrhání stromem podle kteréhokoli z obou pravidel dělení dá čas hrubé síly a žádný trojúhelník netestuje dvakrát; u každého referenčního případu vyslovuje zásahy i počty testů. Nic nedokazuje, že algorithm.rhai nebo plocha počítá tento model, a zaokrouhlování plochy je mimo něj.

## Poznámky pro výuku

Začni jedním kvádrem a jedním paprskem na papíře, v rovině: dvě vrstvy, dva časové úseky a jejich průnik.
Pak se zeptej, kdy se smí kvádr přeskočit, i když do něj paprsek vstupuje. První pokažené cvičení dělá z té
otázky chybu: porovnává zásah s místem, kde paprsek kvádr opouští, a bližší zásah zahodí. Druhé ukazuje, že
kvádr, do kterého paprsek vstoupí první, nemusí obsahovat nejbližší zásah.

## Přístupnost

`steps` ve výsledku má jeden řádek na každý kvádr nebo list: paprsek, uzel, jeho kvádr, co se s ním stalo, a
dosud nejbližší trojúhelník, takže čtečka obrazovky může průchod sledovat i bez obrázku. Na obrázku jsou
přeskočené kvádry čárkované, nejen barevné, a popisek říká každý výsledek slovy. Posuvník Krok se ovládá
šipkami. Plocha se otáčí tažením nebo posuvníky azimutu a výšky.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"leaf":1,"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.ray-casting-bvh) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/ray-casting-bvh) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/ray-casting-bvh?file=algorithms%2Fray-casting-bvh%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"leaf":1,"rays":[[1,1,-3,0,0,1],[7,4,20,0,0,-2],[2,2,8,1,0,1]],"split":"median","triangles":[[3,3,6,9,3,9,3,9,6],[0,0,6,6,0,6,0,6,6],[3,3,15,9,3,21,3,9,18],[9,0,12,15,0,15,9,6,18],[6,0,12,12,0,12,6,6,15],[6,0,12,12,0,15,6,6,12]]}' \| just capabilities invoke algoglyph.ray-casting-bvh -` |
| HTTP | `POST /capabilities/algoglyph.ray-casting-bvh/invoke` (`just capabilities http`) |
| MCP | `algoglyph_ray-casting-bvh` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:e2341faad9626d95b891a1b803c876aa774f55b2eac90c805277e66f1bd46eca` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/ray-casting-bvh/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f22b69e5c6d043d45e92169a861c459091693bb2c86224c91d72cac7c60628c1` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
