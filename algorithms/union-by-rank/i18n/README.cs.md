---
# Derived by `node scripts/i18n.mjs --write` from algorithms/union-by-rank (i18n/*.md, algorithm.rhai, contract.json), algorithms/union-by-rank/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: union-by-rank
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Sjednocení podle ranku

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/union-by-rank?file=algorithms%2Funion-by-rank%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů a kořen s nižším rankem vždy
pověsí pod druhý.

## Proč na tom záleží

Aby cesty v lese zůstaly krátké, stačí vědět, který ze dvou stromů je hlubší. To je menší číslo než počet
míst stromu a mění se mnohem méně často: nový strom je hlubší, jen když se potkají dva stejně hluboké.

## Jak to funguje

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem. Každý kořen nese rank, na
začátku 0. Pod druhý jde kořen s nižším rankem a nic dalšího se nemění; při shodě jde kořen druhého místa
pod kořen prvního a jeho rank o jedna vzroste. Kořen s rankem r stojí nad alespoň 2^r místy, takže žádný
rank nepřekročí lg n. Hledání tu odkazy nemění, takže rank kořene je přesně hloubka jeho stromu a `deepest`
je největší z nich; tabule umí cesty i komprimovat a rank pak hloubku jen omezuje shora. `rank` drží rank
každého kořene a u jiného místa rank z doby, kdy bylo kořenem naposledy. `accesses` počítá každé čtení i
zápis do obou polí, první dva na každé místo na jejich naplnění. Každý řádek `steps` je jedno spojení:
kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené byly), kolik
komponent zbývá a kolik přístupů to stálo.

### Krok za krokem

1. Ať je každé místo samo sobě rodičem a má rank nula.
2. U každého spojení vystoupejte z obou míst ke kořenům.
3. Liší-li se, pověste ten s nižším rankem pod druhý. Nic dalšího se nemění.
4. Při shodě pověste druhý pod první a rank prvního zvyšte o jedna.

## Předpoklady

- sites je celé číslo od 1 do 300 a pairs je seznam nejvýš 3 000 spojení [místo, místo] s oběma místy od 0 do sites − 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `pairs` | [array] | `[[4,3], [3,8], [6,5], [9,4], … 11 položek]` | nejvýše 3000 položek | spojení [místo, místo], prováděná v tomto pořadí |
| `sites` | celé číslo | `10` | od 1, do 300 | místa jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `accesses` | celé číslo |
| `components` | celé číslo |
| `deepest` | celé číslo |
| `parent` | seznam celých čísel |
| `rank` | seznam celých čísel |
| `sites` | celé číslo |
| `steps` | seznam záznamů (accesses, first, left, links, root, second, under) |

## Složitost

**nejvýš ⌊lg n⌋ odkazů na hledání**

Kořen s rankem r vyhrál shodu r krát a každá shoda zdvojnásobila nejmenší počet míst, nad nimiž může stát.
Žádný rank tak nepřekročí lg n: na každý rank nad čtyřmi miliardami míst stačí šest bitů, zatímco velikost
jich potřebuje dvaatřicet.

## Cíle učení

- Spojit dva stromy podle ranku a říct, který kořen přežije a kdy rank vzroste.
- Sledovat argument: kořen s rankem r má pod sebou alespoň 2^r míst, takže žádný rank nepřekročí lg n.
- Postavit nejhorší případ, vyvážené párování, a přečíst jeho výšku z tabule.

## Časté omyly

- Rank počítá místa stromu; počítá, kolik shod jeho kořen vyhrál, a to je hloubka stromu, dokud hledání nic nemění.
- Rank kořene, který zůstal, vždy roste; roste jen při shodě, protože nižší strom se pod něj vejde, aniž ho prohloubí.
- Ranky se musí udržovat i pod kořeny; místa, které šlo pod jiné, se na rank už nikdo nezeptá.

## Cvičení

- **high-under-low** · Otočte porovnání, aby pod druhý šel kořen s vyšším rankem, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Co teď rank o svém stromu říká?
- **never-promote** · Nechte při shodě rank, jaký je. Proč teď každé sjednocení vypadá jako shoda?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/union-by-rank?lang=cs) a spusťte níže
uvedený požadavek. Tři shody udělají rank 2 a les hluboký dva odkazy. Přidejte páté místo a spojení
`[0,4]`: rank zůstane, protože jediné místo se pod kořen vejde, aniž strom prohloubí.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## Co kontroluje nezávislé orákulum

- `one-root-exactly-when-connected`: dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou spočítány správně
- `rank-is-the-depth-within-lg`: rank každého kořene je hloubka jeho stromu a nejvýš lg počtu míst, nad nimiž stojí
- `union-by-rank-replays`: každé spojení pověsí kořen s nižším rankem pod druhý, shoda zvýší rank prvního kořene o jedna a započte se každé čtení i zápis

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že dokud hledání nic nemění, je rank kořene hloubkou jeho stromu, že kořen s rankem r stojí
nad alespoň 2^r místy, takže žádný rank nepřekročí ⌊lg n⌋, a že samé shody této meze dosáhnou, a formuluje
rodiče a ranky každého referenčního případu; nic nedokazuje, co s hloubkami udělá komprese cest, ani že
algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Porovnejte ho na stejných spojeních s váženou verzí: lesy se často shodují, ale čísla u kořenů nikdy
neznamenají totéž. První rozbité cvičení porovnání otočí. Druhé žádný kořen nepovýší, takže každé
sjednocení vypadá jako shoda a les nic nedrží nízký.

## Přístupnost

Stopa je tabulka s jedním řádkem na spojení a kořeny i počty uvádí čísly. Žádnou množinu neodlišuje jen
barva. Tabule uvádí počet komponent, výšku i přístupy k poli v textu a její nabídka a jezdce fungují z
klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.union-by-rank) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/union-by-rank) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/union-by-rank?file=algorithms%2Funion-by-rank%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.union-by-rank -` |
| HTTP | `POST /capabilities/algoglyph.union-by-rank/invoke` (`just capabilities http`) |
| MCP | `algoglyph_union-by-rank` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:fd484c74c64fdcb9271d2c7138f0bebadee2d0ae60383bf271ceef493eb794e7` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/union-by-rank/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5298ac2e36ce1408a1c26486e342b5a9d8b9457f95687d85bc40e92733aae7f7` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
