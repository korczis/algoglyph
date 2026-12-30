---
schema: algoglyph.i18n/v1
id: bayes-update
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:85546f6ccfa4d8df"
  summary: "sha256:15a6fd6f1d1f9004"
  explanation: "sha256:64241339cdb023d6"
  complexity: "sha256:ba4fc650a070ffb4"
  exercise.wrong-likelihood: "sha256:4bdbf341c801e49e"
  exercise.check-lies: "sha256:942f84e8e10bd17a"
  precondition.beta-prior-and-grid: "sha256:137e8e0d0cc69558"
  precondition.observations-are-bits: "sha256:c647f2a9beae629d"
  property.counts-match-observations: "sha256:078a642b87bfcec0"
  property.posterior-is-a-distribution: "sha256:3609a70fa3f151ba"
  property.mean-is-the-grid-mean: "sha256:7bef36197a141f9a"
  property.mean-matches-closed-form: "sha256:fad1bbd3b4097309"
  property.mean-by-step-matches-closed-form: "sha256:d832960354b8d6a5"
  formal.scope: "sha256:10383ce40f2d48aa"
  motivation: "sha256:449af3f1c241901d"
  steps: "sha256:4104ff5c9bf8f712"
  complexity-interpretation: "sha256:43c4a835cc1b4d11"
  experiment: "sha256:9b18dae7aaf4e21d"
  teaching: "sha256:e9a77bfca734061c"
  accessibility: "sha256:90763cf7f5a41516"
  objective.bayes-rule: "sha256:c9796921d63acb1e"
  objective.closed-form: "sha256:737b152ee677279d"
  objective.prior-fades: "sha256:14ca9770855db145"
  misconception.prior-is-fact: "sha256:852d9f90ea774788"
  misconception.miss-changes-nothing: "sha256:071b2eb469ae17fe"
  misconception.grid-is-exact: "sha256:77d32ad0e5771bdc"
---

## title

Bayesovská aktualizace na mřížce

## summary

Míra výskytu události, odvozená z toho, co bylo vidět: začni apriorním rozdělením Beta(a, b) na mřížce měr, každou buňku vynásob věrohodností každého pozorování (míra pro 1, jedna minus míra pro 0) a znovu normalizuj.

## explanation

Střední hodnota aposteriorního rozdělení na mřížce se porovnává s uzavřeným tvarem sdruženého apriorního rozdělení, (a + events) / (a + b + observations). Používají se jen čtyři aritmetické operace a IEEE 754 každou z nich zaokrouhluje správně, takže čísla jsou na každém stroji stejná; nevolá se žádná transcendentní funkce. Váha příliš malá pro číslo s plovoucí čárkou si svou velikost drží ve vlastním počítadle, takže míra, kterou dlouhá řada stejných výsledků téměř vyloučila, může později přesto zvítězit. `mean_by_step` je střední hodnota aposteriorního rozdělení po každém pozorování.

## complexity

jeden průchod mřížkou na pozorování

## exercise.wrong-likelihood

Pokaz věrohodnost minutí tak, aby upřednostňovala vysoké míry, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Aposteriorní rozdělení je stále rozdělením.

## exercise.check-lies

Stejná pokažená věrohodnost, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.beta-prior-and-grid

a a b jsou celá čísla 1..50 a cells celé číslo 3..1001, tedy deklarované meze balíčku.

## precondition.observations-are-bits

observations je seznam nejvýše 2000 nul a jedniček.

## property.counts-match-observations

events je počet jedniček a seen počet pozorování

## property.posterior-is-a-distribution

aposteriorní rozdělení má jednu váhu na buňku, žádná není záporná a součet je jedna

## property.mean-is-the-grid-mean

mean je vážený průměr měr mřížky i/(cells-1) s vahami aposteriorního rozdělení

## property.mean-matches-closed-form

střední hodnota se rovná uzavřenému tvaru sdruženého rozdělení (a + events)/(a + b + seen) s přesností dvou buněk

## property.mean-by-step-matches-closed-form

střední hodnota po každém pozorování se rovná uzavřenému tvaru daného prefixu s přesností dvou buněk

## formal.scope

Lean dokazuje pro svůj vlastní model v přesných zlomcích, že aktualizace po jednom pozorování se rovná zvážení všemi najednou, že pořadí pozorování nemění aposteriorní průměr, že váhy dávají v součtu 1 a že průměr na mřížce je v každém referenčním případu v uvedené toleranci. Nic nedokazuje, že algorithm.rhai počítá tento model, ani neomezuje jeho zaokrouhlení, ani že se mřížka blíží uzavřenému tvaru pro každý vstup; Rhai je ověřováno shodou s uzavřeným tvarem s tolerancí dvou buněk mřížky.

## motivation

Rozhodnutí za nejistoty se přehodnocují, jak přicházejí důkazy: míra poruch, míra prokliků, šance, že
je mince spravedlivá. Bayesovo pravidlo říká jak: vynásob, čemu jsi věřil, tím, jak pravděpodobné bylo
nové pozorování při každém přesvědčení, a znovu normalizuj. Na mřížce možných měr to nepotřebuje žádnou
analýzu a uzavřený tvar sdruženého rozdělení dává nezávislou odpověď, proti které lze výsledek ověřit.

## steps

1. Zvol apriorní `Beta(a, b)` a rozlož mřížku `cells` měr od 0 do 1.
2. Každé buňce dej apriorní váhu a znovu normalizuj, aby součet vah byl jedna.
3. Pro každé pozorování vynásob každou buňku její věrohodností: mírou pro 1, jedna minus míra pro 0.
4. Znovu normalizuj a zapiš střední hodnotu, vážený průměr měr.
5. Po posledním pozorování se střední hodnota má rovnat uzavřenému tvaru s přesností mřížky.

```math
w_i \leftarrow \frac{w_i L_i}{\sum_j w_j L_j}, \qquad L_i = x_i \text{ or } 1 - x_i
```

Váha w míry x se vynásobí věrohodností L pozorování, mírou pro 1 a jednou minus mírou pro 0, a vydělí se
novým součtem.

```math
\operatorname{E}[x] = \frac{a + s}{a + b + n}
```

Po n pozorováních s počtem událostí s dává uzavřený tvar pro apriorní rozdělení s parametry a a b tuto
střední hodnotu.

## complexity-interpretation

Cena je jeden průchod mřížkou na pozorování, takže n pozorování na m buňkách stojí n·m násobení.
Přesnost mřížky není zadarmo: střední hodnota souhlasí s uzavřeným tvarem na šířku dvou buněk, 2/cells,
proto kontrakt deklaruje tuto toleranci místo žádosti o rovnost.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bayes-update), zvol **Step** a spusť
referenční požadavek níže, pak sleduj, jak se střední hodnota s každým pozorováním posouvá. Potom
nastav apriorní a=20, b=5 a dodej tři minutí: silné apriorní se hýbe pomalu. Nakonec pozorování
prodluž a uvidíš, že každé apriorní skončí poblíž téže křivky.

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

## teaching

Nech žáky odhadnout, zda střední hodnota s každým pozorováním stoupne, nebo klesne, než krokují.
První pokažené cvičení dává minutí věrohodnost zásahu: aposteriorní rozdělení je stále řádné
rozdělení, takže ho odhalí až nezávislé porovnání s uzavřeným tvarem. Řekni nahlas, že soubor
v Leanu dokazuje pro svůj vlastní přesný model, že na pořadí pozorování nezáleží, kdežto skript je
ověřen jen shodou s uzavřeným tvarem s deklarovanou tolerancí, a to je slabší tvrzení než důkaz.

## accessibility

Obrázek je jedna lomená čára střední hodnoty po každém pozorování ve škále od 0 do 1 a popisek pod ní
uvádí číslo pozorování a střední hodnotu jako číslo na čtyři desetinná místa. Nic není řečeno jen
barvou. `mean_by_step` ve výsledku drží tytéž hodnoty jako data, takže čtečka obrazovky může
přesvědčení sledovat pozorování po pozorování. Posuvník Step se ovládá šipkami.

## objective.bayes-rule

Použij Bayesovo pravidlo na mřížce: vynásob každou buňku věrohodností pozorování a znovu normalizuj.

## objective.closed-form

Ověř aposteriorní rozdělení na mřížce uzavřeným tvarem Beta(a + events, b + non-events).

## objective.prior-fades

Sleduj, jak apriorní vliv slábne s přibývajícími důkazy: každé apriorní končí poblíž téže křivky a její šířka klesá jako 1/√n.

## misconception.prior-is-fact

Apriorní rozdělení je fakt o datech; je to přesvědčení, které pozorování s přibývajícími daty převáží.

## misconception.miss-changes-nothing

Minutí přesvědčení nemění; násobí každou míru jedna minus ona sama, takže nízké míry získávají váhu.

## misconception.grid-is-exact

Posterior na mřížce je přesný; rovná se uzavřenému tvaru jen s přesností rozlišení mřížky.
