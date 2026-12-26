---
schema: algoglyph.i18n/v1
id: kosaraju-scc
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:309afb0a4241e93a"
  summary: "sha256:dbb8efcf01e9a35d"
  explanation: "sha256:18462057d651034b"
  complexity: "sha256:2f838c97687d0598"
  exercise.never-turn-round: "sha256:37d5da6a5c3b2f9d"
  exercise.first-finished-first: "sha256:3203229b12278fe3"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.edges-among-the-vertices: "sha256:a071d91aa1692e8f"
  property.two-share-a-component-when-mutual: "sha256:9209e75d3443ddcc"
  property.found-in-sink-order: "sha256:5e325ac9df2e4b08"
  property.two-searches-replay: "sha256:7a710c6c452ef345"
  formal.scope: "sha256:60660c1a2f4eb9f5"
  param.edges: "sha256:b8aa20789a910545"
  param.vertices: "sha256:f5cd4c636a15172b"
  motivation: "sha256:b9cff4a9be29a720"
  steps: "sha256:55eb0a1c5f28a8e9"
  complexity-interpretation: "sha256:6fdbfb3eb9eb674d"
  experiment: "sha256:e4b3b70c776435f3"
  teaching: "sha256:832d079c013bfefe"
  accessibility: "sha256:69b96a973cf3dade"
  objective.against-then-along: "sha256:a13de14998e477ec"
  objective.colour-per-tree: "sha256:645d88b724af4fa5"
  objective.acyclic-means-single: "sha256:b3c377fb77caa392"
  misconception.one-search-is-enough: "sha256:72cc204302faf6a6"
  misconception.both-the-same-way: "sha256:1390616aab53b1a0"
  misconception.second-depth-first: "sha256:a38e4dc218564b1f"
identical:
  - complexity
---

## title

Silné komponenty (Kosaraju)

## summary

Rozdělí vrcholy orientovaného grafu na silné komponenty, největší množiny, v nichž každý vrchol dosáhne na
každý jiný, a to dvěma obyčejnými prohledáváními: jedním proti hranám, které najde pořadí, a jedním po
hranách, které komponenty posbírá.

## explanation

První prohledávání jde do hloubky po obrácených hranách a každý vrchol zapíše, když je s ním hotové. Druhé
bere vrcholy v opačném pořadí, naposled dokončený první; vše, kam se po hranách dostane z dosud
nezařazeného vrcholu, je jedna komponenta. `component` dává každému vrcholu číslo jeho komponenty v pořadí,
v jakém se našly, a žádná hrana nevede do komponenty nalezené později. Každý řádek `steps` je jeden vrchol:
dokončený v prvním průchodu (komponenta −1) a potom odebraný ve druhém se svou komponentou. Oba průchody se
na každou hranu podívají jednou, takže `edge_checks` je dvojnásobek počtu hran.

## complexity

O(V + E)

## motivation

Stránky, které na sebe odkazují dokola, moduly, které se navzájem importují, firmy, které se navzájem
vlastní: zvenku je každá taková skupina jedna věc. Ptát se u každé dvojice, zda na sebe dosáhnou, trvá příliš
dlouho. S. Rao Kosaraju si roku 1978 všiml, že to zvládnou dvě obyčejná prohledávání, pokud jedno z nich
půjde opačným směrem.

## steps

1. Prohledávejte do hloubky proti směru hran a po každém konci začněte znovu z dalšího vrcholu. Vrchol zapište, když už z něj není kam pokračovat.
2. Čtěte seznam od konce. Vezměte první vrchol, který ještě nemá komponentu.
3. Jděte z něj po směru hran a nikdy nevstupujte do vrcholu, který komponentu už má. Vše, kam dojdete, je jedna komponenta.
4. Opakujte od dalšího vrcholu seznamu bez komponenty, dokud nějaký zbývá.

## complexity-interpretation

Obě prohledávání se na každou hranu podívají jednou, takže práce roste spolu s grafem: dvakrát víc vrcholů a
hran, dvakrát delší čas. Tarjanově metodě stačí jedno prohledávání, ale musí si cestou víc pamatovat.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?lang=cs) a spusťte níže
uvedený požadavek. Kruh vrcholů 0, 1 a 2 vede dál do vrcholu 3, a přesto se 3 najde první a sama. Přidejte
hranu `[3,0]` a zbude jediná komponenta.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,0],[2,3]]}
```

## teaching

Zeptejte se, kde smí prohledávání po hranách začít, aby nevyběhlo ze své komponenty; odpověď, totiž v té,
ze které žádná hrana nevede, je právě to, co najde první průchod. První rozbité cvičení se zapomene otočit.
Druhé začne na špatném konci seznamu, v komponentě, která vede do dalších.

## accessibility

Stopa je tabulka s jedním řádkem na vrchol a průchod a slovem říká, kterým směrem prohledávání šlo.
Komponenty jsou seznamy čísel, nikdy je neodlišuje jen barva. Tabule uvádí jejich počet i největší z nich
v textu a její nabídka a jezdce fungují z klávesnice.

## objective.against-then-along

Prohledat do hloubky obrácený graf a potom graf samotný v obráceném pořadí dokončení; každý strom druhého
prohledávání je silná komponenta.

## objective.colour-per-tree

Sledovat, jak druhý průchod bere kořeny v obráceném pořadí dokončení a každý strom obarví vlastní barvou,
takže vrcholy, které na sebe navzájem dosáhnou, mají barvu stejnou.

## objective.acyclic-means-single

Všimnout si, že každá komponenta vrstveného acyklického grafu je jediný vrchol, protože se v něm žádný
vrchol nedostane zpět k sobě.

## misconception.one-search-is-enough

Stačilo by jedno prohledávání po hranách; z vrcholu, který vede ven ze své komponenty, však poběží dál do
další a obě smíchá.

## misconception.both-the-same-way

Obě prohledávání mohou jít po směru hran; jedno však musí jít proti, jinak pořadí dokončení neříká nic
o tom, kde začít.

## misconception.second-depth-first

I druhé prohledávání musí jít do hloubky; ve skutečnosti tam poslouží jakékoli, protože záleží jen na množině
vrcholů, kam se dostane.

## exercise.never-turn-round

Nechte jít proti hranám i druhé prohledávání, výpočet spusťte a přečtěte si, které vlastnosti nezávislé
orákulum označí. Který vrchol se přidá ke komponentě, do které nepatří?

## exercise.first-finished-first

Začněte druhé prohledávání u vrcholu dokončeného jako první místo posledního. Proč teď vyběhne ze své
komponenty?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.edges-among-the-vertices

vertices je celé číslo od 1 do 300 a edges je seznam nejvýš 3 000 celočíselných dvojic [odkud, kam] s oběma
konci od 0 do vertices − 1.

## property.two-share-a-component-when-mutual

dva vrcholy mají společnou komponentu právě tehdy, když prohledávání do šířky z každého dosáhne na druhý;
seznamy, počet i největší komponenta říkají totéž

## property.found-in-sink-order

žádná hrana nevede do komponenty nalezené později

## property.two-searches-replay

vrcholy se dokončují proti hranám a potom odebírají po nich v popsaném pořadí a na každou hranu se výpočet
podívá dvakrát

## formal.scope

Lean dokazuje, že když první prohledávání dokončí vrchol dřív než jiný, který na něj dosáhne, jen tehdy,
dosáhne-li i on na ten druhý, je každý strom druhého prohledávání právě jedna silná komponenta, a formuluje
komponenty každého referenčního případu; nic nedokazuje, že prohledávání do hloubky dokončuje vrcholy
v takovém pořadí, ani že algorithm.rhai počítá právě tento model.

## param.vertices

vrcholy jsou 0 až n − 1

## param.edges

orientované hrany [odkud, kam]
