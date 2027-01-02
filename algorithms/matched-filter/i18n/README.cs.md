---
# Derived by `node scripts/i18n.mjs --write` from algorithms/matched-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/matched-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: matched-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Přizpůsobený filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/matched-filter?file=algorithms%2Fmatched-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Přikládá známý pulz k signálu na každé místo a najde to, kde sedí nejlépe, i v šumu.

## Proč na tom záleží

Kdo ví, na co čeká, uslyší to i ve větším šumu. Tohle je to rčení jako počty, s důkazem, že lépe poslouchat nejde.

## Jak to funguje

Pulz je známý, jeho místo a síla ne. Na každém místě `at`, kam se vejde, se jeho vzorky vynásobí se vzorky signálu a sečtou: to je skóre. Šum se sčítá náhodně a většinou se vyruší; pulz se sčítá v souladu sám se sebou, až na celou svou energii. Žádný jiný filtr nezvedne pulz výš nad rovnoměrný šum. Odpovědí je místo se skóre největším co do velikosti, při shodě první. Skóre na něm dělené energií pulzu je jeho síla, `amplitude`; pod nulou stojí pulz vzhůru nohama, a tak bifázový bit říká nulu. `left` je energie, která zbude, když se pulz v této síle odečte. `steps` drží každé místo s jeho skóre a dosud nejlepším místem.

### Krok za krokem

1. Spočítej energii pulzu, součet jeho čtverců.
2. Přilož pulz k signálu, násob vzorek po vzorku a sčítej: skóre místa.
3. Je-li skóre co do velikosti větší než dosud nejlepší, místo si zapamatuj, a posuň se o vzorek.
4. Nejlepší skóre vyděl energií. To je síla pulzu, pod nulou, když stojí vzhůru nohama.

```math
E = \sum_i p_i^2, \qquad s_k = \sum_i p_i x_{k+i}, \qquad a = \frac{s_b}{E}
```

Energie E sčítá čtverce pulzu. Skóre s místa k je součet pulzu krát signál pod ním. Síla a je skóre
nejlepšího místa b dělené energií.

## Předpoklady

- pulse je 1 až 64 čísel a samples stejně nebo víc, nejvýš 1024, vše v rozsahu ±1e6.
- Jeden vzorek pulzu má velikost aspoň 0,001.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `pulse` | seznam čísel | `[1, 1, 1, -1, -1, -1]` | nejvýše 64 položek | pulz, jak byl vyslán, 1 až 64 vzorků v rozsahu ±1e6, jeden z nich o velikosti aspoň 0,001 |
| `samples` | seznam čísel | `[0.4, -0.3, -1.2, -0.7, … 10 položek]` | nejvýše 1024 položek | signál, 1 až 1024 vzorků v rozsahu ±1e6, ne méně než má pulz |

## Výstup

| Pole | Typ |
|---|---|
| `amplitude` | číslo |
| `at` | celé číslo |
| `energy` | číslo |
| `left` | číslo |
| `steps` | seznam záznamů (at, best, score) |

## Složitost

**O(n · m) pro n vzorků a pulz o m vzorcích**

Každé místo stojí jeden součin na každý vzorek pulzu. U dlouhého pulzu vyjdou tatáž skóre levněji přes Fourierovu
transformaci. U plochého pulzu stačí klouzavý součet, úplně bez násobení.

## Cíle učení

- Spočítat ručně skóre pulzu na jednom místě a říct, z čeho se skládá.
- Vysvětlit, proč šum ve skóre roste pomaleji než pulz.
- Říct, proč žádný jiný filtr nezvedne pulz výš nad rovnoměrný šum.

## Časté omyly

- Filtr nevrací pulz v původním tvaru; co vyjde, má jiný tvar a jeden vrchol.
- Pulz vzhůru nohama neunikne; jeho skóre je stejně velké a pod nulou.
- Dvojnásobná hlasitost při poloviční délce nedá stejné skóre vůči šumu; počítá se energie.

## Cvičení

- **pulse-turned-round** · Přilož pulz k signálu obráceně, poslední vzorek první, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Konvoluce dělá právě tohle, pokud se pulz předem neotočí.
- **check-lies** · Tvrď, že se žádné místo nezkoušelo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/matched-filter) a spusť požadavek níže, bifázový
bit vzhůru nohama v trošce šumu. Najde se na vzorku 2 se silou -2,5: bit je nula. Otoč znaménka pulzu a změní se jen
znaménko odpovědi.

```json input
{"samples":[1,-1,-2,-3,2,3,0,1],"pulse":[1,1,-1,-1]}
```

## Co kontroluje nezávislé orákulum

- `scores-by-quarter-squares`: průběh drží postupně každé místo se skóre, které dávají čtvrtiny čtverců
- `largest-score-first-place`: nalezené místo je první se skóre největším co do velikosti a totéž platí v každém kroku pro dosud nejlepší místo, podle skóre, která průběh sám drží, podle skóre, která průběh sám drží
- `least-is-left`: síla nechává ze signálu méně než o trochu větší či menší a left je to, co nechává

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model celého běhu nad zlomky, že smyčka po každém místě drží první z dosavadních míst se skóre největším co do velikosti; že pulz odečtený od signálu na nalezeném místě s uvedenou silou nenechá víc než na kterémkoli jiném místě s jakoukoli jinou silou; že čtverec odpovědi jakéhokoli filtru na pulz je nejvýš energie filtru krát energie pulzu a té meze dosahuje jen sám pulz, hlasitější, tišší nebo obrácený; že skóre pulzu v šumu je součet obou skóre; a že každý referenční případ má uvedená skóre, nejlepší místa, místo, sílu i zbytek. Nic nedokazuje, že výkon šumu jde s energií filtru, že se pulz v šumu najde, cokoli o pulzu cestou změněném nebo o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Napiš krátký pulz na proužek papíru a delší signál na jiný. Ať třída posouvá jeden podél druhého a na každém místě
spočítá skóre. Pak ať hledá proužek o stejné energii, který má skóre větší.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na místo s jeho skóre a dosud nejlepším místem, takže nic nezávisí na
barvě. Posuvník kroků prochází místa šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"pulse":[1,1,1,-1,-1,-1],"samples":[0.4,-0.3,-1.2,-0.7,-1.4,0.8,1.3,0.9,0.2,-0.5]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.matched-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/matched-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/matched-filter?file=algorithms%2Fmatched-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pulse":[1,1,1,-1,-1,-1],"samples":[0.4,-0.3,-1.2,-0.7,-1.4,0.8,1.3,0.9,0.2,-0.5]}' \| just capabilities invoke algoglyph.matched-filter -` |
| HTTP | `POST /capabilities/algoglyph.matched-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_matched-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:acd5c0330016e010f8d7b10b3810e6896a49a6a5a700f27ebe54186ac5b7d60b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/matched-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:14480bea49bdf2862c5b6e84e4b1e7077371ec5b2d73d0819b17c001217e8013` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
