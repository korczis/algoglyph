---
# Derived by `node scripts/i18n.mjs --write` from algorithms/union-find-entity-merge (i18n/*.md, algorithm.rhai, contract.json), algorithms/union-find-entity-merge/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: union-find-entity-merge
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Slučování duplicit pomocí union-find

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?file=algorithms%2Funion-find-entity-merge%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Přiřadí nepřesné záznamy skutečným entitám: bere kandidátní dvojice od nejpodobnější, dvojici s
podobností alespoň na prahu považuje za shodu a každá shoda spojí shluky obou svých záznamů.

## Proč na tom záleží

Stejná firma je ve třech rejstřících zapsaná třemi způsoby. Než se dá cokoli sečíst nebo porovnat,
musí se ze záznamů o jedné věci stát jeden. Porovnání názvů dá dvojice, které vypadají podobně; tento
algoritmus z nich udělá skupiny a tam, kde je známá pravda, změří, jak dobré jsou.

## Jak to funguje

`pairs` uvádí oba záznamy každé kandidátní dvojice a `similarity` ve stejném pořadí jejich podobnost;
stejně podobné dvojice se berou v pořadí, v jakém jsou zapsány. Shluky udržuje vážené rychlé
sjednocování s kompresí cest: menší shluk se připojí k většímu a při shodě velikostí shluk druhého
záznamu k prvnímu. `comp` označuje shluk každého záznamu záznamem v jeho kořeni, `resolved` je počet
shluků, `matches` počet dvojic alespoň na prahu a `merges` uvádí shody, které spojily dva shluky,
jejich pořadím v `pairs` a v pořadí, v jakém se braly; každá jiná shoda už ležela uvnitř jednoho
shluku. `entities` říká, které entitě každý záznam opravdu patří. Z dvojic záznamů se jich `together`
ocitlo v jednom shluku, `alike` má opravdu společnou entitu a pro `both` platí obojí: přesnost
`precision` je both / together a úplnost `recall` both / alike, obě rovny 1, kdyby se mělo dělit
nulou. `steps` říká, co se stalo s každou dvojicí v pořadí, v jakém se braly, a kolik shluků po ní
zbylo.

### Krok za krokem

1. Seřaďte kandidátní dvojice od nejpodobnější, stejně podobné v zapsaném pořadí.
2. Vezměte další dvojici. Je-li pod prahem, není to shoda a nic se neděje.
3. Jinak najděte shluky obou záznamů. Jsou-li stejné, shoda neříká nic nového.
4. Liší-li se, spojte je, menší do většího, a dvojici zapište jako sloučení.
5. Nakonec je každý shluk jednou entitou; spočítejte dvojice záznamů spojené správně a chybně.

Každé sloučení sníží počet shluků o jeden, takže z n záznamů po k sloučeních zbude n − k entit.

## Předpoklady

- entities obsahuje 1 až 200 celých čísel, pairs nejvýše 4 000 dvojic různých záznamů, similarity jedno číslo od 0 do 1 pro každou dvojici a threshold je číslo od 0 do 1; dvě čísla bližší než 2^-52 se berou jako stejná.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `entities` | seznam celých čísel | `[0, 1, 2, 3, … 14 položek]` | nejvýše 200 položek | skutečná entita každého záznamu; záznamy jsou 0 až n − 1 |
| `pairs` | [array] | `[[0,5], [0,6], [0,7], [0,9], … 20 položek]` | nejvýše 4000 položek | kandidátní dvojice [záznam, záznam] |
| `similarity` | seznam čísel | `[0.55, 0.55, 0.5, 0.75, … 20 položek]` | nejvýše 4000 položek | podobnost obou záznamů každé dvojice, od 0 do 1 |
| `threshold` | číslo | `0.45` | od 0, do 1 | dvojice s alespoň touto podobností je shoda |

## Výstup

| Pole | Typ |
|---|---|
| `alike` | celé číslo |
| `both` | celé číslo |
| `comp` | seznam celých čísel |
| `matches` | celé číslo |
| `merges` | seznam celých čísel |
| `precision` | číslo |
| `recall` | číslo |
| `resolved` | celé číslo |
| `scans` | celé číslo |
| `steps` | seznam záznamů (clusters, first, outcome, pair, second) |
| `together` | celé číslo |

## Složitost

**O(m log m) na seřazení m kandidátních dvojic, potom téměř konstantní čas na sjednocení**

Nejdražší je seřazení dvojic. Každá potom potřebuje dvě hledání kořene a díky vážení s kompresí cest
stojí téměř konstantní čas. Hodnocení porovnává každý záznam s každým, tedy n(n − 1)/2 dvojic, což pro
200 záznamů stačí, ale u celého rejstříku by se muselo počítat z velikostí skupin.

## Cíle učení

- Brát kandidátní dvojice od nejpodobnější, přičemž shoda alespoň na prahu znamená sjednocení.
- Číst komponenty jako rozpoznané entity.
- Vidět, že nižší práh zvyšuje úplnost a obvykle snižuje přesnost, protože nepřesná jména řetězí entity dohromady.

## Časté omyly

- Dva záznamy v jednom shluku jsou si podobné; spojuje je ale řetěz shod a jeho konce nemusí mít nic společného.
- Pořadí dvojic rozhoduje, kdo skončí pohromadě; rozhoduje jen o tom, které shody se počítají jako sloučení, shluky jsou v každém pořadí stejné.
- Přesnost 1 znamená, že se našly všechny duplicity; říká jen, že se nic nespojilo chybně, a co se přehlédlo, ukazuje úplnost.

## Cvičení

- **miss-the-threshold** · Odmítněte dvojici, která je podobná přesně na prahu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí.
- **take-pairs-as-listed** · Berte dvojice v zapsaném pořadí místo podle podobnosti. Shluky zůstanou správné; které vlastnosti si toho všimnou?
- **check-lies** · Znovu vynechaná dvojice na prahu, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?lang=cs) a
spusťte níže uvedený požadavek. Záznam 1 se podobá záznamu 0, své skutečné dvojici, i cizímu záznamu 2.
Při prahu 0,45 skončí všechny tři v jednom shluku a `precision` je třetina. Zvyšte práh na 0,6: cizí
záznam odpadne a obě hodnoty jsou 1.

```json input
{"entities":[0,0,1],"pairs":[[0,1],[1,2],[0,2]],"similarity":[0.9,0.5,0.1],"threshold":0.45}
```

## Co kontroluje nezávislé orákulum

- `clusters-are-the-pieces`: dva záznamy mají společný shluk právě tehdy, když je spojuje řetěz shod, a shluk je pojmenovaný jedním ze svých záznamů
- `merges-most-similar-first`: sloučení jsou shody, které spojily dva shluky, brané od nejpodobnější
- `matches-and-scores-counted`: počet shod, dvojice záznamů v základu přesnosti a úplnosti i obě hodnoty odpovídají počítání po jednotlivých dvojicích
- `merge-trace-replays`: každá dvojice je uvedena jednou, od nejpodobnější, s tím, co se s ní stalo a kolik shluků zbylo

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že postupné spojování shluků podle shod spojí v jakémkoli pořadí přesně ty záznamy,
které propojuje řetěz shod, a počet shluků každého referenčního případu formuluje jako větu podle
seznamu jeho shod; výběr shod podle podobnosti, pořadí sloučení ani hodnocení v jeho větách nejsou a
nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nejdřív se zeptejte, co je horší: dva lidé sloučení do jednoho, nebo jeden člověk vedený dvakrát.
Odpověď určuje práh. První rozbité cvičení vynechá dvojice přesně na prahu, což je běžné přehlédnutí.
Druhé bere dvojice v zapsaném pořadí, a přesto najde správné shluky, takže ukazuje, o čem pořadí
nerozhoduje. Lean to pro svůj model dokazuje: shody dají v jakémkoli pořadí stejné shluky.

## Přístupnost

Stopa je tabulka s jedním řádkem pro každou dvojici: oba záznamy, výsledek slovy a počet zbylých
shluků. Nic se nesděluje jen barvou. Tabule u malých vstupů označuje záznamy jmény a shluky, přesnost i
úplnost uvádí textem. Práh i kroky jsou jezdce ovladatelné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"entities":[0,1,2,3,4,0,0,0,2,0,3,4,0,2],"pairs":[[0,5],[0,6],[0,7],[0,9],[0,12],[2,8],[2,13],[3,10],[4,11],[5,6],[5,7],[5,9],[5,12],[6,7],[6,9],[6,12],[7,9],[7,12],[8,13],[9,12]],"similarity":[0.55,0.55,0.5,0.75,0.5,1,0.27,0.38,0.67,1,0.31,0.43,0.21,0.31,0.43,0.21,0.4,0.38,0.27,0.4],"threshold":0.45}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-find-entity-merge) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/union-find-entity-merge) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/union-find-entity-merge?file=algorithms%2Funion-find-entity-merge%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"entities":[0,1,2,3,4,0,0,0,2,0,3,4,0,2],"pairs":[[0,5],[0,6],[0,7],[0,9],[0,12],[2,8],[2,13],[3,10],[4,11],[5,6],[5,7],[5,9],[5,12],[6,7],[6,9],[6,12],[7,9],[7,12],[8,13],[9,12]],"similarity":[0.55,0.55,0.5,0.75,0.5,1,0.27,0.38,0.67,1,0.31,0.43,0.21,0.31,0.43,0.21,0.4,0.38,0.27,0.4],"threshold":0.45}' \| just capabilities invoke algoglyph.union-find-entity-merge -` |
| HTTP | `POST /capabilities/algoglyph.union-find-entity-merge/invoke` (`just capabilities http`) |
| MCP | `algoglyph_union-find-entity-merge` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:76206fac3ab51dd565bbafd16426a2ef35d139c0938c59eff89fd336713061db` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/union-find-entity-merge/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:07eeef8575cd8999a925b2f23f76343a3e43a53caf2be3144b575007c0fa9147` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
