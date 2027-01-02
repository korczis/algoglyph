---
# Derived by `node scripts/i18n.mjs --write` from algorithms/farrow-interpolator (i18n/*.md, algorithm.rhai, contract.json), algorithms/farrow-interpolator/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: farrow-interpolator
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Farrowovo proměnné zlomkové zpoždění

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator?file=algorithms%2Ffarrow-interpolator%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zpoždění, které se smí měnit v každém vzorku a nemusí být celé: kubika čtyřmi vzorky, čtená tam, kam zpoždění padne.

## Proč na tom záleží

Zpoždění o tři a čtvrt vzorku a u dalšího vzorku o trochu víc. Zvuk je třeba číst mezi jeho vzorky, pokaždé jinde,
a filtry, které to dělají, se nikdy nemění.

## Jak to funguje

Pro vzorek n se zpoždění rozdělí na celé vzorky a část `part` od 0 do necelé 1. Hledaná hodnota leží mezi vzorkem `from` = n - celé a tím před ním. Těmito dvěma a ještě jedním na každé straně se proloží kubika. Její koeficienty `c0` až `c3` dají čtyři malé filtry s pevnými činiteli; žádný z nich zpoždění nezná. Zná ho jen poslední řádek: value = ((c3 part + c2) part + c1) part + c0, Hornerovo schéma. Nové zpoždění tak nestojí nic než jinou `part`, kdežto filtr s činiteli spočtenými pro jedno zpoždění by potřeboval nové. Před prvním vzorkem je ticho. Zpoždění je aspoň 1, protože kubika bere i vzorek po `from`.

### Krok za krokem

1. Rozděl zpoždění na celé vzorky a část menší než jedna.
2. Vrať se o celé vzorky a vezmi tam čtyři: dva kolem místa a ještě jeden na každé straně.
3. Ať čtyři pevné filtry dají koeficienty kubiky, která jimi prochází.
4. Přečti kubiku v té části, Hornerovým schématem.

```math
y = \bigl( (c_3 p + c_2)\,p + c_1 \bigr)\,p + c_0
```

Hodnota y je kubika v části p: začni nejvyšším koeficientem a třikrát vynásob p a přičti další.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- delays má pro každý vzorek jedno číslo od 1 do 2048.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `delays` | seznam čísel | `[1, 1, 1.25, 1.5, 1.75, 2]` | nejvýše 4096 položek | zpoždění u každého vzorku, ve vzorcích od 1 do 2048; tolik jako vzorků |
| `samples` | seznam čísel | `[0, 6, 12, 6, 0, -6]` | nejvýše 4096 položek | signál, 1 až 4096 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (c0, c1, c2, c3, from, n, part, value) |

## Složitost

**O(n) pro n vzorků, pro každé zpoždění stejně práce**

Každý vzorek stojí stejně, ať zpoždění stojí, nebo letí. S nejdelším zpožděním roste jen paměť.

## Cíle učení

- Vysvětlit, jak se zpoždění dělí na celé vzorky a část a o čem která z nich rozhoduje.
- Říct, proč čtyři filtry nemusí zpoždění znát.
- Říct, které tóny se mezi dvěma vzorky čtou dobře a které ne.

## Časté omyly

- Kubika se neprokládá signálem jednou; každý výstup má vlastní, čtyřmi vzorky kolem svého místa.
- Pohyblivé zpoždění zvuk nejen posouvá; dokud se mění, ohýbá i výšku.
- Přesnější počítání chybu u vysokých tónů neodstraní; čtyři vzorky z nich nenesou dost.

## Cvičení

- **straight-line** · Vynech v posledním řádku dva horní koeficienty, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Filtry pořád dávají správnou kubiku, ale nikdo ji nečte.
- **check-lies** · Zmenši jeden z pevných filtrů na polovinu a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator) a spusť požadavek níže,
jedno lupnutí o síle 16 zpožděné o vzorek a půl. Vyjde jako -1, 9, 9, -1: to jsou váhy místa v půli cesty. Změň
třetí zpoždění na 2 a změní se jen třetí hodnota.

```json input
{"samples":[16,0,0,0,0],"delays":[1.5,1.5,1.5,1.5,1.5]}
```

## Co kontroluje nezávislé orákulum

- `delay-cut-in-two`: každý krok čte mezi správnými dvěma vzorky, v té části zpoždění, která zbývá
- `cubic-through-four-samples`: kubika s koeficienty c0 až c3 prochází čtyřmi vzorky kolem místa
- `read-with-the-weights-of-the-delay`: každá hodnota jsou čtyři vzorky s vahami, které patří k jejímu zpoždění

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že čtyři pevné filtry a Hornerovo schéma dají v každém místě totéž co Lagrangeovy váhy, že kubika prochází svými čtyřmi vzorky, že signál se čte přesně všude, kde čtyři vzorky leží na jedné kubice, a o kolik se mine čtvrtá mocnina, že hodnota neskočí tam, kde celá část zpoždění vzroste o jedna, že čtení z druhé strany dá totéž, že celé zpoždění vrátí vzorky, že žádný výstup nezávisí na zpoždění u jiného vzorku a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, o kolik se mine tón, že je sklon hladký, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Udělej na čtverečkovaný papír čtyři tečky a veď jimi od ruky hladkou křivku. Ptej se na výšku mezi dvěma
prostředními, nejdřív v půli, pak ve čtvrtině. Křivka se kreslí jednou; hýbe se jen prst.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s místem, částí, čtyřmi koeficienty a hodnotou, takže nic
nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"delays":[1,1,1.25,1.5,1.75,2],"samples":[0,6,12,6,0,-6]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.farrow-interpolator) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/farrow-interpolator) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/farrow-interpolator?file=algorithms%2Ffarrow-interpolator%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"delays":[1,1,1.25,1.5,1.75,2],"samples":[0,6,12,6,0,-6]}' \| just capabilities invoke algoglyph.farrow-interpolator -` |
| HTTP | `POST /capabilities/algoglyph.farrow-interpolator/invoke` (`just capabilities http`) |
| MCP | `algoglyph_farrow-interpolator` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:b996eeb0a922005dc0e7e6f8b090536e645629c4a89b7bc89d64d96d80766462` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/farrow-interpolator/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2fc54488815444c4b35429e0d32ea13f4b5141a460aee2147e95c693f237b833` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
