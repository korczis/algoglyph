---
schema: algoglyph.i18n/v1
id: direction-optimizing-bfs
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:bb3672ab62b6296a"
  summary: "sha256:183f969864c98bb8"
  explanation: "sha256:e3fade30da59af6e"
  complexity: "sha256:fb49bb3eaff13d79"
  exercise.any-reached-neighbour: "sha256:757eb2d8416b3d6b"
  exercise.count-vertices-not-links: "sha256:01da801fb09f111f"
  exercise.keep-looking: "sha256:010a09fd4f1711c4"
  exercise.check-lies: "sha256:cd4ef643b8ee723a"
  precondition.links-in-range: "sha256:fad73c55378d096e"
  property.fewest-links: "sha256:95cb615cf1c8b381"
  property.parent-one-link-nearer: "sha256:3c9143272b01e2e1"
  property.side-by-the-rule: "sha256:27a94aede35e960f"
  property.link-counts-recount: "sha256:5374e75426d4399d"
  property.level-trace-replays: "sha256:a6b209f76bca4c53"
  formal.scope: "sha256:73d635d73050d489"
  param.alpha: "sha256:542617908ad74093"
  param.beta: "sha256:0c81d1d3affc7320"
  param.links: "sha256:d10e36eab6a44464"
  param.source: "sha256:34eb35af2bc4a5af"
  motivation: "sha256:8101e0a5f640daea"
  steps: "sha256:e44a62338d868fea"
  complexity-interpretation: "sha256:14f58e13b7acacb0"
  experiment: "sha256:9e5af7d433d49241"
  teaching: "sha256:e71baf6de3f76dd6"
  accessibility: "sha256:ea64e806e88e6a83"
  objective.distances: "sha256:2f04534e6f2b7d47"
  objective.cost-of-a-side: "sha256:1ba9ca3742983da3"
  objective.the-rule: "sha256:eced9a810b0a299d"
  misconception.different-distances: "sha256:9ad9a200bdb6119a"
  misconception.always-cheaper: "sha256:36dab73dabb4b953"
  misconception.any-neighbour: "sha256:0653e725dc50b8a2"
---

## title

Prohledávání do šířky s volbou směru

## summary

Kolik odkazů je od zdroje ke každému vrcholu orientovaného grafu, hledáno úroveň po úrovni. Úroveň se dá najít z obou stran. Shora se sleduje každý odkaz z čela, a jakmile je čelo velké, většina odkazů vede k vrcholům, které už prohledávání zná. Zdola se každý dosud nedosažený vrchol podívá na odkazy, které vedou do něj, hledá mezi nimi odkaz z čela a u prvního skončí.

## explanation

Beamer, Asanović a Patterson volí stranu před každou úrovní. Od hledání shora přejde k hledání zdola, jakmile čelo roste a odkazů z něj, vynásobených `alpha`, je víc než odkazů do dosud nedosažených vrcholů. K hledání shora se vrátí, jakmile se čelo zmenšuje a jeho velikost, vynásobená `beta`, je menší než počet vrcholů. První úroveň se vždy hledá shora. S `alpha` rovným 0 k hledání zdola nepřejde nikdy, a to je obyčejné prohledávání do šířky; 14 a 24 jsou hodnoty z článku. Vzdálenosti jsou stejné, ať se zvolí kterákoli strana; vrchol jen může jmenovat jiného, stejně blízkého rodiče.

Běhové prostředí zastaví skript po 200 milionech operací. Hluboké prohledávání, které hledá stále zdola vedle mnoha odkazů do vrcholů, na které nedosáhne, na tento limit může narazit; s `alpha` rovným 0 nenarazí žádné.

`links[v]` vyjmenovává vrcholy, na které v odkazuje; odkaz se smí opakovat nebo vést zpět do v. `distance` je nejmenší počet odkazů od zdroje a `parent` vrchol, ze kterého nejkratší cesta přichází; obojí je -1 tam, kam zdroj nedosáhne. `edges_examined` počítá prohlédnuté odkazy, `top_down_edges` ty, které by prohlédlo obyčejné prohledávání. Každý řádek `events` je jeden krok: dosažený vrchol (`reach`), nebo dokončená úroveň (`level`) se stranou, ze které se našla, a s tím, kolik to stálo.

## complexity

O(V + E) shora; zdola nejhůř O(V + E) na každou úroveň, která projde všechny vrcholy a prohlíží odkazy do těch dosud nedosažených

## exercise.any-reached-neighbour

Dovol vrcholu, který hledá rodiče, přijmout kteréhokoli už dosaženého souseda, ne jen souseda z čela. Najdi vrcholy, jejichž vzdálenost vyjde špatně, a u každého odkaz, který ho zmátl.

## exercise.count-vertices-not-links

Přecházej k hledání zdola podle počtu vrcholů v čele místo podle počtu odkazů z nich. Vzdálenosti zůstanou správné; přečti, která úroveň se teď hledá z druhé strany a kolik stojí.

## exercise.keep-looking

Vynech break, takže se vrchol, který už rodiče našel, dívá i na zbytek svých odkazů. Přečti, kolikrát se najde a o co krok zdola přijde.

## exercise.check-lies

Znovu se přijímá kterýkoli dosažený soused, a check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## precondition.links-in-range

links je seznam 1 až 4096 seznamů, jeden na vrchol, a každý jmenuje vrcholy od 0 do počtu seznamů bez jedné, nejvýš 65536 odkazů z jednoho vrcholu a 200000 celkem; source je vrchol; alpha je celé číslo od 0 do 1000000 a beta od 1 do 1000000; odkazy zpět do téhož vrcholu, opakované odkazy, cykly i vrcholy, na které zdroj nedosáhne, jsou povolené.

## property.fewest-links

distance je nejmenší počet odkazů od zdroje ke každému vrcholu, nalezený uvolňováním každého odkazu, dokud lze něco snížit; -1 tam, kam žádné odkazy nevedou

## property.parent-one-link-nearer

každý dosažený vrchol kromě zdroje jmenuje rodiče, který na něj odkazuje a je o jeden odkaz blíž; zdroj a to, na co nedosáhne, nejmenují žádného

## property.side-by-the-rule

každá úroveň se hledá ze strany, kterou určí pravidlo podle velikosti čela, odkazů z něj, odkazů do dosud nedosažených vrcholů, alpha a beta

## property.link-counts-recount

vertices, edges, source, dosažené vrcholy, největší vzdálenost, prohlédnuté odkazy, odkazy prohlédnuté obyčejným prohledáváním a úrovně hledané zdola se rovnají nezávislému sčítání

## property.level-trace-replays

události jsou běh krok za krokem: každý vrchol, když je dosažen, v pořadí, v jakém na něj jeho úroveň narazí, a pak úroveň se svou stranou a cenou; a rodiče jsou ti, které události jmenují

## formal.scope

Zralost v Leanu: přeložené důkazy, pro model grafu jako seznamu odkazů, že osvědčení, které čte vlastní kontrola balíčku (zdroj na 0, žádný odkaz nevede o víc než jeden dál, každý jiný označený vrchol má rodiče o jeden blíž), splňují jen pravé vzdálenosti, takže ho splní nejvýš jedno označení, a že úroveň nalezená shora obsahuje tytéž vrcholy jako úroveň nalezená zdola. Nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho frontu, počítadla nebo pravidlo s alpha a beta, ani že ho počítá orákulum v JavaScriptu; Rhai se testuje na shodu orákulem, referenčními případy a rozbitými variantami.

## param.alpha

jak brzy prohledávání přejde k hledání zdola; při 0 nikdy

## param.beta

jak pozdě se prohledávání vrátí k hledání shora

## param.links

pro každý vrchol ty, na které odkazuje; dohromady nejvýš 200000 odkazů

## param.source

vrchol, od kterého se počítají vzdálenosti

## motivation

Kolik kliknutí je stránka od úvodní stránky? Přes kolik známých se dostaneš k cizímu člověku? Jak
daleko se změna rozšíří po balíčcích, které na ní závisejí? Pokaždé se počítají odkazy v grafu, kde
pár kroků dosáhne skoro na všechno. Právě tam obyčejné prohledávání do šířky promarní nejvíc práce:
jakmile zná většinu grafu, vede skoro každý odkaz, který sleduje, zpátky.

## steps

1. Sestav i obrácené odkazy, aby každý vrchol věděl, kdo na něj odkazuje. Dej zdroj do čela se vzdáleností 0.
2. Před každou úrovní kromě první zvol stranu. Hledáš-li shora, přejdi k hledání zdola, když čelo vyrostlo a odkazů z něj, vynásobených alpha, je víc než odkazů do dosud nedosažených vrcholů. Hledáš-li zdola, vrať se k hledání shora, když se čelo zmenšilo a jeho velikost, vynásobená beta, je menší než počet vrcholů.
3. Shora: sleduj každý odkaz z čela; vrchol, který vidíš poprvé, dostane další vzdálenost a za rodiče vrchol z čela.
4. Zdola: každý dosud nedosažený vrchol ať projde odkazy, které vedou do něj, a skončí u prvního, který přichází z čela.
5. Nalezené vrcholy jsou nové čelo. Skonči, když úroveň nenajde žádný.

Vrchol, který žádná úroveň nenajde, má vzdálenost -1: od zdroje k němu žádné odkazy nevedou.

```math
\alpha\,m_f > m_u, \qquad \beta\,n_f < n
```

K hledání zdola se přejde, když je odkazů m z rostoucího čela krát alpha víc než odkazů do dosud
nedosažených vrcholů. Shora se hledá zase, když je velikost zmenšujícího se čela krát beta menší než
počet vrcholů n.

## complexity-interpretation

Shora se každý odkaz z dosaženého vrcholu prohlédne jednou, a to je `top_down_edges`. Úroveň zdola
stojí nejvýš tolik, kolik odkazů vede do dosud nedosažených vrcholů, a obvykle mnohem méně, protože
vrchol skončí u prvního zásahu. Ty, které nic nenajdou, projdou všechny své odkazy a na další úrovni
zdola je projdou znovu. Na dlouhém úzkém grafu nebo vedle davu, na který zdroj nedosáhne, proto
může prohledávání prohlédnout víc než to obyčejné. Taková úroveň navíc projde všechny vrcholy,
dosažené i nedosažené, a to `edges_examined` nepočítá; hluboké prohledávání, které hledá stále zdola
vedle mnoha odkazů, které mu k ničemu nejsou, může narazit na limit 200 milionů operací. `edges_examined` říká, kolik jich opravdu
prohlédlo; než uvěříš názvu, obě čísla porovnej.

## experiment

1. Spusť referenční web a projdi stopu krok za krokem. První úroveň se hledá shora, druhá už zdola.
2. Porovnej `edges_examined` s `top_down_edges`, pak nastav alpha na 0 a spusť znovu: vzdálenosti jsou stejné a obě čísla se rovnají.
3. Nastav alpha na 2 a beta na 3: prohledávání hledá zdola jen jednu úroveň.
4. Spusť případ `bottom-up-costs-more` a najdi vrcholy, jejichž odkazy se na každé úrovni po první čtou zbytečně.
5. Spusť rozbité varianty a přečti, které vlastnosti u každé jmenuje nezávislé orákulum.

## teaching

Zeptej se třídy, kdo už slyšel novinku. Dokud ji zná jen pár lidí, je rychlejší, když ji řeknou
ostatním; jakmile ji zná většina, je rychlejší, když se zbytek zeptá prvního, koho potká. Pak se
zeptej, čí odpověď se počítá: kdo ji slyšel teprve v tomhle kole, je o krok dál, a proto vrchol
přijme jen souseda z čela. Nakonec ať třída nakreslí graf, na kterém se ptát stojí víc než říkat.

## accessibility

Obrázek říká svůj stav textem: kolik kroků je zobrazeno, kolik vrcholů je dosaženo, kolik úrovní je
dokončeno a kolik odkazů se prohlédlo. Každý vrchol říká svou vzdálenost a každá dokončená úroveň
svou stranu a cenu; strany od sebe odliší šipka nahoru nebo dolů i bez barvy. Každý krok má popisek,
takže čtečka obrazovky může běh sledovat. Posuvník Krok se ovládá šipkami.

## objective.distances

Najdi vzdálenost každého vrcholu od zdroje v odkazech, úroveň po úrovni, a pojmenuj vrchol, ze kterého nejkratší cesta přichází.

## objective.cost-of-a-side

Řekni, kolik úroveň stojí z každé strany, a pochop, proč je hledání rodiče levné, jakmile je čelo velké.

## objective.the-rule

Sleduj pravidlo, které volí stranu, a z počtů přečti, co proti obyčejnému prohledávání ušetřilo nebo ztratilo.

## misconception.different-distances

Obě strany mohou dát různé vzdálenosti; na každé úrovni najdou tytéž vrcholy a liší se jen práce, i když vrchol může jmenovat jiného, stejně dobrého rodiče.

## misconception.always-cheaper

Zdola je to vždycky levnější; s malým čelem projde většina vrcholů všechny své odkazy a nic nenajde.

## misconception.any-neighbour

Vrchol hledající zdola se smí zastavit u kteréhokoli už dosaženého souseda; počítá se jen soused z čela, protože ten, který byl dosažen teprve na téhle úrovni, je o odkaz dál.
