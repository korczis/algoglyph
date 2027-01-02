---
# Derived by `node scripts/i18n.mjs --write` from algorithms/raised-cosine-pulse-shaping (i18n/*.md, algorithm.rhai, contract.json), algorithms/raised-cosine-pulse-shaping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: raised-cosine-pulse-shaping
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Tvarování pulzů zdviženým kosinem

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping?file=algorithms%2Fraised-cosine-pulse-shaping%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Z řady symbolů udělá hladký průběh, ve kterém jde každý symbol stále přečíst sám.

## Proč na tom záleží

Sousedům, kteří mluví zároveň, jde pořád rozumět, když každý ztichne právě ve chvíli, kdy druhý říká slovo, na kterém
záleží. Tak se symboly dělí o úzký kanál.

## Jak to funguje

Každý symbol vyšle jeden pulz, `per_symbol` vzorků po předchozím, vynásobený svou velikostí, a pulzy se sečtou. Zasahují hluboko do sebe. Pulz zdviženého kosinu ale prochází nulou v okamžicích všech ostatních symbolů, takže kdo se dívá v těchto okamžicích, najde každý symbol sám. Pulz v čase t počítaném v symbolech je sin(pí t) / (pí t) krát cos(pí b t) / (1 - (2 b t)²), kde b je `rolloff`: s 0 zabírá nejužší možné pásmo a jeho konce trvají dlouho, s 1 zabírá dvojnásobek a brzy je po něm. Uřízne se `reach` symbolů na obě strany. `taps` je pulz, `values` průběh, který začíná `reach` symbolů před prvním okamžikem. `steps` drží pro každý symbol vzorek jeho okamžiku, co tam nechaly pulzy před ním a co tam stojí, když se přidá jeho vlastní.

### Krok za krokem

1. Spočítej pulz: sinus pí t lomeno pí t krát činitel pro sklon, pro každý vzorek, kam až dosáhne.
2. Začni prázdným průběhem, dost dlouhým pro všechny symboly a půl pulzu na každém konci.
3. Pro každý symbol přičti pulz vynásobený symbolem, vždy o symbol dál než minule.
4. Čti průběh jednou za symbol, uprostřed jeho pulzu.

```math
h(t) = \frac{\sin \pi t}{\pi t} \cdot \frac{\cos \pi \alpha t}{1 - (2 \alpha t)^2}
```

Pulz v čase t, počítaném v symbolech, je sinus pí t lomeno pí t krát činitel, který sklonu dává roll-off
α.

## Předpoklady

- symbols je 1 až 64 čísel v rozsahu ±1e6.
- per_symbol je celé číslo od 1 do 16, reach celé číslo od 1 do 8 a rolloff od 0 do 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `per_symbol` | celé číslo | `4` | od 1, do 16 | vzorků od jednoho symbolu k dalšímu, 1 až 16 |
| `reach` | celé číslo | `3` | od 1, do 8 | kolik symbolů pulz trvá na každou stranu, 1 až 8 |
| `rolloff` | číslo | `0.35` | od 0, do 1 | o kolik víc pásma než to nejužší se zabere, 0 až 1 |
| `symbols` | seznam čísel | `[1, -1, -1, 1]` | nejvýše 64 položek | symboly, 1 až 64 čísel v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (at, before, symbol, value) |
| `taps` | seznam čísel |
| `values` | seznam čísel |

## Složitost

**O(k · r · s) pro k symbolů, dosah r symbolů a s vzorků na symbol**

Každý symbol stojí jeden součin na každý vzorek pulzu. Malý rolloff potřebuje dlouhý pulz, aby se udržel ve svém pásmu,
takže úzký kanál se platí prací i přesnějšími hodinami.

## Cíle učení

- Říct, čím musí být pulz v okamžicích ostatních symbolů a proč na jeho zbytku tam nezáleží.
- Vysvětlit, co rolloff stojí a co se za něj koupí.
- Přečíst diagram oka a najít okamžik, ve kterém číst symboly.

## Časté omyly

- Pulzy se překrývají, a silně; na pokoji se nechávají jen v daných okamžicích.
- Uříznutí pulzu v okamžicích neškodí; pouští energii ven z pásma.
- Nulový rolloff není nejlepší jen proto, že je nejužší; malá chyba hodin pak stojí nejvíc.

## Cvičení

- **wrong-slope** · Vynech rolloff z činitele pro sklon, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Symboly se čtou dál dobře, takže samotné okamžiky neřeknou, zda se pásmo dodrželo.
- **check-lies** · Tvrď, že se žádný symbol nevyslal, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping) a spusť požadavek níže,
nejširší sklon se dvěma vzorky na symbol. Pulz je polovina, jedna a polovina, takže na půli cesty mezi dvěma symboly má
průběh jejich průměr. Nastav `rolloff` na 0 a hodnoty mezi se změní, ale ty v okamžicích ne.

```json input
{"symbols":[1,-1,-1,1],"per_symbol":2,"reach":2,"rolloff":1}
```

## Co kontroluje nezávislé orákulum

- `pulse-has-its-spectrum`: pulz je to, co dá součet jeho spektra, rovného a pak klesajícího jako půl vlny kosinu
- `nothing-left-of-line`: když se pulzy všech symbolů zase odečtou, z průběhu nezbude nic
- `symbols-read-back`: v okamžiku každého symbolu nestálo nic, než byl přidán, a pak symbol sám, v krocích i v průběhu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným uspořádaným tělesem, tedy i pro reálná čísla, který pulz sestaví z rolloff a reach podle vzorce skriptu a za každý symbol ho jednou přičte: že pulz je uprostřed jedna a v okamžicích všech ostatních symbolů nic, ať je rolloff jakýkoli; že každý symbol najde svůj okamžik prázdný, potom v něm stojí a na konci tam stojí pořád; že každá hodnota průběhu je součet přes symboly, každý krát pulz na svém místě; že pulz je na obě strany stejný a jaký je při jednom vzorku na symbol a při dvou s nejširším rolloff; že spektrum, které se pro něj obvykle uvádí, dá se svým zrcadlovým obrazem kolem hrany nejužšího pásma jedničku; a že každý referenční případ má uvedený pulz, průběh i kroky. Číslo pí a sinus dostane model zvenčí s vlastnostmi, které potřebuje. Nic nedokazuje, že toto spektrum patří tomuto pulzu, kolik uříznutého pulzu leží mimo pásmo, cokoli mezi okamžiky nebo o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakresli pro každý symbol jeden pulz na průsvitný papír, posuň každý o symbol a ať je třída sečte nejdřív v okamžicích
a potom mezi nimi.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na symbol se vzorkem jeho okamžiku, s tím, co tam stálo předtím a co tam
stojí teď, takže nic nezávisí na barvě. Posuvník kroků prochází symboly šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"per_symbol":4,"reach":3,"rolloff":0.35,"symbols":[1,-1,-1,1]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.raised-cosine-pulse-shaping) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/raised-cosine-pulse-shaping) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/raised-cosine-pulse-shaping?file=algorithms%2Fraised-cosine-pulse-shaping%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"per_symbol":4,"reach":3,"rolloff":0.35,"symbols":[1,-1,-1,1]}' \| just capabilities invoke algoglyph.raised-cosine-pulse-shaping -` |
| HTTP | `POST /capabilities/algoglyph.raised-cosine-pulse-shaping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_raised-cosine-pulse-shaping` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:70cbaa4414952eb73197c4b0a2a33ad43391c98cb8e7b3400d450c93c2ea9ab3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/raised-cosine-pulse-shaping/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:84b65173bf6bfb5bd69d3291676ac76ecf7e2923ea40be4b276552024334a0f5` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
