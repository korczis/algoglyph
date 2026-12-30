---
schema: algoglyph.i18n/v1
id: bellman-ford
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:aff7929226e036f5"
  summary: "sha256:d0c48d531fc809a6"
  explanation: "sha256:cd4e31525c5ecb73"
  complexity: "sha256:a1d216f55456010e"
  exercise.lengths-without-sign: "sha256:457d575916fcac39"
  exercise.stop-too-early: "sha256:a29052931525ab68"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.weighted-graph-and-a-source: "sha256:c0cfb74aa81c5e14"
  property.distances-least-from-source: "sha256:1481a0ab6877ddff"
  property.negative-cycle-told-and-shown: "sha256:d7571b87c4795722"
  property.parents-lead-to-the-source: "sha256:7a0e78e175294d63"
  property.relaxation-rounds-replay: "sha256:b066fbfc9c1ea456"
  formal.scope: "sha256:a56bc711bc12461a"
  param.edges: "sha256:18983b46ad653f6d"
  param.source: "sha256:19c485b4c95fb1cb"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:7323bb6e32322b89"
  steps: "sha256:b9e39b74360a4116"
  complexity-interpretation: "sha256:5e59da1245a08d57"
  experiment: "sha256:78cee52153ffee9b"
  teaching: "sha256:ba451f283ff723f3"
  accessibility: "sha256:68afdd16ab60498e"
  objective.relax-until-nothing-changes: "sha256:3cc79d11b9686fa4"
  objective.why-v-minus-one: "sha256:1e69e993b4642d9f"
  objective.find-the-cycle: "sha256:e36dd4723522fb26"
  misconception.negative-edge-negative-cycle: "sha256:99b7523978896d9b"
  misconception.always-v-minus-one: "sha256:99283269dea8805b"
  misconception.add-a-constant: "sha256:9a2f6a2b936e321b"
identical:
  - complexity
---

## title

Bellmanův–Fordův algoritmus

## summary

Nejkratší vzdálenosti z jednoho zdroje v orientovaném grafu, jehož hrany mohou mít zápornou váhu:
v kolech uvolňuje každou hranu vedoucí z dosaženého vrcholu, tedy sníží vzdálenost jejího konce všude,
kde hrana nabízí kratší cestu, dokud některé kolo nezmění nic.

## explanation

Po kole k má konečnou vzdálenost každý vrchol, jehož nejkratší cesta má nejvýš k hran. Není-li dosažitelný
záporný cyklus, stačí tedy vždy V − 1 kol a kola skončí dřív prvním, které nic nezmění. V-té kolo, které
ještě některou vzdálenost sníží, prozradí záporný cyklus; najde se chůzí po rodičovských hranách zpět od
vrcholu, který toto kolo snížilo naposled, a `cycle` ho uvádí v pořadí hran. Každý řádek `by_round` je
jedno kolo: uvolněné hrany, poprvé dosažené vrcholy a celkový pokles vzdáleností, které už byly konečné.
`dist` je null tam, kam se ze zdroje nedá dojít; `parent` je vrchol, ze kterého vzdálenost pochází, −1
u zdroje a u nedosažených.

## complexity

O(VE)

## motivation

Směnárník převádí peníze řetězem kurzů, hybridní auto se z kopce dobíjí, směrovač zná vzdálenosti jen
z doslechu od sousedů. V prvních dvou případech může krok stát méně než nic a Dijkstrova metoda, která se
k hotovému vrcholu nevrací, pak odpovídá špatně. Bellman a Ford v padesátých letech popsali trpělivou
cestu: procházet všechny hrany znovu a znovu, dokud se něco zlepšuje.

## steps

1. Zdroji dejte vzdálenost 0 a ostatní nechte bez ní.
2. Projděte všechny hrany v daném pořadí. U každé, jejíž začátek má vzdálenost, zjistěte, zda se přes ni dá na její konec dojít levněji.
3. Pokud ano, snižte vzdálenost konce a jako rodiče si zapište začátek.
4. Když celé kolo nezmění nic, skončete: vzdálenosti jsou konečné.
5. Pokud V-té kolo stále něco mění, zdroj dosáhne na záporný cyklus. Najdete ho chůzí po rodičích zpět od naposled změněného vrcholu.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

Hrana z u do v s váhou w sníží vzdálenost svého konce, když je cesta přes ni levnější.

## complexity-interpretation

Každé kolo se podívá nejvýš na E hran a kol je nejvýš V, takže dvojnásobný graf je v nejhorším případě
čtyřikrát pomalejší. O tom, jak blízko se k tomu dostanete, rozhoduje pořadí hran: ve směru cesty je vše
hotové v jednom kole a druhé to potvrdí, proti směru vyřeší každé kolo jen jeden další vrchol.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/bellman-ford?lang=cs) a spusťte níže
uvedený požadavek. Hrany cesty jsou v nejhorším pořadí, takže jsou potřeba čtyři kola. Otočte seznam a
stačí dvě. Potom přidejte hranu `[3,1,-3]`: kruh vrcholů 1, 2 a 3 teď s každým oběhem ztrácí 1 a odpověď
ho pojmenuje.

```json input
{"vertices":4,"source":0,"edges":[[2,3,1],[1,2,1],[0,1,1]]}
```

## teaching

Ať studenti hrají vrcholy a jednou za kolo zavolají na sousedy svou nejlepší vzdálenost; kola pak není
třeba vysvětlovat. První rozbité cvičení počítá zisk jako náklad a levnou okliku mine. Druhé skončí
o kolo dřív, což vypadá neškodně, dokud hrany nestojí ve špatném pořadí.

## accessibility

Stopa je tabulka s jedním řádkem na kolo: uvolněné hrany, poprvé dosažené vrcholy a celkový pokles.
Nedosažitelný vrchol má vzdálenost null, nikdy jen jinou barvu. Tabule uvádí počet kol, dosažené vrcholy
i záporný cyklus jako údaje v textu a ovládá se jezdci a nabídkami, které fungují z klávesnice.

## objective.relax-until-nothing-changes

Uvolňovat v kolech každou hranu z dosaženého vrcholu a sledovat, jak vzdálenosti kolo za kolem klesají,
dokud některé kolo nic nezmění, čímž výpočet skončí dřív.

## objective.why-v-minus-one

Vysvětlit, proč bez dosažitelného záporného cyklu vždy stačí V − 1 kol a proč V-té kolo, které ještě
zlepší některou vzdálenost, takový cyklus prozradí.

## objective.find-the-cycle

Najít záporný cyklus chůzí po rodičovských hranách zpět od vrcholu, který zlepšilo poslední kolo.

## misconception.negative-edge-negative-cycle

Záporné váhy hran samy o sobě netvoří záporný cyklus; vstup se znaménky má záporné hrany, ale díky své
konstrukci žádný záporný cyklus.

## misconception.always-v-minus-one

Vždy je potřeba V − 1 kol; výpočet však končí prvním kolem, které nic nezmění, a při šťastném pořadí hran
je to hned druhé.

## misconception.add-a-constant

Přičtením konstanty ke všem vahám se záporných hran bezpečně zbavíme; cestě se ale přičte jednou za každou
hranu, takže nejkratší může být potom jiná cesta.

## exercise.lengths-without-sign

Vezměte u každé váhy absolutní hodnotu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum
označí. Která cesta k vrcholu 1 má teď přednost a kolik doopravdy stojí?

## exercise.stop-too-early

Ukončete hledání kolem, které změnilo jednu vzdálenost, místo kolem, které nezměnilo žádnou. Hrany tu
stojí v nejhorším pořadí; ke kterému vrcholu se nikdy nedojde?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.weighted-graph-and-a-source

vertices je celé číslo od 1 do 100; edges je seznam nejvýš 2 000 celočíselných trojic [odkud, kam, váha]
s oběma konci od 0 do vertices − 1 a s |váhou| ≤ 1 000 000; a source je jeden z vrcholů.

## property.distances-least-from-source

vrchol má vzdálenost právě tehdy, když se k němu ze zdroje dá dojít, a bez záporného cyklu je to nejmenší
cena ze všech sledů

## property.negative-cycle-told-and-shown

stav říká, zda zdroj dosáhne na záporný cyklus, a uvedený cyklus jím skutečně je a vede po hranách grafu

## property.parents-lead-to-the-source

bez záporného cyklu vedou rodiče každého dosaženého vrcholu zpět ke zdroji a hrany po cestě dávají jeho
vzdálenost

## property.relaxation-rounds-replay

každé kolo uvolňuje hrany v daném pořadí a počty, vzdálenosti i rodiče jsou ty, které kola zanechají

## formal.scope

Lean dokazuje, že po k kolech nepřevýší vzdálenost cenu žádného sledu o nejvýš k hranách, že kolo, které
nic nezmění, zanechá nejmenší ceny a že žádné takové nenastane, dokud zdroj dosáhne na záporný cyklus, a
formuluje vzdálenosti každého referenčního případu; nic nedokazuje, že algorithm.rhai počítá právě tento
model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.source

vrchol, od kterého se vzdálenosti měří

## param.edges

orientované hrany [odkud, kam, váha], |váha| ≤ 1 000 000
