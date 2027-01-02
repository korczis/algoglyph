---
schema: algoglyph.i18n/v1
id: kepler-orbits
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:12eb3480fd904c2d"
  summary: "sha256:5a3d62ea7141d4c6"
  explanation: "sha256:281c282022dccb74"
  complexity: "sha256:368655a258787eb3"
  exercise.fixed-point: "sha256:f74d3e1db56886f5"
  exercise.check-lies: "sha256:7fab90610079854d"
  precondition.orbit-in-range: "sha256:4f00a49a5922fbe8"
  property.kepler-equation-holds: "sha256:9a8946bc73cc53b6"
  property.matches-bisection: "sha256:1efe75017e04746c"
  property.true-anomaly-matches: "sha256:7771e56f48562307"
  property.radius-is-one-minus-e-cos-e: "sha256:b30bf62335b8644f"
  property.steps-are-newton: "sha256:dfaba15a83976c9f"
  formal.scope: "sha256:eb3430aa9da9b779"
  param.eccentricity: "sha256:5a6a90f15e8678b1"
  param.mean_anomaly: "sha256:239ce86ce5ba998a"
  param.tol: "sha256:a8b07de5cf1de007"
  motivation: "sha256:b3c6ba6aa9c1535f"
  steps: "sha256:69a96ee538aba7b6"
  complexity-interpretation: "sha256:2bbc9604e9267908"
  experiment: "sha256:c5415e8bde6d7ff4"
  teaching: "sha256:881d73d26b3faf49"
  accessibility: "sha256:002fcdff10bafc00"
  objective.kepler-third-law: "sha256:27c24f5a3cd58dbe"
  objective.equal-areas: "sha256:d20747846c2e31ab"
  objective.bertrand: "sha256:621d38e706c86774"
  objective.real-or-numerical-advance: "sha256:b9dbc0464f44c92e"
  objective.rutherford: "sha256:562b1c2e6b995682"
  misconception.period-and-eccentricity: "sha256:38356c50448cfd62"
  misconception.symplectic-conserves: "sha256:f885be52219a02c6"
  misconception.turning-means-third-body: "sha256:ba6818f5201133d3"
  misconception.backscatter-head-on: "sha256:1382e699bf58c11d"
---

## title

Keplerova rovnice Newtonovou metodou

## summary

Kde je těleso na elipse v daném čase: vyřeš Keplerovu rovnici M = E − e·sin E pro excentrickou anomálii E Newtonovou metodou, pak přečti pravou anomálii ν (úhel od perihelu viděný z ohniska) a vzdálenost r = 1 − e·cos E v jednotkách velké poloosy.

## explanation

Newton začíná v E₀ = M, když e < 0.8, jinak v E₀ = π, krokuje E ← E − f(E)/f′(E) s f(E) = E − e·sin E − M a f′(E) = 1 − e·cos E a zastaví se, jakmile |f(E)| ≤ `tol` (nejvýše 50 kroků). `steps` drží každou iteraci s jejím f; `iterations` počítá provedené Newtonovy kroky. ν = 2·atan2(√(1 + e)·sin(E/2), √(1 − e)·cos(E/2)), bráno v [0, 2π). Sinus, kosinus a arkus tangens se zde počítají z jejich řad po přesné redukci argumentu, jen čtyřmi aritmetickými operacemi a druhou odmocninou, takže každý stroj dostane tytéž bity.

## complexity

O(kroků) na oběžnou dráhu, deset perihelů při 2000 krocích na čas 2π; rozptyl O(částic × ~850 kroků RK4)

## exercise.fixed-point

Odstraň z aktualizace derivaci, takže každý krok je iterace pevného bodu E = M + e·sin E, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Odpověď stále splňuje Keplerovu rovnici.

## exercise.check-lies

Stejná aktualizace pevného bodu, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.orbit-in-range

eccentricity je číslo od 0 do 0.99, mean_anomaly od 0 do 2π a tol od 1e-12 do 0.001, deklarované meze balíčku.

## property.kepler-equation-holds

|E − e·sin E − M| je v mezích tol, se sinem hostitele

## property.matches-bisection

E je od kořene nalezeného bisekcí nejvýše (tol + rezerva) / (1 − e), což je mez, kterou dává f′ ≥ 1 − e

## property.true-anomaly-matches

ν leží v [0, 2π) a tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2), ověřeno bez dělení

## property.radius-is-one-minus-e-cos-e

poloměr je 1 − e·cos E, v jednotkách velké poloosy

## property.steps-are-newton

iterace začínají v M (e < 0.8) nebo v π, každá je Newtonovým krokem E − f/f′ z předchozí, každé f se přepočte a poslední je odpovědí

## formal.scope

Lean dokazuje v přesných zlomcích a pro každou funkci, která se nezmění o víc než její argument, což je o sinu známo, že Keplerova rovnice má pod výstředností 1 nejvýš jeden kořen, že odpověď leží od kořene nejvýš o své reziduum dělené 1 − e a že každá referenční anomálie je od kořene v uvedené toleranci. Nic nedokazuje, že sinus takovou funkcí je, že Newtonova metoda konverguje, ani že algorithm.rhai počítá reziduum správně; Rhai je ověřováno shodou s bisekcí se sinem hostitele a každá odpověď MCP je certifikována podmínkou |E − e·sin E − M| ≤ tol.

## param.eccentricity

výstřednost dráhy e, od 0 (kružnice) do 0.99

## param.mean_anomaly

střední anomálie M v radiánech, 2π·(čas od průchodu perihelem)/perioda

## param.tol

největší přijatelné |E − e·sin E − M|

## motivation

Plocha integruje dráhy krok za krokem; Keplerova rovnice říká, kde je těleso na elipse v daném čase,
úplně bez integrace. Takto se počítají efemeridy, přelety družic a načasování návratu komety a je to
uzavřený tvar, proti kterému se dráhy integrátoru ověřují. Rovnice nemá řešení v elementárních
funkcích, proto se řeší numericky, a Newtonova metoda to z dobrého startu zvládne za několik kroků.

## steps

1. Začni v `E = M`, když `e < 0.8`, jinak v `E = π`.
2. Spočti `f(E)`, tedy jak daleko je `E` od řešení rovnice, a zastav se, když je velikost nejvýše `tol`.
3. Jinak udělej Newtonův krok a vrať se k bodu 2.
4. Z výsledného `E` přečti pravou anomálii `ν`.
5. Přečti vzdálenost `r` v jednotkách velké poloosy.

```math
f(E) = E - e \sin E - M, \qquad E \leftarrow E - \frac{f(E)}{1 - e \cos E}
```

Funkce f je nulová tam, kde E řeší rovnici pro výstřednost e a střední anomálii M. Newtonův krok odečte
od E podíl f a jejího sklonu.

```math
x = \sqrt{1 - e}\,\cos \frac{E}{2}, \qquad y = \sqrt{1 + e}\,\sin \frac{E}{2}, \qquad \nu = 2 \operatorname{atan2}(y, x), \qquad r = 1 - e \cos E
```

Pravá anomálie ν je dvojnásobek úhlu bodu x, y a r je vzdálenost od ohniska.

## complexity-interpretation

Newtonova metoda konverguje blízko kořene kvadraticky: každý krok zhruba zdvojnásobí počet správných
cifer, takže pro většinu drah dosáhnou 1e-12 tři až pět kroků. Blízko e = 1 a M = 0 je derivace
1 − e·cos E na začátku malá a první kroky jsou pomalé, proto se pro výstředné dráhy start posouvá do
π; `iterations` počítá kroky a `steps` ukazuje každou iteraci.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/kepler-orbits) a spusť referenční
požadavek níže. Přečti, jak |f| klesá krok za krokem: exponent se zhruba zdvojnásobuje. Pak nastav
výstřednost na 0.967, Halleyovu kometu, se střední anomálií 0.1 a spočítej kroky navíc; nakonec ji
nastav na 0 a uvidíš, že odpověď přijde před jakýmkoli krokem, protože na kružnici je E = M.

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":0.000000000001}
```

## teaching

Nech žáky načrtnout f(E) pro e = 0.5, než výpočet spustí: je rostoucí, takže má právě jeden kořen.
Pokažené cvičení odstraní z aktualizace derivaci a promění Newtonovu metodu v iteraci pevného bodu
E = M + e·sin E: odpověď stále splňuje Keplerovu rovnici, takže ji odhalí až přehrání každého kroku
jako Newtonova kroku. Řekni nahlas, že soubor v Leanu dokazuje jednoznačnost kořene a
to, že malé reziduum leží blízko něj, ne že k němu Newtonova metoda dojde; sinus a kosinus se počítají z řad, aby
každý stroj dostal tytéž bity.

## accessibility

IDE ukazuje stopu jako tabulku, jeden řádek na iteraci s excentrickou anomálií a f(E), takže
konvergence se čte jako čísla, nikdy jen jako obrázek. `eccentric_anomaly`, `true_anomaly`, `radius`
a `iterations` ve výsledku jsou jednotlivé hodnoty, které čtečka obrazovky oznámí. Posuvník Krok
prochází iteracemi pomocí šipek.

## objective.kepler-third-law

Změř periodu a velkou poloosu z integrované dráhy a ověř, že T² roste jako a³.

## objective.equal-areas

Uvidíš stejné plochy opsané za stejné časy a spojíš je s momentem hybnosti, který centrální síla zachovává.

## objective.bertrand

Zjisti pokusem, že uzavřené dráhy pro každé vypuštění dávají jen převrácený čtverec a lineární pružina.

## objective.real-or-numerical-advance

Odliš skutečné stáčení perihelu od toho, které si vymyslí integrátor, spuštěním obou.

## objective.rutherford

Přečti Rutherfordův zákon sin⁻⁴(θ/2) z počtů simulovaného svazku.

## misconception.period-and-eccentricity

Perioda nezávisí na výstřednosti; dvě dráhy se stejnou velkou poloosou trvají stejně dlouho, ať je jedna jakkoli protáhlá.

## misconception.symplectic-conserves

Symplektický integrátor nezachovává energii přesně; jeho chyba zůstává omezená, místo aby rostla, zatímco chyba běžné metody se krok za krokem hromadí.

## misconception.turning-means-third-body

Pomalu se stáčející elipsa není známkou třetího tělesa; způsobí ji jakákoli malá odchylka od převráceného čtverce.

## misconception.backscatter-head-on

Zpětný rozptyl není jen čelní srážka; podíl (κ/v₀² b_max)² rovnoměrného svazku se otočí o víc než 90°.
