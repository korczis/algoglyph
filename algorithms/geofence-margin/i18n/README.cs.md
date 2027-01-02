---
# Derived by `node scripts/i18n.mjs --write` from algorithms/geofence-margin (i18n/*.md, algorithm.rhai, contract.json), algorithms/geofence-margin/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: geofence-margin
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Okraj se znaménkem vůči geofence

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/geofence-margin?file=algorithms%2Fgeofence-margin%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Jak hluboko uvnitř geofence poloha leží, v metrech, nebo jak daleko je venku (záporně), a co to po započtení přesnosti polohy říká o straně: uvnitř, venku, nebo neznámo.

## Proč na tom záleží

Telefon hlásí polohu a přesnost a program má říct, zda jeho majitel opustil oblast. Dvě chyby jsou
snadné: označit polohu 5 m za hranicí za odchod, když je přesná jen na 30 m, a měřit k nesprávné části
hranice. Na obojí odpoví jedno číslo se znaménkem, okraj v metrech: jeho znaménko je strana, jeho
velikost je vzdálenost nejbližší hranice a porovnání s přesností řekne, zda je strana vůbec známa.

## Jak to funguje

Polohy jsou `[zeměpisná šířka, zeměpisná délka]` ve stupních krát 10^7, celá čísla. `geometry` je seznam jejich seznamů: kruh má jeden seznam se svým středem, koridor jeden seznam se svou trasou, mnohoúhelník svůj obrys a pak své díry. `size_m` je poloměr kruhu nebo poloviční šířka koridoru, u mnohoúhelníku 0.

Kruh používá vzdálenost po hlavní kružnici ke středu podle vzorce haversine. Mnohoúhelník zjišťuje náležení podle parity přes všechny své prstence, takže díra je venku, a bere vzdálenost k nejbližší hraně v rovinné soustavě se středem v ohraničujícím obdélníku obrysu. Koridor bere vzdálenost ke každé úsečce v soustavě se středem v této úsečce a nejmenší z nich odečte od poloviční šířky. `steps` má jeden řádek na hranu v pořadí, v jakém se zkoušejí.

Strana je rozhodnuta až za pásmem `hysteresis_m + accuracy_m` kolem hranice. Uvnitř pásma, včetně jeho krajů, je odpověď neznámo, nikdy odhad.

Rovinné soustavy neplatí přes antimeridián ani na pólu, takže tvar, který antimeridián překračuje nebo se pólu dotýká, je odmítnut. Sinus, kosinus a arkus tangens se tu počítají čtyřmi operacemi, funkcí `floor` a odmocninou ve stejném pořadí jako v jádře v Rustu (`algoglyph_kernels::geo`), takže obě dávají stejné bity.

### Krok za krokem

1. Kruh: okraj je poloměr minus vzdálenost polohy od středu po hlavní kružnici.
2. Mnohoúhelník a koridor: promítni polohy do místní roviny v metrech, se středem v ohraničujícím obdélníku obrysu nebo v každé úsečce koridoru.
3. U každé hrany promítni polohu na přímku hrany, omez průmět na oba konce a změř vzdálenost k tomuto bodu. Nech si nejmenší.
4. Mnohoúhelník: spočítej hrany, které protne paprsek na východ, přes všechny prstence dohromady. Lichý počet je uvnitř a okraj je nejmenší vzdálenost; sudý je venku a okraj je její záporná hodnota.
5. Koridor: okraj je poloviční šířka minus nejmenší vzdálenost.
6. Strana: uvnitř nad součtem hystereze a přesnosti, venku pod jeho zápornou hodnotou, mezi nimi neznámo, včetně krajů.

```math
s = \frac{(p - a) \cdot (b - a)}{\lvert b - a \rvert^2}, \qquad t = \min(1, \max(0, s)), \qquad d = \lvert a + t\,(b - a) - p \rvert
```

Poloha p se promítne na přímku hrany z a do b. Podíl cesty s, omezený na oba konce, je t a d je
vzdálenost k tomuto bodu.

## Předpoklady

- Poloha je [zeměpisná šířka, zeměpisná délka] v mezích ±90° a ±180° ve stupních krát 10^7 a tři velikosti jsou celé metry od 0 do 4294967295; size_m je u mnohoúhelníku 0.
- Kruh má jeden střed, koridor jednu trasu o nejméně 2 různých polohách a mnohoúhelník prstence o nejméně 3; žádný tvar se nedotýká pólu ani nepřekračuje antimeridián.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `accuracy_m` | celé číslo | `10` | od 0, do 4294967295 | jak daleko může být skutečná poloha od naměřené |
| `geometry` | [array] | `[[[950000, 950000], [950000, 1050000], [1050000, 1050000], [1050000, 950000]], [[990000, 990000], [990000, 1010000], [1010000, 1010000], [1010000, 990000]]]` | nejvýše 32 položek | seznam seznamů poloh: [[střed]], [trasa] nebo [obrys, díra, …] |
| `hysteresis_m` | celé číslo | `15` | od 0, do 4294967295 | další pásmo kolem hranice |
| `point` | seznam celých čísel | `[1005000, 1030000]` | nejvýše 2 položky | poloha [zeměpisná šířka, zeměpisná délka], stupně krát 10^7 |
| `shape` | text | `"polygon"` |  |  |
| `size_m` | celé číslo | `0` | od 0, do 4294967295 | poloměr nebo poloviční šířka; u mnohoúhelníku 0 |

## Výstup

| Pole | Typ |
|---|---|
| `band_m` | číslo |
| `crossings` | celé číslo |
| `margin_m` | číslo |
| `nearest_m` | číslo |
| `side` | text |
| `steps` | seznam záznamů (crosses, distance_m, edge, nearest_m, ring) |

## Složitost

**O(n) na polohu pro tvar s n hranami; O(1) pro kruh**

Jedna poloha stojí jeden průchod hranami, s odmocninou, několika násobeními a u koridoru s jedním
kosinem na každou hranu. Nic se netřídí ani neindexuje, takže mnohoúhelník s 500 hranami stojí
pětsetkrát tolik co jedna hrana, ať je poloha blízko, nebo daleko. Při mnoha oblastech na jednu polohu
je obvyklým prvním sítem ohraničující obdélník každé oblasti; to tento balíček nedělá.

## Cíle učení

- Čti jedno číslo se znaménkem, kladné uvnitř a záporné venku, jako odpověď pro kruh, mnohoúhelník s dírami i koridor.
- Najdi nejbližší bod úsečky tak, že polohu promítneš na její přímku a průmět omezíš na oba konce.
- Rozhodni stranu až za pásmem hystereze plus přesnosti a uvnitř pásma odpověz neznámo.

## Časté omyly

- Poloha je vždy uvnitř, nebo venku; s přesností 30 m nepodporuje poloha 20 m od hranice ani jednu odpověď.
- Vzdálenost k hraně je vzdálenost k její přímce; za koncem hrany může být přímka mnohem blíž než hrana.
- Díra potřebuje vlastní pravidlo; už společný počet průsečíků všech prstenců ji řadí ven.

## Cvičení

- **line-for-segment** · Odstraň omezení na konce, takže se z každé hrany stane celá její přímka, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Strana je pořád správně, vzdálenost ne.
- **hole-forgotten** · Počítej jen průsečíky s obrysem, takže na díře přestane záležet, a dej polohu do díry. Nejbližší hrana je pořád správně a znaménko je špatně.
- **accuracy-forgotten** · Vynech z pásma přesnost. Poloha 20 m uvnitř kruhu, přesná na 10 m, s hysterezí 15 m, se teď označí jako uvnitř; která vlastnost to odmítne?
- **check-lies** · Stejné chybějící omezení, ale check() přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [Smart Cell balíčku](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin)
a spusť požadavek níže: poloha je 20 m uvnitř kruhu a pásmo má 25 m, takže strana je neznámá. Nastav
`accuracy_m` na 4 a bude uvnitř, se stejným okrajem. Pak spusť referenční požadavek, jehož poloha leží
mezi obrysem a dírou, a najdi řádek `steps`, kde se nejbližší stane hrana díry.

```json input
{"shape":"circle","geometry":[[[1000000,1000000]]],"size_m":100,"point":[1007195,1000000],"hysteresis_m":15,"accuracy_m":10}
```

## Co kontroluje nezávislé orákulum

- `geofence-side-follows-margin`: strana je uvnitř nad součtem hystereze a přesnosti, venku pod jeho zápornou hodnotou a neznámo mezi nimi, včetně krajů
- `geofence-containment-by-winding`: okraj mnohoúhelníku je kladný právě tam, kde je počet oběhů jeho prstenců, spočítaný v celých číslech, lichý
- `geofence-margin-by-areas`: okraj je ten, který v týchž rovinných soustavách dávají obsahy a délky, až na zaokrouhlení
- `geofence-margin-on-the-sphere`: okraj je okraj z příčné vzdálenosti na kouli, v mezích chyby rovinné soustavy, E² (1 + tan φ) / R + 2 cm
- `geofence-steps-replay`: na každou hranu připadá po řadě jeden krok, nearest_m je průběžné minimum a poslední z nich dává okraj

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro model nad přesnými racionálními čísly, že se uvnitř a venku vylučují, že větší chyba přesnosti může stranu změnit jen na neznámo, že rozhodnutá strana platí i ve skutečné poloze, je-li okraj 1-lipschitzovský, že okraj kruhu a koridoru roste s jejich velikostí a že omezený bod je nejbližší bod své úsečky. Nic nedokazuje, že algorithm.rhai počítá tento model, a lipschitzovská mez u mnohoúhelníku je předpoklad.

## Poznámky pro výuku

Nech žáky uhodnout odpověď ve středu díry, než ji spustí, a zeptej se, kde je pravidlo pro díry
napsané: nikde, udělá to parita. První pokažené cvičení odstraní omezení na konce úsečky a strana
zůstane správná, zatímco vzdálenost je špatně, což ukazuje, že správná strana dokazuje málo. Orákulum
záměrně používá jiné metody: počet oběhů v celých číslech a vzdálenosti na kouli. Lean dokazuje tvrzení
o modelu nad přesnými racionálními čísly; skript počítá v plovoucí čárce a kontroluje ho orákulum
a referenční data z nativního kódu a ten rozdíl stojí za to říct nahlas.

## Přístupnost

Obrázek kreslí tvar, polohu jako tečku a dosud zkoušené hrany jako silné čáry, zelené, když je paprsek
protíná, jinak modré. Popisek říká totéž slovy: pořadí hrany, její vzdálenost, zda ji paprsek protíná,
a dosud nejmenší vzdálenost. `steps` ve výsledku drží tato fakta jako data, takže žádný krok nezávisí
na barvě ani na tom, že obrázek vidíš.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"accuracy_m":10,"geometry":[[[950000,950000],[950000,1050000],[1050000,1050000],[1050000,950000]],[[990000,990000],[990000,1010000],[1010000,1010000],[1010000,990000]]],"hysteresis_m":15,"point":[1005000,1030000],"shape":"polygon","size_m":0}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/geofence-margin) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/geofence-margin?file=algorithms%2Fgeofence-margin%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"accuracy_m":10,"geometry":[[[950000,950000],[950000,1050000],[1050000,1050000],[1050000,950000]],[[990000,990000],[990000,1010000],[1010000,1010000],[1010000,990000]]],"hysteresis_m":15,"point":[1005000,1030000],"shape":"polygon","size_m":0}' \| just capabilities invoke algoglyph.geofence-margin -` |
| HTTP | `POST /capabilities/algoglyph.geofence-margin/invoke` (`just capabilities http`) |
| MCP | `algoglyph_geofence-margin` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:0dc4d4bd11379c079fba76ded109e0f577e6f3861a358542c1273482d47502fa` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/geofence-margin/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:59e3c6498992785c11125e51f0c7ce7a8e273278fd6ac8f6a3074716d697d4d2` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
