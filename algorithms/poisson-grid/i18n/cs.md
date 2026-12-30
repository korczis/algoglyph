---
schema: algoglyph.i18n/v1
id: poisson-grid
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:4282f1301fddfe61"
  summary: "sha256:5e3a96544b5f6504"
  explanation: "sha256:55cedb11b3e0c9ad"
  complexity: "sha256:9b69f738622ddbcf"
  exercise.half-step: "sha256:a4e4d8d141719739"
  exercise.check-lies: "sha256:f55b97674cc345e6"
  precondition.grid-and-solver-in-range: "sha256:0d5244e08286f004"
  precondition.charges-inside-the-box: "sha256:2fb09a724a7c139f"
  precondition.electrodes-in-range: "sha256:889825bf9b61575d"
  property.held-nodes-held: "sha256:ec6f83b5b86681b7"
  property.residual-recomputes: "sha256:5c449ce4aeb706d8"
  property.potential-matches-gauss-seidel: "sha256:f9c9ecfd12973b9e"
  property.solve-counts-follow: "sha256:bcb6efafed39f829"
  formal.scope: "sha256:8e54542dd74058d8"
  param.cells: "sha256:554e50424048d657"
  param.charges: "sha256:451b4ef267504572"
  param.electrodes: "sha256:7584dedc3dfd8d52"
  param.max_iterations: "sha256:8b8bd92b745aef0b"
  param.tol: "sha256:d2a09edb316b894e"
  motivation: "sha256:7c7601d47d23d06f"
  steps: "sha256:b37d3a9bfe7b54c6"
  complexity-interpretation: "sha256:b02ed6804853d3f1"
  experiment: "sha256:7722ab11ad0d96cf"
  teaching: "sha256:5d565d82156ee5ce"
  accessibility: "sha256:a86267313b6376e0"
  objective.series-check: "sha256:c907c0381acdccf7"
  objective.flux-and-capacitance: "sha256:ef85a4dd0b5a1a40"
  objective.cage: "sha256:74a97385983b8d5d"
  objective.dielectric: "sha256:83dfa0aa859caa06"
  misconception.shielding-needs-ground: "sha256:cdb423e1ac2e180e"
  misconception.uniform-error: "sha256:f7212f877a362a0e"
  misconception.boundary-inwards: "sha256:80f1403bd3c8f63b"
---

## title

Poissonova rovnice na mřížce metodou sdružených gradientů

## summary

Potenciál v uzemněné čtvercové krabici s liniovými náboji a elektrodami, stejně jako na ploše: −∇²φ = ρ vzorkovaná v (cells + 1)² uzlech s krokem h = 1/cells, okraj krabice držený na 0, každá elektroda obdélník vnitřních uzlů držených na jejím potenciálu (kde se dvě překrývají, vyhrává pozdější) a volné uzly řešené metodou sdružených gradientů s Jacobiho předpodmíněním, dokud relativní reziduum ‖ρ − Aφ‖ / ‖b‖ není nejvýše `tol`.

## explanation

Náboj q v uzlu (i, j) je tam hustota q / h². (Aφ) v uzlu je pětibodová diference (4φ − čtyři sousedé) / h². `residuals` je relativní reziduum před první iterací a po každé z nich, tak jak ho nese rekurence; `iterations` je počítá a `converged` říká, zda je poslední v mezích `tol`. `phi[j][i]` je potenciál v uzlu (i, j). Používají se jen čtyři aritmetické operace a druhá odmocnina, každou IEEE 754 zaokrouhluje správně, takže čísla jsou na každém stroji stejná.

## complexity

O(n) iterací sdružených gradientů, každá s prací O(n²), na mřížce n × n

## exercise.half-step

Posuň potenciál podél každého směru hledání jen do poloviny, zatímco rekurence rezidua stále předpokládá celý krok, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Řešení stále hlásí konvergenci.

## exercise.check-lies

Stejný poloviční krok, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.grid-and-solver-in-range

cells je celé číslo od 2 do 32, tol číslo od 1e-10 do 0.01 a max_iterations celé číslo od 1 do 5000, deklarované meze balíčku.

## precondition.charges-inside-the-box

Nejvýše 16 nábojů, každý ve vnitřním uzlu (i a j od 1 do cells − 1) s q v rozsahu ±1e6.

## precondition.electrodes-in-range

Nejvýše 8 elektrod, každá s celočíselnými rohy i0, j0, i1, j1 a potenciálem v v rozsahu ±1e6.

## property.held-nodes-held

phi má rozměr (cells + 1) × (cells + 1), okraj krabice je na 0 a každý uzel elektrody na jejím potenciálu

## property.residual-recomputes

relativní reziduum ‖ρ − Aφ‖ / ‖b‖, přepočtené z phi, je při konvergenci v mezích tol (s rezervou setiny tol a 1e-13)

## property.potential-matches-gauss-seidel

phi je od Gaussova–Seidelova řešení nejvýše (deklarované reziduum + Gaussovo–Seidelovo) / λ_min, což je mez, kterou dává nejmenší vlastní číslo operátoru

## property.solve-counts-follow

iterations je počet reziduí po prvním, residual poslední z nich a nodes a free počítají mřížku

## formal.scope

Lean dokazuje v přesných zlomcích princip maxima pro pětibodové rovnice, že mají nejvýš jedno řešení, že potenciál, který každou z nich mine nejvýš o r, je od něj nejvýš o r·c²/8, a že každé řešení leží v uvedené toleranci od všech referenčních hodnot. Nic nedokazuje, že řešení existuje, že sdružené gradienty konvergují, ani že algorithm.rhai počítá své reziduum správně; Rhai je ověřováno shodou s Gaussovým–Seidelovým řešením napsaným odděleně od něj v mezích, které dává nejmenší vlastní číslo operátoru, a každá odpověď MCP je certifikována reziduem přepočteným z potenciálu.

## param.cells

počet buněk mřížky přes krabici; mřížka má na každé straně cells + 1 uzlů

## param.charges

liniové náboje ve vnitřních uzlech: i a j od 1 do cells − 1, q v rozsahu ±1e6

## param.electrodes

obdélníky vnitřních uzlů, i0..i1 krát j0..j1, držené na potenciálu v v rozsahu ±1e6

## param.max_iterations

nejvyšší počet spuštěných iterací sdružených gradientů

## param.tol

relativní reziduum, u kterého se řešení zastaví

## motivation

Většina úloh elektrostatiky, kabel s neobvyklým průřezem, senzor u uzemněného pouzdra, pole elektrod,
nemá uzavřený tvar. Mřížka promění Poissonovu rovnici v jednu lineární rovnici na uzel a metoda
sdružených gradientů vyřeší tuto řídkou symetrickou soustavu za několik desítek průchodů místo
kubické ceny eliminace. Stejné řešení je tlakovým krokem simulace tekutin a ustáleným stavem difúze,
takže stojí za to vědět, kdy jeho reziduu věřit.

## steps

1. Vzorkuj jednotkovou krabici v `(cells + 1)²` uzlech; drž okraj na 0 a každý uzel elektrody na jejím potenciálu.
2. Polož každý náboj `q` do jeho uzlu jako hustotu.
3. Začni od nuly ve volných uzlech; počáteční reziduum `b` je náboj plus tah držených sousedů.
4. Spusť sdružené gradienty s Jacobiho předpodmíněním: směr hledání, krok `α` podél něj, nové reziduum, další směr.
5. Zastav, když relativní reziduum je nejvýše `tol`, nebo po `max_iterations`.

```math
\rho = \frac{q}{h^2}, \qquad \frac{\lVert \rho - A \varphi \rVert}{\lVert b \rVert} \le \mathrm{tol}
```

Náboj q v uzlu platí jako hustota ρ na čtverci o straně h. Běh končí, když je to, co operátor A při
potenciálu φ z ρ ponechá, malé proti počátečnímu reziduu b.

## complexity-interpretation

Každá iterace použije pětibodový operátor jednou na každý volný uzel, práce O(n²) na mřížce n × n.
Sdružené gradienty potřebují pro tento operátor zhruba O(n) iterací, takže řešení stojí O(n³), hluboko
pod O(n⁶) eliminace n² neznámých. `iterations` je počítá a `residuals` ukazuje konvergenci; reziduum
neklesá monotónně, protože předpodmíněná metoda minimalizuje jinou normu.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/poisson-grid) a spusť referenční
požadavek níže: náboj vedle držené desky na mřížce o 8 buňkách. Sleduj, jak reziduum během iterací
klesá. Pak zvyš `cells` na 32 a uvidíš, že počet iterací roste zhruba úměrně, a uvolni `tol` na
1e-4, abys viděl, kolik iterací stojí poslední cifry.

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"j0":2,"i1":6,"j1":6,"v":0.25}],"tol":0.0000000001,"max_iterations":500}
```

## teaching

Nech žáky odhadnout, kde je potenciál největší, než spustí výpočet, a proč se uzly desky nehýbou.
Pokažené cvičení posune potenciál podél každého směru hledání jen do poloviny, zatímco rekurence
rezidua předpokládá celý krok: řešení stále hlásí konvergenci, takže ho odhalí až reziduum přepočtené
ze samotného potenciálu a nezávislé Gaussovo–Seidelovo řešení. Řekni nahlas, že soubor v Leanu
dokazuje, co malé reziduum znamená, ne že ho řešení dosáhne; certifikátem je přepočtené reziduum a nejmenší vlastní číslo operátoru z něj dělá mez chyby.

## accessibility

IDE ukazuje stopu jako tabulku, jeden řádek na iteraci s jejím relativním reziduem, takže konvergence
se čte jako čísla, nikdy jen jako křivka. `phi` ve výsledku je mřížka obyčejných čísel, řádek po
řádku, a `iterations`, `residual` a `converged` jsou jednotlivé hodnoty, které čtečka obrazovky
oznámí. Posuvník Step prochází iteracemi pomocí šipek.

## objective.series-check

Vyřeš Poissonovu rovnici na mřížce a ověř ji proti nezávislému řešení řadou, s očekávaným druhým řádem.

## objective.flux-and-capacitance

Změř náboj vodiče jako tok z něj a kapacitu jako náboj dělený potenciálem.

## objective.cage

Uvidíš, že do uzavřeného vodiče nevnikne žádné pole, ať jsou venku jakékoli náboje.

## objective.dielectric

Sleduj, jak dielektrikum zeslabí pole uvnitř sebe na 2/(1 + ε/ε₀).

## misconception.shielding-needs-ground

Stínění vodiče nepotřebuje uzemnění; držen na jakémkoli potenciálu má uvnitř všude tentýž potenciál.

## misconception.uniform-error

Chyba mřížky není rovnoměrná; je největší u zdrojů a u zakřivených ploch kreslených jako schody.

## misconception.boundary-inwards

Iterace nekonvergují postupně od okraje dovnitř; sdružené gradienty opravují všechna měřítka najednou, jemná nejdřív.
