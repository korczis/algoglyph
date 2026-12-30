---
# Derived by `node scripts/i18n.mjs --write` from algorithms/poisson-grid (i18n/*.md, algorithm.rhai, contract.json), algorithms/poisson-grid/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: poisson-grid
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Poissonova rovnice na mřížce metodou sdružených gradientů

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/poisson-grid?file=algorithms%2Fpoisson-grid%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Potenciál v uzemněné čtvercové krabici s liniovými náboji a elektrodami, stejně jako na ploše: −∇²φ = ρ vzorkovaná v (cells + 1)² uzlech s krokem h = 1/cells, okraj krabice držený na 0, každá elektroda obdélník vnitřních uzlů držených na jejím potenciálu (kde se dvě překrývají, vyhrává pozdější) a volné uzly řešené metodou sdružených gradientů s Jacobiho předpodmíněním, dokud relativní reziduum ‖ρ − Aφ‖ / ‖b‖ není nejvýše `tol`.

## Proč na tom záleží

Většina úloh elektrostatiky, kabel s neobvyklým průřezem, senzor u uzemněného pouzdra, pole elektrod,
nemá uzavřený tvar. Mřížka promění Poissonovu rovnici v jednu lineární rovnici na uzel a metoda
sdružených gradientů vyřeší tuto řídkou symetrickou soustavu za několik desítek průchodů místo
kubické ceny eliminace. Stejné řešení je tlakovým krokem simulace tekutin a ustáleným stavem difúze,
takže stojí za to vědět, kdy jeho reziduu věřit.

## Jak to funguje

Náboj q v uzlu (i, j) je tam hustota q / h². (Aφ) v uzlu je pětibodová diference (4φ − čtyři sousedé) / h². `residuals` je relativní reziduum před první iterací a po každé z nich, tak jak ho nese rekurence; `iterations` je počítá a `converged` říká, zda je poslední v mezích `tol`. `phi[j][i]` je potenciál v uzlu (i, j). Používají se jen čtyři aritmetické operace a druhá odmocnina, každou IEEE 754 zaokrouhluje správně, takže čísla jsou na každém stroji stejná.

### Krok za krokem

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

## Předpoklady

- cells je celé číslo od 2 do 32, tol číslo od 1e-10 do 0.01 a max_iterations celé číslo od 1 do 5000, deklarované meze balíčku.
- Nejvýše 16 nábojů, každý ve vnitřním uzlu (i a j od 1 do cells − 1) s q v rozsahu ±1e6.
- Nejvýše 8 elektrod, každá s celočíselnými rohy i0, j0, i1, j1 a potenciálem v v rozsahu ±1e6.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cells` | celé číslo | `8` | od 2, do 32 | počet buněk mřížky přes krabici; mřížka má na každé straně cells + 1 uzlů |
| `charges` | seznam záznamů (i, j, q) | `[{"i":3, "j":4, "q":1.5}]` | nejvýše 16 položek | liniové náboje ve vnitřních uzlech: i a j od 1 do cells − 1, q v rozsahu ±1e6 |
| `electrodes` | seznam záznamů (i0, i1, j0, j1, v) | `[{"i0":6, "i1":6, "j0":2, "j1":6, "v":0.25}]` | nejvýše 8 položek | obdélníky vnitřních uzlů, i0..i1 krát j0..j1, držené na potenciálu v v rozsahu ±1e6 |
| `max_iterations` | celé číslo | `500` | od 1, do 5000 | nejvyšší počet spuštěných iterací sdružených gradientů |
| `tol` | číslo | `1e-10` | od 1e-10, do 0.01 | relativní reziduum, u kterého se řešení zastaví |

## Výstup

| Pole | Typ |
|---|---|
| `converged` | ano, nebo ne |
| `free` | celé číslo |
| `iterations` | celé číslo |
| `nodes` | celé číslo |
| `phi` | [array] |
| `residual` | číslo |
| `residuals` | seznam čísel |

## Složitost

**O(n) iterací sdružených gradientů, každá s prací O(n²), na mřížce n × n**

Každá iterace použije pětibodový operátor jednou na každý volný uzel, práce O(n²) na mřížce n × n.
Sdružené gradienty potřebují pro tento operátor zhruba O(n) iterací, takže řešení stojí O(n³), hluboko
pod O(n⁶) eliminace n² neznámých. `iterations` je počítá a `residuals` ukazuje konvergenci; reziduum
neklesá monotónně, protože předpodmíněná metoda minimalizuje jinou normu.

## Cíle učení

- Vyřeš Poissonovu rovnici na mřížce a ověř ji proti nezávislému řešení řadou, s očekávaným druhým řádem.
- Změř náboj vodiče jako tok z něj a kapacitu jako náboj dělený potenciálem.
- Uvidíš, že do uzavřeného vodiče nevnikne žádné pole, ať jsou venku jakékoli náboje.
- Sleduj, jak dielektrikum zeslabí pole uvnitř sebe na 2/(1 + ε/ε₀).

## Časté omyly

- Stínění vodiče nepotřebuje uzemnění; držen na jakémkoli potenciálu má uvnitř všude tentýž potenciál.
- Chyba mřížky není rovnoměrná; je největší u zdrojů a u zakřivených ploch kreslených jako schody.
- Iterace nekonvergují postupně od okraje dovnitř; sdružené gradienty opravují všechna měřítka najednou, jemná nejdřív.

## Cvičení

- **half-step** · Posuň potenciál podél každého směru hledání jen do poloviny, zatímco rekurence rezidua stále předpokládá celý krok, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Řešení stále hlásí konvergenci.
- **check-lies** · Stejný poloviční krok, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/poisson-grid) a spusť referenční
požadavek níže: náboj vedle držené desky na mřížce o 8 buňkách. Sleduj, jak reziduum během iterací
klesá. Pak zvyš `cells` na 32 a uvidíš, že počet iterací roste zhruba úměrně, a uvolni `tol` na
1e-4, abys viděl, kolik iterací stojí poslední cifry.

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"j0":2,"i1":6,"j1":6,"v":0.25}],"tol":0.0000000001,"max_iterations":500}
```

## Co kontroluje nezávislé orákulum

- `held-nodes-held`: phi má rozměr (cells + 1) × (cells + 1), okraj krabice je na 0 a každý uzel elektrody na jejím potenciálu
- `residual-recomputes`: relativní reziduum ‖ρ − Aφ‖ / ‖b‖, přepočtené z phi, je při konvergenci v mezích tol (s rezervou setiny tol a 1e-13)
- `potential-matches-gauss-seidel`: phi je od Gaussova–Seidelova řešení nejvýše (deklarované reziduum + Gaussovo–Seidelovo) / λ_min, což je mez, kterou dává nejmenší vlastní číslo operátoru
- `solve-counts-follow`: iterations je počet reziduí po prvním, residual poslední z nich a nodes a free počítají mřížku

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje v přesných zlomcích princip maxima pro pětibodové rovnice, že mají nejvýš jedno řešení, že potenciál, který každou z nich mine nejvýš o r, je od něj nejvýš o r·c²/8, a že každé řešení leží v uvedené toleranci od všech referenčních hodnot. Nic nedokazuje, že řešení existuje, že sdružené gradienty konvergují, ani že algorithm.rhai počítá své reziduum správně; Rhai je ověřováno shodou s Gaussovým–Seidelovým řešením napsaným odděleně od něj v mezích, které dává nejmenší vlastní číslo operátoru, a každá odpověď MCP je certifikována reziduem přepočteným z potenciálu.

## Poznámky pro výuku

Nech žáky odhadnout, kde je potenciál největší, než spustí výpočet, a proč se uzly desky nehýbou.
Pokažené cvičení posune potenciál podél každého směru hledání jen do poloviny, zatímco rekurence
rezidua předpokládá celý krok: řešení stále hlásí konvergenci, takže ho odhalí až reziduum přepočtené
ze samotného potenciálu a nezávislé Gaussovo–Seidelovo řešení. Řekni nahlas, že soubor v Leanu
dokazuje, co malé reziduum znamená, ne že ho řešení dosáhne; certifikátem je přepočtené reziduum a nejmenší vlastní číslo operátoru z něj dělá mez chyby.

## Přístupnost

IDE ukazuje stopu jako tabulku, jeden řádek na iteraci s jejím relativním reziduem, takže konvergence
se čte jako čísla, nikdy jen jako křivka. `phi` ve výsledku je mřížka obyčejných čísel, řádek po
řádku, a `iterations`, `residual` a `converged` jsou jednotlivé hodnoty, které čtečka obrazovky
oznámí. Posuvník Step prochází iteracemi pomocí šipek.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"i1":6,"j0":2,"j1":6,"v":0.25}],"max_iterations":500,"tol":1e-10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.poisson-grid) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/poisson-grid) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/poisson-grid?file=algorithms%2Fpoisson-grid%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cells":8,"charges":[{"i":3,"j":4,"q":1.5}],"electrodes":[{"i0":6,"i1":6,"j0":2,"j1":6,"v":0.25}],"max_iterations":500,"tol":1e-10}' \| just capabilities invoke algoglyph.poisson-grid -` |
| HTTP | `POST /capabilities/algoglyph.poisson-grid/invoke` (`just capabilities http`) |
| MCP | `algoglyph_poisson-grid` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:9e3cb05cac5812d07b0d0053256e9f7f3c9e4ce634b3f861dff5b2d411e9864c` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/poisson-grid/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:fa4dd8751f42b9c95521ef39f258461462aa10254fdc187311f4fbad04e1fb5b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
