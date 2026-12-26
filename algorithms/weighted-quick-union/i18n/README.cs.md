---
# Derived by `node scripts/i18n.mjs --write` from algorithms/weighted-quick-union (i18n/*.md, algorithm.rhai, contract.json), algorithms/weighted-quick-union/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: weighted-quick-union
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Vážený quick-union

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?file=algorithms%2Fweighted-quick-union%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů a menší strom vždy pověsí pod
kořen většího.

## Proč na tom záleží

Spojit dva stromy je jedna poznámka, ale špatná volba, kdo půjde pod koho, dělá dlouhé cesty. Lékem je
jediné číslo u každého kořene: kolik míst pod ním stojí. Pod druhý jde menší strom a už to samo drží každou
cestu krátkou, ať jsou spojení jakákoli.

## Jak to funguje

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem. Kořen si pamatuje i to, kolik
míst jeho strom má; pod druhý jde strom, který jich má méně, a při shodě jde strom druhého místa pod strom
prvního. Místo klesne o úroveň, jen když se jeho strom alespoň zdvojnásobí, takže žádné není víc než lg n
odkazů pod svým kořenem; `deepest` říká, jak hluboko je nakonec nejhlubší. `size` drží u každého kořene
počet a u jiného místa počet z doby, kdy bylo kořenem naposledy. `accesses` počítá každé čtení i zápis do
obou polí, první dva na každé místo na jejich naplnění: hledání přečte jednu položku na každý odkaz a jednu
na kořen, sjednocení přečte dvě velikosti a zapíše rodiče a velikost. Každý řádek `steps` je jedno spojení:
kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené byly), kolik
komponent zbývá a kolik přístupů to stálo.

### Krok za krokem

1. Ať je každé místo samo sobě rodičem a má velikost jedna.
2. U každého spojení vystoupejte z obou míst ke kořenům.
3. Liší-li se, porovnejte jejich velikosti a kořen menšího stromu pověste pod druhý; při shodě druhý pod první.
4. K velikosti kořene, který zůstal, přičtěte tu menší.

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
| `sites` | celé číslo |
| `size` | seznam celých čísel |
| `steps` | seznam záznamů (accesses, first, left, links, root, second, under) |

## Složitost

**nejvýš lg n odkazů na hledání**

Když místo klesne o úroveň, jeho strom se alespoň zdvojnásobil, a to se může stát jen lg n krát. Z tisíce
míst je každé nejvýš devět odkazů hluboko, z milionu nejvýš devatenáct.

## Cíle učení

- Omezit výšku každého stromu tím, že se menší strom věší pod větší.
- Sledovat argument: místo klesne o úroveň, jen když se jeho strom alespoň zdvojnásobí.

## Časté omyly

- Nahoře musí zůstat hlubší strom; na udržení každé cesty do lg n stačí porovnávat počty míst.
- Vážení dělá každý strom plochým; stejné stromy spojované stále znovu přesto pokaždé o úroveň vyrostou.
- Velikosti se musí udržovat u každého místa; na velikost se nikdo neptá než kořene.

## Cvičení

- **large-under-small** · Otočte porovnání, aby šel větší strom pod menší, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Jak hluboko je teď nejhlubší ze čtyř míst?
- **count-one-site** · K velikosti kořene, který zůstal, přičtěte jedničku, ať pod něj přišlo míst kolikkoli. Které pozdější sjednocení by se teď rozhodlo špatně?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?lang=cs) a
spusťte níže uvedený požadavek. Tentýž řetěz, ze kterého quick-union udělá cestu hlubokou tři odkazy, tu
zůstane hluboký jediný odkaz. Nejhlubší strom ze čtyř míst dostanete, když spojíte 0 s 1, 2 s 3 a potom 0 s
2.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `one-root-exactly-when-connected`: dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou spočítány správně
- `sizes-counted-and-ways-within-lg`: každý kořen drží počet míst svého stromu a žádné místo není pod ním hlouběji než lg tohoto počtu
- `weighted-quick-union-replays`: každé spojení pověsí strom s méně místy pod druhý, při shodě druhý pod první, a započte se každé čtení i zápis

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že strom postavený věšením stromu s méně místy pod druhý má při hloubce h odkazů alespoň 2^h
míst, takže žádné místo není hlouběji než ⌊lg n⌋, a že spojování stejných stromů této meze dosáhne, a
formuluje rodiče každého referenčního případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Zeptejte se, jak se místo může ocitnout deset odkazů hluboko: jeho strom desetkrát šel pod jiný, alespoň
stejně velký. První rozbité cvičení porovnání otočí a dlouhou cestu postaví znovu. Druhé drží špatné
velikosti, takže se škoda ukáže až v pozdějším sjednocení, a ne v tomto.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.weighted-quick-union) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/weighted-quick-union) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/weighted-quick-union?file=algorithms%2Fweighted-quick-union%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.weighted-quick-union -` |
| HTTP | `POST /capabilities/algoglyph.weighted-quick-union/invoke` (`just capabilities http`) |
| MCP | `algoglyph_weighted-quick-union` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:7583302264e91dc505ff386f2bfc343456590f468c35a08b3cd8720150c61321` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/weighted-quick-union/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:ac40dfa75a4b65a9b4b257c1daf0e0b2274066e1cb2e00f41b07759524349e06` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
