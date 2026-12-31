---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bayes-update (i18n/*.md, algorithm.rhai, contract.json), algorithms/bayes-update/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bayes-update
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Bayesovská aktualizace na mřížce

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bayes-update?file=algorithms%2Fbayes-update%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Míra výskytu události, odvozená z toho, co bylo vidět: začni apriorním rozdělením Beta(a, b) na mřížce měr, každou buňku vynásob věrohodností každého pozorování (míra pro 1, jedna minus míra pro 0) a znovu normalizuj.

## Proč na tom záleží

Rozhodnutí za nejistoty se přehodnocují, jak přicházejí důkazy: míra poruch, míra prokliků, šance, že
je mince spravedlivá. Bayesovo pravidlo říká jak: vynásob, čemu jsi věřil, tím, jak pravděpodobné bylo
nové pozorování při každém přesvědčení, a znovu normalizuj. Na mřížce možných měr to nepotřebuje žádnou
analýzu a uzavřený tvar sdruženého rozdělení dává nezávislou odpověď, proti které lze výsledek ověřit.

## Jak to funguje

Střední hodnota aposteriorního rozdělení na mřížce se porovnává s uzavřeným tvarem sdruženého apriorního rozdělení, (a + events) / (a + b + observations). Používají se jen čtyři aritmetické operace a IEEE 754 každou z nich zaokrouhluje správně, takže čísla jsou na každém stroji stejná; nevolá se žádná transcendentní funkce. Váha příliš malá pro číslo s plovoucí čárkou si svou velikost drží ve vlastním počítadle, takže míra, kterou dlouhá řada stejných výsledků téměř vyloučila, může později přesto zvítězit. `mean_by_step` je střední hodnota aposteriorního rozdělení po každém pozorování.

### Krok za krokem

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

## Předpoklady

- a a b jsou celá čísla 1..50 a cells celé číslo 3..1001, tedy deklarované meze balíčku.
- observations je seznam nejvýše 2000 nul a jedniček.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | celé číslo | `2` | od 1, do 50 |  |
| `b` | celé číslo | `2` | od 1, do 50 |  |
| `cells` | celé číslo | `101` | od 3, do 1001 |  |
| `observations` | seznam celých čísel | `[1, 0, 0, 1, … 20 položek]` | nejvýše 2000 položek |  |

## Výstup

| Pole | Typ |
|---|---|
| `closed_form_mean` | číslo |
| `events` | celé číslo |
| `mean` | číslo |
| `mean_by_step` | seznam čísel |
| `posterior` | seznam čísel |
| `seen` | celé číslo |

## Složitost

**jeden průchod mřížkou na pozorování**

Cena je jeden průchod mřížkou na pozorování, takže n pozorování na m buňkách stojí n·m násobení.
Přesnost mřížky není zadarmo: střední hodnota souhlasí s uzavřeným tvarem na šířku dvou buněk, 2/cells,
proto kontrakt deklaruje tuto toleranci místo žádosti o rovnost.

## Cíle učení

- Použij Bayesovo pravidlo na mřížce: vynásob každou buňku věrohodností pozorování a znovu normalizuj.
- Ověř aposteriorní rozdělení na mřížce uzavřeným tvarem Beta(a + events, b + non-events).
- Sleduj, jak apriorní vliv slábne s přibývajícími důkazy: každé apriorní končí poblíž téže křivky a její šířka klesá jako 1/√n.

## Časté omyly

- Apriorní rozdělení je fakt o datech; je to přesvědčení, které pozorování s přibývajícími daty převáží.
- Minutí přesvědčení nemění; násobí každou míru jedna minus ona sama, takže nízké míry získávají váhu.
- Posterior na mřížce je přesný; rovná se uzavřenému tvaru jen s přesností rozlišení mřížky.

## Cvičení

- **wrong-likelihood** · Pokaz věrohodnost minutí tak, aby upřednostňovala vysoké míry, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Aposteriorní rozdělení je stále rozdělením.
- **check-lies** · Stejná pokažená věrohodnost, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/bayes-update), zvol **Krok** a spusť
referenční požadavek níže, pak sleduj, jak se střední hodnota s každým pozorováním posouvá. Potom
nastav apriorní a=20, b=5 a dodej tři minutí: silné apriorní se hýbe pomalu. Nakonec pozorování
prodluž a uvidíš, že každé apriorní skončí poblíž téže křivky.

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

## Co kontroluje nezávislé orákulum

- `counts-match-observations`: events je počet jedniček a seen počet pozorování
- `posterior-is-a-distribution`: aposteriorní rozdělení má jednu váhu na buňku, žádná není záporná a součet je jedna
- `mean-is-the-grid-mean`: mean je vážený průměr měr mřížky i/(cells-1) s vahami aposteriorního rozdělení
- `mean-matches-closed-form`: střední hodnota se rovná uzavřenému tvaru sdruženého rozdělení (a + events)/(a + b + seen) s přesností dvou buněk
- `mean-by-step-matches-closed-form`: střední hodnota po každém pozorování se rovná uzavřenému tvaru daného prefixu s přesností dvou buněk

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro svůj vlastní model v přesných zlomcích, že aktualizace po jednom pozorování se rovná zvážení všemi najednou, že pořadí pozorování nemění aposteriorní průměr, že váhy dávají v součtu 1 a že průměr na mřížce je v každém referenčním případu v uvedené toleranci. Nic nedokazuje, že algorithm.rhai počítá tento model, ani neomezuje jeho zaokrouhlení, ani že se mřížka blíží uzavřenému tvaru pro každý vstup; Rhai je ověřováno shodou s uzavřeným tvarem s tolerancí dvou buněk mřížky.

## Poznámky pro výuku

Nech žáky odhadnout, zda střední hodnota s každým pozorováním stoupne, nebo klesne, než krokují.
První pokažené cvičení dává minutí věrohodnost zásahu: aposteriorní rozdělení je stále řádné
rozdělení, takže ho odhalí až nezávislé porovnání s uzavřeným tvarem. Řekni nahlas, že soubor
v Leanu dokazuje pro svůj vlastní přesný model, že na pořadí pozorování nezáleží, kdežto skript je
ověřen jen shodou s uzavřeným tvarem s deklarovanou tolerancí, a to je slabší tvrzení než důkaz.

## Přístupnost

Obrázek je jedna lomená čára střední hodnoty po každém pozorování ve škále od 0 do 1 a popisek pod ní
uvádí číslo pozorování a střední hodnotu jako číslo na čtyři desetinná místa. Nic není řečeno jen
barvou. `mean_by_step` ve výsledku drží tytéž hodnoty jako data, takže čtečka obrazovky může
přesvědčení sledovat pozorování po pozorování. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bayes-update) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bayes-update) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bayes-update?file=algorithms%2Fbayes-update%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":2,"b":2,"cells":101,"observations":[1,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1,0]}' \| just capabilities invoke algoglyph.bayes-update -` |
| HTTP | `POST /capabilities/algoglyph.bayes-update/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bayes-update` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:7ca6d8601ed1a9544bc7489754c2a954ac3e9f747e7d0d6a10a75c5d3f618702` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bayes-update/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:fd0380019f2689c4468891bb2893c10bcce967c8cb3a43912f5ee5cab2a30e41` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
