---
# Derived by `node scripts/i18n.mjs --write` from algorithms/flanger-chorus (i18n/*.md, algorithm.rhai, contract.json), algorithms/flanger-chorus/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: flanger-chorus
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Flanger a chorus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/flanger-chorus?file=algorithms%2Fflanger-chorus%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zvuk vedle své kopie, jejíž zpoždění nikdy nestojí.

## Proč na tom záleží

Jeden hlas je tenký. Dva lidé, kteří zpívají totéž, nejsou nikdy úplně spolu ani úplně v ladění, a právě proto
znějí plně. Na druhého zpěváka stačí jedno pohyblivé zpoždění.

## Jak to funguje

Co se vložilo, zůstává v lince. U každého vzorku se linka čte `late` vzorků zpět, na místě, které se v každé periodě `period` posune po trojúhelníku z `delay` na `delay + sweep` a zpátky; mezi dvěma vzorky se bere jejich vážený průměr. `mix` krát přečtená hodnota se přičte ke vzorku a jde ven, `feedback` krát totéž se přičte ke vzorku a vloží do linky. Při zpoždění pár vzorků se zvuk a kopie ruší na výškách v pravidelných rozestupech, které jezdí nahoru a dolů: flanger. Při zpoždění několika setin sekundy slyší ucho druhý hlas, trochu rozladěný, protože se zpoždění mění: chorus. `steps` drží pro každý vzorek zpoždění, přečtenou kopii, vložené a hodnotu, která jde ven; `longest` je nejdelší zpoždění, které nastalo.

### Krok za krokem

1. Najdi na trojúhelníku zpoždění této chvíle.
2. Přečti linku o tolik zpět; mezi dvěma vzorky vezmi jejich vážený průměr.
3. Vlož vzorek a feedback krát přečtenou hodnotu.
4. Vydej vzorek a mix krát přečtenou hodnotu.

```math
c_n = (1 - p)\,u_{n-d} + p\,u_{n-d-1}, \qquad u_n = x_n + b\,c_n, \qquad y_n = x_n + m\,c_n
```

Kopie c je vážený průměr dvou sousedů v lince, d celých vzorků zpět a ještě část p vzorku. Vkládá se
vzorek plus feedback b krát kopie a ven jde vzorek plus mix m krát kopie.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- delay je od 1 do 1024, sweep od 0 do 1024 a period celé číslo od 2 do 1000000.
- mix je od -1 do 1 a feedback od -0,95 do 0,95.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `delay` | číslo | `1` | od 1, do 1024 | nejkratší zpoždění ve vzorcích, 1 až 1024 |
| `feedback` | číslo | `0` | od -0.95, do 0.95 | kolik kopie se vrací dovnitř, -0,95 až 0,95 |
| `mix` | číslo | `1` | od -1, do 1 | kolik kopie se přičte ke zvuku, -1 až 1 |
| `period` | celé číslo | `8` | od 2, do 1000000 | počet vzorků jedné cesty tam a zpět, 2 až 1000000 |
| `samples` | seznam čísel | `[8, 0, 0, 0, … 8 položek]` | nejvýše 4096 položek | zvuk, 1 až 4096 hodnot v rozsahu ±1e6 |
| `sweep` | číslo | `2` | od 0, do 1024 | o kolik vzorků se zpoždění prodlouží, 0 až 1024 |

## Výstup

| Pole | Typ |
|---|---|
| `longest` | číslo |
| `steps` | seznam záznamů (copy, fed, late, n, value) |

## Složitost

**O(n) pro n vzorků; skript drží vše, co vložil do linky, a stačilo by nejdelší zpoždění**

Čtyři součiny na vzorek, ať je zpoždění jakékoli: dva na čtení mezi vzorky a jeden na každý zisk. Hledání
místa na trojúhelníku se nepočítá. Potřebná paměť roste s nejdelším zpožděním; skript drží všechny vzorky.

## Cíle učení

- Říct ze zpoždění a výšky tónu, zda tón zesílí, nebo zmizí.
- Přečíst linku mezi dvěma vzorky.
- Vysvětlit, proč pohyblivé zpoždění mění výšku.

## Časté omyly

- Kopie není slabší ani temnější; zářezy vznikají součtem dvou stejně silných zvuků.
- Chorus není jiné zapojení; je to totéž s delším zpožděním.
- Kopii nerozladí délka zpoždění, ale to, jak rychle se délka mění.

## Cvičení

- **whole-samples-only** · Čti linku jen na celých vzorcích, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Na skutečném zvuku by přejezd praskal.
- **check-lies** · Tvrď, že nejdelší zpoždění je nula, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/flanger-chorus) a spusť požadavek níže,
dvě lupnutí a zpoždění, které roste z jednoho vzorku na tři. Hodnoty jsou 8, 4, 8, 4, 8, 0, 8, 0. První
lupnutí se přečte dvakrát napůl a jednou celé; druhé, když se zpoždění zase krátí, jen jednou.

```json input
{"samples":[8,0,0,0,8,0,0,0],"delay":1,"sweep":2,"period":8,"mix":1,"feedback":0}
```

## Co kontroluje nezávislé orákulum

- `sound-plus-moving-copy`: každá hodnota je vzorek a mix krát kopie, která je součtem všech průchodů pohyblivým zpožděním
- `delay-on-the-triangle`: zpoždění sleduje trojúhelník a longest je nejdelší zpoždění, které nastalo

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že zpoždění neopustí úsek od nejkratšího po nejkratší plus sweep, že hodnota čtená mezi dvěma vzorky není větší než ony, že pro každý signál a každý přejezd zůstanou hodnoty pod mezí danou nejhlasitějším vzorkem, zpětnou vazbou a mixem a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, kde stojí zářezy, co se děje s výškou, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Pusťte tentýž šum ze dvou telefonů a jeden pomalu vzdalujte. Ať třída slyší klouzat zářezy, a pak pro jeden
tón spočítá, v jakých vzdálenostech zmizí.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek se zpožděním, kopií, vloženým a tím, co jde ven, takže
nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"delay":1,"feedback":0,"mix":1,"period":8,"samples":[8,0,0,0,8,0,0,0],"sweep":2}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.flanger-chorus) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/flanger-chorus) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/flanger-chorus?file=algorithms%2Fflanger-chorus%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"delay":1,"feedback":0,"mix":1,"period":8,"samples":[8,0,0,0,8,0,0,0],"sweep":2}' \| just capabilities invoke algoglyph.flanger-chorus -` |
| HTTP | `POST /capabilities/algoglyph.flanger-chorus/invoke` (`just capabilities http`) |
| MCP | `algoglyph_flanger-chorus` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:ec0f9b66405f3b4923ea7dd39131cdbf78e7ee64c3262c22c81400092809f168` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/flanger-chorus/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2b59a1dd3271c50bf9563903b7f91d029a3d43e16c796e875167233e580a81a5` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
