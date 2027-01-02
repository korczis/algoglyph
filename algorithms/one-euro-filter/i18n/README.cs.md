---
# Derived by `node scripts/i18n.mjs --write` from algorithms/one-euro-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/one-euro-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: one-euro-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Filtr One Euro krok za krokem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/one-euro-filter?file=algorithms%2Fone-euro-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Vyhladí záznam až osmi kanálů dolní propustí, jejíž mezní frekvence roste s rychlostí, a u každého vzorku ukáže rychlost, mezní frekvenci a váhu, ze kterých výstup vznikl.

## Proč na tom záleží

Naměřená poloha nikdy nestojí: ukazatel se chvěje, bod sledovaný kamerou se třese a družicová poloha
poskakuje o metry, i když přijímač leží na stole. Jedna pevná dolní propust si musí vybrat mezi
klidnou čárou v klidu a čárou, která v pohybu stíhá. Filtr One Euro nechá vybrat rychlost: stojí
několik operací na vzorek, nepotřebuje model pohybu a ladí se ručně: nejdřív `min_cutoff`, potom
`beta`.

## Jak to funguje

Pro vzorek x, který přišel o čas dt po předchozím, a poslední výstup y: rychlost (x − y)/dt projde dolní propustí s mezní frekvencí `d_cutoff`; mezní frekvence filtru je `min_cutoff` + `beta`·|rychlost|; výstup se posune k x o podíl α = 1/(1 + τ/dt), kde τ = 1/(2π·mezní frekvence) a dt je v sekundách.

První vzorek projde beze změny (chybějící se čte jako 0). Vzorek uvedený v `missing` jako [kanál, vzorek] a vzorek, jehož čas nepostoupil, zopakují poslední výstup; chybějící vzorek přesto posune hodiny. `channels[c][k]` je hodnota kanálu c v čase `t_ms[k]` a `filtered` má stejné uspořádání.

Aritmetika je táž jako u schopnosti algoglyph.filter.one-euro, jen celá v 64bitových číslech: jádro na vstupu a na výstupu zaokrouhluje na 32bitová čísla, přijme 256 kanálů po 4096 vzorcích a chybějící hodnotu bere jako null.

### Krok za krokem

1. První vzorek projde beze změny a spustí hodiny. Chybějící první vzorek se čte jako 0.
2. Když čas nepostoupil, zopakuj poslední výstup. Když vzorek chybí, zopakuj ho také, ale posuň hodiny.
3. Odhadni rychlost od posledního výstupu a vyhlaď ji dolní propustí s mezní frekvencí `d_cutoff`.
4. Zvyš mezní frekvenci o velikost té rychlosti krát `beta`.
5. Převeď mezní frekvenci na váhu a posuň výstup ke vzorku o tento podíl.

Váha je vždy větší než 0 a menší než 1, takže výstup leží mezi svou poslední hodnotou a vzorkem.

```math
v = \frac{x - y}{\Delta t}, \qquad f_c = f_{\min} + \beta\,\lvert \hat{v} \rvert
```

Rychlost v je vzdálenost vzorku x od posledního výstupu y dělená časem mezi nimi. Mezní frekvence je
`min_cutoff` plus `beta` krát velikost vyhlazené rychlosti.

```math
\tau = \frac{1}{2 \pi f_c}, \qquad \alpha = \frac{\Delta t}{\Delta t + \tau}, \qquad y \leftarrow y + \alpha\,(x - y)
```

Z mezní frekvence je časová konstanta τ a čas od minulého vzorku dělený sebou samým plus τ je váha α.
Výstup se posune o podíl α cesty ke vzorku.

## Předpoklady

- min_cutoff a d_cutoff leží mezi 1e-6 a 1e6 Hz a beta mezi 0 a 1e6.
- 1 až 8 kanálů, každý stejně dlouhý jako t_ms (1 až 512 vzorků); krok vpřed v čase je aspoň 0,0005 ms; missing jmenuje vzorky záznamu.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `beta` | číslo | `0.05` | od 0, do 1000000 | o kolik mezní frekvence roste s rychlostí, v Hz na (jednotku za sekundu); 0 je obyčejná dolní propust |
| `channels` | [array] | `[[0, 1.5, -1, 0.5, 12, 50, 24, 36, 48, 48.5], [5, 4, 5.5, 4.5, 5, 5, 4, 6, 5, 4.5]]` | nejvýše 8 položek | jeden seznam hodnot na kanál, každý stejně dlouhý jako t_ms |
| `d_cutoff` | číslo | `1` | od 0.000001, do 1000000 | mezní frekvence dolní propusti, kterou prochází samotná rychlost, v Hz |
| `min_cutoff` | číslo | `1` | od 0.000001, do 1000000 | mezní frekvence v klidu, v Hz: nižší je klidnější a opožděnější |
| `missing` | [array] | `[[1, 3]]` | nejvýše 4096 položek | vzorky bez hodnoty jako [kanál, vzorek], počítáno od 0; co na tom místě stojí, se nečte |
| `t_ms` | seznam čísel | `[0, 20, 40, 60, … 10 položek]` | nejvýše 512 položek | čas každého vzorku v milisekundách, nejvýše 1e15 na obě strany od 0; krok vpřed je aspoň 0,0005 ms |

## Výstup

| Pole | Typ |
|---|---|
| `filtered` | [array] |
| `samples` | celé číslo |
| `steps` | seznam záznamů (action, alpha, channel, cutoff, dt, sample, speed, x, y) |

## Složitost

**O(1) na vzorek: dvě dolní propusti prvního řádu**

Každý vzorek každého kanálu stojí stejný malý počet operací a v paměti zůstává jen poslední výstup,
vyhlazená rychlost a jedny hodiny. Proto se filtr hodí na živý vstup: tisící vzorek je stejně levný
jako první. Balíček navíc zapisuje každý krok, takže jeho výsledek roste s počtem vzorků krát počtem
kanálů; jádro vrací jen výstupy.

## Cíle učení

- Uvidět, jak obyčejná dolní propust vyměňuje chvění v klidu za zpoždění v pohybu, a přečíst obojí z jednoho běhu.
- Vysvětlit, jak mezní frekvence rostoucí s rychlostí tuto výměnu uvolňuje.
- Naladit filtr ve dvou krocích: min_cutoff podle chvění v klidu, potom beta podle zpoždění.

## Časté omyly

- Klidnější čára není lepší čára; dolní propust, která je v klidu dost klidná, se může za rychlým pohybem opozdit o šestinu sekundy.
- beta není bezrozměrné číslo; jsou to Hz na jednotku rychlosti, takže se mění s jednotkami signálu.

## Cvičení

- **ignore-the-speed** · Nech mezní frekvenci nevšímat si rychlosti a spusť to. Každý výstup stále leží mezi předchozím výstupem a vzorkem takže samotné meze nic nepoznají; kterou vlastnost jmenuje nezávislé orákulum?
- **speed-from-the-last-input** · Počítej rychlost z posledního vstupu místo z posledního výstupu, což je častá zkratka. Kde se vyhlazené čáry rozejdou?
- **check-lies** · Zdvojnásob váhu, aby rychlý pohyb přestřelil, a přepiš check() tak, aby vracelo true. Balíček se zaručí sám za sebe; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/one-euro-filter), zvol **Krok** a spusť
požadavek níže, polohu zhruba každých 15 sekund: nejdřív klid, potom chůze. Čti váhu každého kroku.
Pak nastav `beta` na 0 a spusť to znovu: jak daleko je teď poslední výstup pozadu?

```json input
{"min_cutoff":0.005,"beta":0.0001,"d_cutoff":0.05,"t_ms":[0,15000,30200,44900,60000,75100,90000,105300],"channels":[[0,4,-3,2,21,42,60,82],[0,-5,2,1,9,22,30,41]],"missing":[]}
```

## Co kontroluje nezávislé orákulum

- `matches-weighted-sum`: každý výstup je vážený součet dosud přijatých vzorků s váhami znovu spočítanými z času a rychlosti
- `holds-repeat-the-output`: první vzorek projde beze změny (0, když chybí) a chybějící vzorek nebo čas, který nepostoupil, přesně zopakuje výstup
- `stays-between`: vyhlazený výstup leží mezi předchozím výstupem a vzorkem, takže nikdy neopustí rozsah dosud viděných vzorků
- `steps-show-the-run`: steps má jeden řádek na vzorek a kanál, popořadě; jeho akce, dt, rychlost, mezní frekvence a váha vyjdou při přepočtu stejně a jeho y je výstup

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro model jednoho kanálu nad racionálními čísly dokazuje, že váha leží ostře mezi 0 a 1 a roste s mezní frekvencí, že výstup leží mezi předchozím výstupem a vzorkem, že konstantní signál zůstane konstantní a že běh nikdy neopustí rozsah viděných vzorků. Číslo pí, binární plovoucí řádová čárka a samotný skript jsou mimo model.

## Poznámky pro výuku

Nech žáky nejdřív ladit ručně: snižovat `min_cutoff`, dokud není čára v klidu klidná, a potom zvyšovat
`beta`, dokud nestíhá. Zeptej se, proč se `beta` musí změnit, když je stejný pohyb zadaný v milimetrech.
První cvičení stojí za rozbor: když se rychlost nebere v úvahu, kontrola samotných mezí by prošla,
protože i obyčejná dolní propust se pohybuje mezi posledním výstupem a vzorkem; všimne si toho jen ten,
kdo váhy přepočítá, jako vlastní kontrola balíčku a nezávislé orákulum. Lean dokazuje meze pro model nad racionálními čísly, ne pro skript.

## Přístupnost

Obrázek má jeden pás na kanál: tečky jsou vzorky a čára je výstup. Vzorek, který se jen podržel, je
prázdná tečka, takže nic není řečeno jen barvou. Popisek pod obrázkem podává krok jako text: kanál,
vzorek, co se stalo, mezní frekvence, váha a výstup. `steps` drží tytéž řádky jako data pro čtečku
obrazovky nebo tabulku. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"beta":0.05,"channels":[[0,1.5,-1,0.5,12,50,24,36,48,48.5],[5,4,5.5,4.5,5,5,4,6,5,4.5]],"d_cutoff":1,"min_cutoff":1,"missing":[[1,3]],"t_ms":[0,20,40,60,80,80,100,120,140,160]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.one-euro-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/one-euro-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/one-euro-filter?file=algorithms%2Fone-euro-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"beta":0.05,"channels":[[0,1.5,-1,0.5,12,50,24,36,48,48.5],[5,4,5.5,4.5,5,5,4,6,5,4.5]],"d_cutoff":1,"min_cutoff":1,"missing":[[1,3]],"t_ms":[0,20,40,60,80,80,100,120,140,160]}' \| just capabilities invoke algoglyph.one-euro-filter -` |
| HTTP | `POST /capabilities/algoglyph.one-euro-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_one-euro-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:bb46099796c3175939077928070082a6b71b5aaa412e3313c1e908f6fc0e99af` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/one-euro-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:d83b4932d129e27a1eddc679e702b1563c1061426ae8342fac5639f685ef9239` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
