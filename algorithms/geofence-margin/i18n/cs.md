---
schema: algoglyph.i18n/v1
id: geofence-margin
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:97aa5825c2e04c1c"
  summary: "sha256:96bb44ab8acb0623"
  explanation: "sha256:36a7e4b7549b7a6e"
  complexity: "sha256:526dca6b42901a15"
  exercise.line-for-segment: "sha256:302f15c86f577ef7"
  exercise.hole-forgotten: "sha256:239b74512cc6df75"
  exercise.accuracy-forgotten: "sha256:d7f1a781b7c6f3d9"
  exercise.check-lies: "sha256:281dadc509bc2e1d"
  precondition.geofence-request-in-range: "sha256:8345c6e4f73a4d88"
  precondition.geofence-shape-in-domain: "sha256:6b46717b15d9ed1c"
  property.geofence-side-follows-margin: "sha256:0885c94ab155156c"
  property.geofence-containment-by-winding: "sha256:eb0bbcb72a4b09ff"
  property.geofence-margin-by-areas: "sha256:be6b4461c2d1a97a"
  property.geofence-margin-on-the-sphere: "sha256:3c35d5172f2eabc2"
  property.geofence-steps-replay: "sha256:0eb1da9dcc9c917f"
  formal.scope: "sha256:7b33b629a0a54988"
  motivation: "sha256:4fcf55f648d41e1a"
  steps: "sha256:8f2d63d49f8b8167"
  complexity-interpretation: "sha256:19077ffd32975eb2"
  experiment: "sha256:b91f9f15fdc84b40"
  teaching: "sha256:e310dd4727a6f249"
  accessibility: "sha256:ed68155c5bcdb097"
  objective.one-number: "sha256:c9fe0b9c89a9c161"
  objective.clamp: "sha256:ff34127b56024af5"
  objective.band: "sha256:01f6e2b8fb4caea1"
  misconception.always-decided: "sha256:193512652657052a"
  misconception.line-is-edge: "sha256:685f6528c730bd50"
  misconception.hole-rule: "sha256:3111f1abdba33712"
  param.geometry: "sha256:8d4f8e6ebbda4bb6"
  param.size_m: "sha256:f88ca7a73742ac8c"
  param.point: "sha256:83e4f2eb8c1e5cba"
  param.hysteresis_m: "sha256:c7f2dfdb9541e0c7"
  param.accuracy_m: "sha256:e5629b23ea01c75f"
---

## title

Okraj se znaménkem vůči geofence

## summary

Jak hluboko uvnitř geofence poloha leží, v metrech, nebo jak daleko je venku (záporně), a co to po započtení přesnosti polohy říká o straně: uvnitř, venku, nebo neznámo.

## explanation

Polohy jsou `[zeměpisná šířka, zeměpisná délka]` ve stupních krát 10^7, celá čísla. `geometry` je seznam jejich seznamů: kruh má jeden seznam se svým středem, koridor jeden seznam se svou trasou, mnohoúhelník svůj obrys a pak své díry. `size_m` je poloměr kruhu nebo poloviční šířka koridoru, u mnohoúhelníku 0.

Kruh používá vzdálenost po hlavní kružnici ke středu podle vzorce haversine. Mnohoúhelník zjišťuje náležení podle parity přes všechny své prstence, takže díra je venku, a bere vzdálenost k nejbližší hraně v rovinné soustavě se středem v ohraničujícím obdélníku obrysu. Koridor bere vzdálenost ke každé úsečce v soustavě se středem v této úsečce a nejmenší z nich odečte od poloviční šířky. `steps` má jeden řádek na hranu v pořadí, v jakém se zkoušejí.

Strana je rozhodnuta až za pásmem `hysteresis_m + accuracy_m` kolem hranice. Uvnitř pásma, včetně jeho krajů, je odpověď neznámo, nikdy odhad.

Rovinné soustavy neplatí přes antimeridián ani na pólu, takže tvar, který antimeridián překračuje nebo se pólu dotýká, je odmítnut. Sinus, kosinus a arkus tangens se tu počítají čtyřmi operacemi, funkcí `floor` a odmocninou ve stejném pořadí jako v jádře v Rustu (`algoglyph_kernels::geo`), takže obě dávají stejné bity.

## complexity

O(n) na polohu pro tvar s n hranami; O(1) pro kruh

## exercise.line-for-segment

Odstraň omezení na konce, takže se z každé hrany stane celá její přímka, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Strana je pořád správně, vzdálenost ne.

## exercise.hole-forgotten

Počítej jen průsečíky s obrysem, takže na díře přestane záležet, a dej polohu do díry. Nejbližší hrana je pořád správně a znaménko je špatně.

## exercise.accuracy-forgotten

Vynech z pásma přesnost. Poloha 20 m uvnitř kruhu, přesná na 10 m, s hysterezí 15 m, se teď označí jako uvnitř; která vlastnost to odmítne?

## exercise.check-lies

Stejné chybějící omezení, ale check() přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.geofence-request-in-range

Poloha je [zeměpisná šířka, zeměpisná délka] v mezích ±90° a ±180° ve stupních krát 10^7 a tři velikosti jsou celé metry od 0 do 4294967295; size_m je u mnohoúhelníku 0.

## precondition.geofence-shape-in-domain

Kruh má jeden střed, koridor jednu trasu o nejméně 2 různých polohách a mnohoúhelník prstence o nejméně 3; žádný tvar se nedotýká pólu ani nepřekračuje antimeridián.

## property.geofence-side-follows-margin

strana je uvnitř nad součtem hystereze a přesnosti, venku pod jeho zápornou hodnotou a neznámo mezi nimi, včetně krajů

## property.geofence-containment-by-winding

okraj mnohoúhelníku je kladný právě tam, kde je počet oběhů jeho prstenců, spočítaný v celých číslech, lichý

## property.geofence-margin-by-areas

okraj je ten, který v týchž rovinných soustavách dávají obsahy a délky, až na zaokrouhlení

## property.geofence-margin-on-the-sphere

okraj je okraj z příčné vzdálenosti na kouli, v mezích chyby rovinné soustavy, E² (1 + tan φ) / R + 2 cm

## property.geofence-steps-replay

na každou hranu připadá po řadě jeden krok, nearest_m je průběžné minimum a poslední z nich dává okraj

## formal.scope

Lean dokazuje pro model nad přesnými racionálními čísly, že se uvnitř a venku vylučují, že větší chyba přesnosti může stranu změnit jen na neznámo, že rozhodnutá strana platí i ve skutečné poloze, je-li okraj 1-lipschitzovský, že okraj kruhu a koridoru roste s jejich velikostí a že omezený bod je nejbližší bod své úsečky. Nic nedokazuje, že algorithm.rhai počítá tento model, a lipschitzovská mez u mnohoúhelníku je předpoklad.

## motivation

Telefon hlásí polohu a přesnost a program má říct, zda jeho majitel opustil oblast. Dvě chyby jsou
snadné: označit polohu 5 m za hranicí za odchod, když je přesná jen na 30 m, a měřit k nesprávné části
hranice. Na obojí odpoví jedno číslo se znaménkem, okraj v metrech: jeho znaménko je strana, jeho
velikost je vzdálenost nejbližší hranice a porovnání s přesností řekne, zda je strana vůbec známa.

## steps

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

## complexity-interpretation

Jedna poloha stojí jeden průchod hranami, s odmocninou, několika násobeními a u koridoru s jedním
kosinem na každou hranu. Nic se netřídí ani neindexuje, takže mnohoúhelník s 500 hranami stojí
pětsetkrát tolik co jedna hrana, ať je poloha blízko, nebo daleko. Při mnoha oblastech na jednu polohu
je obvyklým prvním sítem ohraničující obdélník každé oblasti; to tento balíček nedělá.

## experiment

Otevři [Smart Cell balíčku](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.geofence-margin)
a spusť požadavek níže: poloha je 20 m uvnitř kruhu a pásmo má 25 m, takže strana je neznámá. Nastav
`accuracy_m` na 4 a bude uvnitř, se stejným okrajem. Pak spusť referenční požadavek, jehož poloha leží
mezi obrysem a dírou, a najdi řádek `steps`, kde se nejbližší stane hrana díry.

```json input
{"shape":"circle","geometry":[[[1000000,1000000]]],"size_m":100,"point":[1007195,1000000],"hysteresis_m":15,"accuracy_m":10}
```

## teaching

Nech žáky uhodnout odpověď ve středu díry, než ji spustí, a zeptej se, kde je pravidlo pro díry
napsané: nikde, udělá to parita. První pokažené cvičení odstraní omezení na konce úsečky a strana
zůstane správná, zatímco vzdálenost je špatně, což ukazuje, že správná strana dokazuje málo. Orákulum
záměrně používá jiné metody: počet oběhů v celých číslech a vzdálenosti na kouli. Lean dokazuje tvrzení
o modelu nad přesnými racionálními čísly; skript počítá v plovoucí čárce a kontroluje ho orákulum
a referenční data z nativního kódu a ten rozdíl stojí za to říct nahlas.

## accessibility

Obrázek kreslí tvar, polohu jako tečku a dosud zkoušené hrany jako silné čáry, zelené, když je paprsek
protíná, jinak modré. Popisek říká totéž slovy: pořadí hrany, její vzdálenost, zda ji paprsek protíná,
a dosud nejmenší vzdálenost. `steps` ve výsledku drží tato fakta jako data, takže žádný krok nezávisí
na barvě ani na tom, že obrázek vidíš.

## objective.one-number

Čti jedno číslo se znaménkem, kladné uvnitř a záporné venku, jako odpověď pro kruh, mnohoúhelník s dírami i koridor.

## objective.clamp

Najdi nejbližší bod úsečky tak, že polohu promítneš na její přímku a průmět omezíš na oba konce.

## objective.band

Rozhodni stranu až za pásmem hystereze plus přesnosti a uvnitř pásma odpověz neznámo.

## misconception.always-decided

Poloha je vždy uvnitř, nebo venku; s přesností 30 m nepodporuje poloha 20 m od hranice ani jednu odpověď.

## misconception.line-is-edge

Vzdálenost k hraně je vzdálenost k její přímce; za koncem hrany může být přímka mnohem blíž než hrana.

## misconception.hole-rule

Díra potřebuje vlastní pravidlo; už společný počet průsečíků všech prstenců ji řadí ven.

## param.geometry

seznam seznamů poloh: [[střed]], [trasa] nebo [obrys, díra, …]

## param.size_m

poloměr nebo poloviční šířka; u mnohoúhelníku 0

## param.point

poloha [zeměpisná šířka, zeměpisná délka], stupně krát 10^7

## param.hysteresis_m

další pásmo kolem hranice

## param.accuracy_m

jak daleko může být skutečná poloha od naměřené
