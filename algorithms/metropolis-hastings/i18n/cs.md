---
schema: algoglyph.i18n/v1
id: metropolis-hastings
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:73d29129c573354f"
  summary: "sha256:b00022418975bddb"
  explanation: "sha256:9b7fc0d48da09128"
  complexity: "sha256:6ef5563ae6c44ff0"
  exercise.forget-the-way-back: "sha256:259ab896021fecf0"
  exercise.check-lies: "sha256:9845848d15802a2a"
  precondition.weights-around-the-ring: "sha256:377bd82eebd2b3a7"
  precondition.chance-of-the-right: "sha256:c1da6b839c748596"
  precondition.two-numbers-a-step: "sha256:2a0b346015493183"
  property.proposals-to-a-neighbour: "sha256:a399be3708f6d1c9"
  property.chance-from-the-weights: "sha256:1111a82eaef68ee9"
  property.visits-count-every-step: "sha256:d9955e5376dc16eb"
  formal.scope: "sha256:fa5cbc942cbaf1db"
  param.right: "sha256:87e3927d1b17a03c"
  param.start: "sha256:990860c24c7ee222"
  param.uniforms: "sha256:f0fa448e132ff5b3"
  param.weights: "sha256:d550ae3787211c3f"
  motivation: "sha256:d728f7e4f9e7a2fe"
  steps: "sha256:c0e501936292ff83"
  complexity-interpretation: "sha256:949f14ddd72be47c"
  experiment: "sha256:9362d8c72f0021cf"
  teaching: "sha256:2a71de8010e816cc"
  accessibility: "sha256:dc3b0c22596c6525"
  objective.chance-of-a-step: "sha256:7ce9b75e65f4ce99"
  objective.staying-counts: "sha256:2c1714dc5d267b62"
  objective.length-of-the-steps: "sha256:2ec7a0e3d0512945"
  misconception.climbs-and-stays: "sha256:f956315dcdeef5fd"
  misconception.independent-draws: "sha256:4dd0a15b56d8127d"
  misconception.taken-is-good: "sha256:25209342023cd88a"
---

## title

Metropolisův–Hastingsův algoritmus

## summary

Procházka, která se na každém kroku ptá, zda jít, nebo zůstat, a tak navštíví každé místo tolikrát, kolik váží.

## explanation

Stavy stojí v kruhu, každý se svou vahou ve `weights`; součet vah nemusí být 1. Krok vezme dvě z `uniforms`. První navrhne souseda: pravého, je-li pod `right`, jinak levého. Pak procházka porovná dva toky: váhu zde krát šanci navrhnout tento krok a váhu tam krát šanci navrhnout cestu zpět. Je-li tok zpět větší, krok se udělá. Není-li, udělá se s podílem obou jako šancí `chance`, o čemž rozhodne druhé číslo. Neudělaný krok se počítá jako další návštěva zde. `steps` drží každý návrh s jeho šancí a s tím, zda se udělal, `visits`, kolikrát procházka po kroku stála na každém stavu, a `moves`, kolik kroků se udělalo.

## complexity

O(1) na krok; kolik kroků stačí, záleží na vahách a předem se to neví

## exercise.forget-the-way-back

Vynech z porovnání cestu zpět a ber jen váhy. Spusť to s tlakem doprava a přečti, kterou vlastnost nezávislé orákulum jmenuje. Je to pravidlo z roku 1953, které platí, jen když jsou obě cesty stejně pravděpodobné.

## exercise.check-lies

Počítej jen udělané kroky a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.weights-around-the-ring

weights je 2 až 1024 čísel, každé 0 nebo od 1e-6 do 1e6, a start je stav s vahou nad 0.

## precondition.chance-of-the-right

right je od 0,01 do 0,99.

## precondition.two-numbers-a-step

uniforms je sudý počet, nejvýš 8192 čísel od 0 těsně pod 1.

## property.proposals-to-a-neighbour

každý krok vychází odtud, kde minulý skončil, a navrhuje souseda, kterého určí jeho první číslo

## property.chance-from-the-weights

krok má šanci, která ho vyrovná s cestou zpět, a rozhoduje jeho druhé číslo

## property.visits-count-every-step

visits počítá stav po každém kroku, udělaném i neudělaném, a moves udělané kroky

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, každý kruh, všechny váhy ne menší než 0 a každou šanci navrhnout pravého souseda, že ze dvou toků propuštěných šancí jde přesně tolik jedním směrem jako druhým, totiž menší z obou, že jeden krok samotné procházky, sečtený přes všechny dvojice rovnoměrně rozložených čísel mřížky, kterou každá šance dělí, nechá chodce rozestavené na kruhu podle vah, že takové mřížky má každý kruh, že procházka, která může navrhnout oba směry, nikdy nepřijde do stavu s vahou 0, a že každý referenční případ projde uvedenými stavy s uvedenými šancemi. Nic nedokazuje, že procházka z jednoho začátku k vahám dojde nebo jak dlouho jí to potrvá, že váhy zachovají čísla losovaná jinak, cokoli o počtech návštěv, o zaokrouhlování a o procházce na obrázku ani to, že skript v Rhai počítá tento model.

## param.weights

váha každého stavu po kruhu, 2 až 1024 čísel, každé 0 nebo od 1e-6 do 1e6

## param.right

šance navrhnout pravého souseda, 0,01 až 0,99; jinak je to levý

## param.start

stav, na kterém procházka začíná, počítáno od 0; jeho váha je nad 0

## param.uniforms

dvě čísla od 0 těsně pod 1 na každý krok, sudý počet, nejvýš 8192

## motivation

Fyzici chtěli průměr přes všechna rozložení částic v krabici. Je jich příliš mnoho na to, aby se prošla, a většina
skoro nenastává. Procházka, která dává přednost pravděpodobným právě o tolik, o kolik pravděpodobnější jsou, mění
průměr přes všechna v průměr podél cesty.

## steps

1. Prvním číslem navrhni souseda.
2. Spočítej tok tam, váhu zde krát šanci ho navrhnout, a tok zpět.
3. Je-li tok zpět aspoň tak velký, jdi. Jinak jdi, když je druhé číslo pod podílem obou.
4. Započítej stav, na kterém procházka je, ať se pohnula, nebo ne.

```math
\alpha = \min \left( 1, \frac{w_j q_{ji}}{w_i q_{ij}} \right)
```

Šance α přejít ze stavu i k sousedovi j je tok zpět lomeno tok tam, nejvýše však jedna. Tok je váha w
stavu krát šance q navrhnout z něj ten druhý.

## complexity-interpretation

Krok stojí dva pohledy na váhy, ať je stavů kolikkoli. Počet kroků je jiná věc: roste s dobou, za kterou
procházka přejde z jedné těžké oblasti do druhé, a ta může být velmi dlouhá.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/metropolis-hastings) a spusť požadavek níže,
kruh s vahami 1, 2, 4 a 1. První dva kroky jdou do kopce a udělají se. Třetí chce z váhy 4 dolů na 1, má šanci
0,25 a jeho číslo 0,5 ho odmítne. Po šesti krocích jsou návštěvy 0, 3, 3 a 0. Nastav `right` na 0,75 a sleduj, jak
se šance změní, ačkoli váhy ne.

```json input
{"weights":[1,2,4,1],"right":0.5,"start":0,"uniforms":[0.25,0.5,0.25,0.75,0.25,0.5,0.75,0.25,0.75,0.75,0.25,0.125]}
```

## teaching

Postavte do kruhu židle a na každou jeden až šest bonbonů. Žák chodí podle mince a kostky: nahoru vždy, dolů jen
když to kostka dovolí. Ať třída zapisuje, kde po každém hodu stojí, a porovná to s bonbony.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na krok s tím, odkud, kam, s jakou šancí a zda se udělal, a `visits`
jako seznam čísel, takže nic nezávisí na barvě. Posuvník kroků prochází kroky šipkami.

## objective.chance-of-a-step

Spočítat šanci kroku ze dvou vah a dvou šancí návrhu.

## objective.staying-counts

Vysvětlit, proč se i neudělaný krok počítá jako návštěva.

## objective.length-of-the-steps

Poznat z procházky, zda je nejdelší krok příliš krátký, nebo příliš dlouhý.

## misconception.climbs-and-stays

Procházka nevyleze na vrchol, aby tam zůstala; dolů jde tak často, jak žádají váhy.

## misconception.independent-draws

Návštěvy nejsou nezávislé losy; sousední kroky se podobají, takže mnoho kroků vydá za málo losů.

## misconception.taken-is-good

Vysoký podíl udělaných kroků sám dobrým znamením není; příliš krátké kroky se udělají skoro všechny a nikam nevedou.
