---
# Derived by `node scripts/i18n.mjs --write` from algorithms/horner-evaluation (i18n/*.md, algorithm.rhai, contract.json), algorithms/horner-evaluation/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: horner-evaluation
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Hornerovo schéma

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?file=algorithms%2Fhorner-evaluation%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Vyhodnotí p(x) = a0 + a1·x + … + an·x^n v každém bodě postupným vytýkáním od nejvyššího
koeficientu: b_n = a_n, b_k = b_{k+1}·x + a_k a p(x) = b_0. Jedno vyhodnocení stojí n násobení a
n sčítání. Když se mocniny počítají průběžně, je to 2n − 1 násobení, a když se každá počítá znovu
od začátku, n(n + 1)/2. Sčítání je ve všech třech případech n.

## Proč na tom záleží

Polynom se vyhodnocuje všude, kde se kreslí křivka, aproximuje funkce nebo čte číslo zapsané
číslicemi. Rozepsaný tvar `a₀ + a₁·x + … + aₙ·xⁿ` svádí k tomu počítat každou mocninu znovu, což
stojí n(n + 1)/2 násobení. Když se x opakovaně vytkne před závorku, zbude na každý koeficient jedno
násobení a jedno sčítání. Čtení čísla 4096 po číslicích, `((4·10 + 0)·10 + 9)·10 + 6`, je totéž
schéma pro x = 10.

## Jak to funguje

Koeficienty i body jsou celá čísla, takže je každá metoda přesná a všechny se shodnou do poslední
číslice. Požadavek je odmítnut, pokud by některá hodnota mohla překročit 2^53: nad touto mezí by ji
čtečka JSONu s dvojitou přesností zaokrouhlila. `values` obsahuje p v každém bodě, `nested` hodnoty
b_n … b_0 pro každý bod a počty operací platí pro jedno vyhodnocení i pro všechna dohromady.

### Krok za krokem

1. Začněte vedoucím koeficientem: `b = aₙ`.
2. Pro k od n − 1 dolů k 0 vynásobte hodnotu x a přičtěte další koeficient: `b = b·x + aₖ`.
3. Po přičtení absolutního členu je `b` rovno p(x).
4. Opakujte pro každý bod. Balíček navíc každý bod vyhodnotí s průběžnými mocninami i s mocninami počítanými od začátku, aby bylo možné počty porovnat.

Po kroku pro aₖ jsou v hodnotě všechny koeficienty od aₖ výš, takže když k dojde k nule, nic nezbývá.

```math
b_n = a_n, \qquad b_k = b_{k+1}\,x + a_k
```

Hodnota začíná vedoucím koeficientem; každý krok ji vynásobí x a přičte další koeficient a.

```math
b_k = a_k + a_{k+1} x + \ldots + a_n x^{n-k}
```

Tolik hodnota obsahuje po kroku pro koeficient k; při k = 0 je to p(x).

## Předpoklady

- coefficients obsahuje 1 až 17 celých čísel od nejnižší mocniny a points 1 až 256 celých čísel.
- Součet absolutních hodnot koeficientů krát max(1, |x|)^n nepřekročí v žádném bodě 2^53, takže je každý mezivýsledek přesný.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `coefficients` | seznam celých čísel | `[3, -1, 4, -1, … 10 položek]` | nejvýše 17 položek | a0 … an od nejnižší mocniny, stupeň nejvýše 16 |
| `points` | seznam celých čísel | `[-24, -23, -22, -21, … 49 položek]` | nejvýše 256 položek | celočíselné body x, ve kterých se p vyhodnotí |

## Výstup

| Pole | Typ |
|---|---|
| `additions_each` | celé číslo |
| `degree` | celé číslo |
| `horner_additions` | celé číslo |
| `horner_multiplications` | celé číslo |
| `largest_difference` | celé číslo |
| `nested` | [array] |
| `running_multiplications` | celé číslo |
| `scratch_multiplications` | celé číslo |
| `total_horner_multiplications` | celé číslo |
| `total_running_multiplications` | celé číslo |
| `total_scratch_multiplications` | celé číslo |
| `values` | seznam celých čísel |

## Složitost

**n násobení a n sčítání pro stupeň n**

Počet je přesný, nejde o mez: polynom stupně n stojí v každém bodě n násobení a n sčítání bez ohledu
na koeficienty. Pro stupeň 16 je to 16 násobení, zatímco s průběžnými mocninami 31 a s mocninami
počítanými od začátku 136. Počet bodů násobí všechny tři hodnoty stejně.

## Cíle učení

- Vytýkat x od vedoucího koeficientu tak, aby každý další koeficient stál jedno násobení a jedno sčítání.
- Číst řádek b_n … b_0 jako mezivýsledky tohoto vytýkání, z nichž poslední je p(x).
- Porovnat n násobení s 2n − 1 při průběžných mocninách a s n(n + 1)/2, když se každá mocnina počítá znovu.

## Časté omyly

- Mocniny x je nutné znát dřív, než lze členy sečíst; vytýkání přitom samostatnou mocninu x nikdy nevytvoří.
- Méně násobení znamená jiný výsledek; nad celými čísly dají všechny tři metody totéž číslo.
- Koeficienty se čtou od absolutního členu nahoru; cyklus začíná vedoucím koeficientem a končí absolutním členem.

## Cvičení

- **add-before-multiplying** · Přičtěte další koeficient před vynásobením x místo po něm, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **wrong-count** · Vydávejte počet násobení metody počítané od začátku za Hornerův. Všechny hodnoty zůstanou správné; která vlastnost výsledek přesto odmítne?
- **check-lies** · První rozbitý cyklus s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?lang=cs) a
spusťte níže uvedený referenční požadavek: x³ − 6x² + 11x − 6 je nulové v bodech 1, 2 a 3. Řádek
pole `nested` čtěte zleva doprava jako hodnoty postupného vytýkání. Potom přidejte koeficient a
sledujte, jak Hornerův počet vzroste o jednu, kdežto počet při mocninách od začátku o nový stupeň.

```json input
{"coefficients":[-6,11,-6,1],"points":[0,1,2,3,4]}
```

## Co kontroluje nezávislé orákulum

- `values-match-power-sum`: hodnota v každém bodě je součet a_k krát x^k, přičemž se každá mocnina počítá samostatně
- `nested-rows-replay`: každý řádek začíná vedoucím koeficientem, každá další hodnota je předchozí krát x plus další koeficient a řádek končí hodnotou p(x)
- `methods-agree`: tři metody se nikde neliší: výpočet je přesný
- `operation-counts`: n násobení a n sčítání na jedno vyhodnocení, proti 2n − 1 s průběžnými mocninami a n(n + 1)/2 od začátku, a součty přes všechny body

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro vlastní cyklus nad celými čísly dokazuje, že Hornerovo schéma dává v každém bodě součet
mocnin a že stojí n násobení a n sčítání, a každý referenční případ formuluje jako větu; nic
nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nechte studenty pro stupeň 3 nejdřív roznásobit závorky ručně, teprve potom ukažte cyklus a zeptejte
se, kam se poděly mocniny x. První rozbité cvičení přičítá dřív, než násobí: některé hodnoty vyjdou
náhodou správně (v bodě x = 0 vyjde vždy nula), takže jediný zkušební bod by chybu nemusel odhalit.
Druhé nechá všechny hodnoty správné a ohlásí špatný počet, a ukazuje tak, proč se výsledek posuzuje
pole po poli. Celá čísla tu udržují výpočet přesný; v plovoucí čárce se metody zaokrouhlují různě.

## Přístupnost

Výsledkem je tabulka čísel: jeden řádek pro každý bod s hodnotami od vedoucího koeficientu až po
p(x). Nic se nesděluje jen barvou. Tabule kreslí křivku a vedle ní jako čísla hodnoty vytýkání pro
právě zpracovaný bod; počty násobení a sčítání uvádí textem. Jezdcem kroků lze pohybovat šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"coefficients":[3,-1,4,-1,5,-9,2,-6,5,1],"points":[-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.horner-evaluation) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/horner-evaluation) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/horner-evaluation?file=algorithms%2Fhorner-evaluation%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"coefficients":[3,-1,4,-1,5,-9,2,-6,5,1],"points":[-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]}' \| just capabilities invoke algoglyph.horner-evaluation -` |
| HTTP | `POST /capabilities/algoglyph.horner-evaluation/invoke` (`just capabilities http`) |
| MCP | `algoglyph_horner-evaluation` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:c2a50d82ca46113becd3525c3e074a65a27ba8e51fca29f1c218393d1af21b79` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/horner-evaluation/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a6331a78fe0919fab248c0744035ea03150f454d99623cd6b462dbf7f93aa2f4` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
