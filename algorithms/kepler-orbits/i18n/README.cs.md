---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kepler-orbits (i18n/*.md, algorithm.rhai, contract.json), algorithms/kepler-orbits/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kepler-orbits
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Keplerova rovnice Newtonovou metodou

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/kepler-orbits?file=algorithms%2Fkepler-orbits%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Kde je těleso na elipse v daném čase: vyřeš Keplerovu rovnici M = E − e·sin E pro excentrickou anomálii E Newtonovou metodou, pak přečti pravou anomálii ν (úhel od perihelu viděný z ohniska) a vzdálenost r = 1 − e·cos E v jednotkách velké poloosy.

## Proč na tom záleží

Plocha integruje dráhy krok za krokem; Keplerova rovnice říká, kde je těleso na elipse v daném čase,
úplně bez integrace. Takto se počítají efemeridy, přelety družic a načasování návratu komety a je to
uzavřený tvar, proti kterému se dráhy integrátoru ověřují. Rovnice nemá řešení v elementárních
funkcích, proto se řeší numericky, a Newtonova metoda to z dobrého startu zvládne za několik kroků.

## Jak to funguje

Newton začíná v E₀ = M, když e < 0.8, jinak v E₀ = π, krokuje E ← E − f(E)/f′(E) s f(E) = E − e·sin E − M a f′(E) = 1 − e·cos E a zastaví se, jakmile |f(E)| ≤ `tol` (nejvýše 50 kroků). `steps` drží každou iteraci s jejím f; `iterations` počítá provedené Newtonovy kroky. ν = 2·atan2(√(1 + e)·sin(E/2), √(1 − e)·cos(E/2)), bráno v [0, 2π). Sinus, kosinus a arkus tangens se zde počítají z jejich řad po přesné redukci argumentu, jen čtyřmi aritmetickými operacemi a druhou odmocninou, takže každý stroj dostane tytéž bity.

### Krok za krokem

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

## Předpoklady

- eccentricity je číslo od 0 do 0.99, mean_anomaly od 0 do 2π a tol od 1e-12 do 0.001, deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `eccentricity` | číslo | `0.5` | od 0, do 0.99 | výstřednost dráhy e, od 0 (kružnice) do 0.99 |
| `mean_anomaly` | číslo | `1.25` | od 0, do 6.283185307179586 | střední anomálie M v radiánech, 2π·(čas od průchodu perihelem)/perioda |
| `tol` | číslo | `1e-12` | od 1e-12, do 0.001 | největší přijatelné \|E − e·sin E − M\| |

## Výstup

| Pole | Typ |
|---|---|
| `eccentric_anomaly` | číslo |
| `iterations` | celé číslo |
| `radius` | číslo |
| `residual` | číslo |
| `steps` | seznam záznamů (e_anomaly, f, k) |
| `true_anomaly` | číslo |

## Složitost

**O(kroků) na oběžnou dráhu, deset perihelů při 2000 krocích na čas 2π; rozptyl O(částic × ~850 kroků RK4)**

Newtonova metoda konverguje blízko kořene kvadraticky: každý krok zhruba zdvojnásobí počet správných
cifer, takže pro většinu drah dosáhnou 1e-12 tři až pět kroků. Blízko e = 1 a M = 0 je derivace
1 − e·cos E na začátku malá a první kroky jsou pomalé, proto se pro výstředné dráhy start posouvá do
π; `iterations` počítá kroky a `steps` ukazuje každou iteraci.

## Cíle učení

- Změř periodu a velkou poloosu z integrované dráhy a ověř, že T² roste jako a³.
- Uvidíš stejné plochy opsané za stejné časy a spojíš je s momentem hybnosti, který centrální síla zachovává.
- Zjisti pokusem, že uzavřené dráhy pro každé vypuštění dávají jen převrácený čtverec a lineární pružina.
- Odliš skutečné stáčení perihelu od toho, které si vymyslí integrátor, spuštěním obou.
- Přečti Rutherfordův zákon sin⁻⁴(θ/2) z počtů simulovaného svazku.

## Časté omyly

- Perioda nezávisí na výstřednosti; dvě dráhy se stejnou velkou poloosou trvají stejně dlouho, ať je jedna jakkoli protáhlá.
- Symplektický integrátor nezachovává energii přesně; jeho chyba zůstává omezená, místo aby rostla, zatímco chyba běžné metody se krok za krokem hromadí.
- Pomalu se stáčející elipsa není známkou třetího tělesa; způsobí ji jakákoli malá odchylka od převráceného čtverce.
- Zpětný rozptyl není jen čelní srážka; podíl (κ/v₀² b_max)² rovnoměrného svazku se otočí o víc než 90°.

## Cvičení

- **fixed-point** · Odstraň z aktualizace derivaci, takže každý krok je iterace pevného bodu E = M + e·sin E, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Odpověď stále splňuje Keplerovu rovnici.
- **check-lies** · Stejná aktualizace pevného bodu, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/kepler-orbits) a spusť referenční
požadavek níže. Přečti, jak |f| klesá krok za krokem: exponent se zhruba zdvojnásobuje. Pak nastav
výstřednost na 0.967, Halleyovu kometu, se střední anomálií 0.1 a spočítej kroky navíc; nakonec ji
nastav na 0 a uvidíš, že odpověď přijde před jakýmkoli krokem, protože na kružnici je E = M.

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":0.000000000001}
```

## Co kontroluje nezávislé orákulum

- `kepler-equation-holds`: |E − e·sin E − M| je v mezích tol, se sinem hostitele
- `matches-bisection`: E je od kořene nalezeného bisekcí nejvýše (tol + rezerva) / (1 − e), což je mez, kterou dává f′ ≥ 1 − e
- `true-anomaly-matches`: ν leží v [0, 2π) a tan(ν/2) = √((1 + e)/(1 − e))·tan(E/2), ověřeno bez dělení
- `radius-is-one-minus-e-cos-e`: poloměr je 1 − e·cos E, v jednotkách velké poloosy
- `steps-are-newton`: iterace začínají v M (e < 0.8) nebo v π, každá je Newtonovým krokem E − f/f′ z předchozí, každé f se přepočte a poslední je odpovědí

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje v přesných zlomcích a pro každou funkci, která se nezmění o víc než její argument, což je o sinu známo, že Keplerova rovnice má pod výstředností 1 nejvýš jeden kořen, že odpověď leží od kořene nejvýš o své reziduum dělené 1 − e a že každá referenční anomálie je od kořene v uvedené toleranci. Nic nedokazuje, že sinus takovou funkcí je, že Newtonova metoda konverguje, ani že algorithm.rhai počítá reziduum správně; Rhai je ověřováno shodou s bisekcí se sinem hostitele a každá odpověď MCP je certifikována podmínkou |E − e·sin E − M| ≤ tol.

## Poznámky pro výuku

Nech žáky načrtnout f(E) pro e = 0.5, než výpočet spustí: je rostoucí, takže má právě jeden kořen.
Pokažené cvičení odstraní z aktualizace derivaci a promění Newtonovu metodu v iteraci pevného bodu
E = M + e·sin E: odpověď stále splňuje Keplerovu rovnici, takže ji odhalí až přehrání každého kroku
jako Newtonova kroku. Řekni nahlas, že soubor v Leanu dokazuje jednoznačnost kořene a
to, že malé reziduum leží blízko něj, ne že k němu Newtonova metoda dojde; sinus a kosinus se počítají z řad, aby
každý stroj dostal tytéž bity.

## Přístupnost

IDE ukazuje stopu jako tabulku, jeden řádek na iteraci s excentrickou anomálií a f(E), takže
konvergence se čte jako čísla, nikdy jen jako obrázek. `eccentric_anomaly`, `true_anomaly`, `radius`
a `iterations` ve výsledku jsou jednotlivé hodnoty, které čtečka obrazovky oznámí. Posuvník Krok
prochází iteracemi pomocí šipek.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"eccentricity":0.5,"mean_anomaly":1.25,"tol":1e-12}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kepler-orbits) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/kepler-orbits) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/kepler-orbits?file=algorithms%2Fkepler-orbits%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"eccentricity":0.5,"mean_anomaly":1.25,"tol":1e-12}' \| just capabilities invoke algoglyph.kepler-orbits -` |
| HTTP | `POST /capabilities/algoglyph.kepler-orbits/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kepler-orbits` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:7b6182b17f38e8c5b25b4fe316075329fc0e6eca8a10fe9575dc0cc445c4c267` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/kepler-orbits/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a03bb23f734a0e5e26999e9d9520314b47a12b6de8a2cae4a7623b47686e5a1c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
