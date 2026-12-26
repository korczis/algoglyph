---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quick-union (i18n/*.md, algorithm.rhai, contract.json), algorithms/quick-union/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quick-union
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Quick-union

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/quick-union?file=algorithms%2Fquick-union%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sleduje, která místa jsou propojená, zatímco spojení přibývají, a každému místu pamatuje jednoho rodiče:
hledání stoupá ke kořeni jeho stromu a sjednocení pověsí jeden kořen pod druhý.

## Proč na tom záleží

Přeznačit kvůli každému spojení celou množinu je spousta psaní. Co kdyby si místo pamatovalo jen jedno
další místo své množiny a to zase jiné, až k jednomu, které zastupuje všechna? Spojit dvě množiny je pak
jediná poznámka: tohle teď patří pod tamto.

## Jak to funguje

Místo, které je samo sobě rodičem, je kořen, a dvě místa jsou propojená právě tehdy, když výstup z obou
skončí u téhož kořene. Kořen prvního místa se vždy pověsí pod kořen druhého, ať stromy vypadají jakkoli,
takže nešťastné pořadí spojení postaví jednu dlouhou cestu; `deepest` říká, kolik odkazů pod svým kořenem
je nakonec nejhlubší místo. `accesses` počítá každé čtení i zápis do pole, prvních `sites` z nich na jeho
naplnění: hledání přečte jednu položku na každý odkaz a jednu na kořen, sjednocení jednu zapíše. Každý
řádek `steps` je jedno spojení: kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1,
když už spojené byly), kolik komponent zbývá a kolik přístupů to stálo.

### Krok za krokem

1. Ať je každé místo samo sobě rodičem.
2. U každého spojení vystoupejte z obou míst, rodič po rodiči, k místu, které je samo sobě rodičem, tedy ke kořeni.
3. Skončí-li oba výstupy u jednoho kořene, místa už propojená jsou.
4. Jinak udělejte z druhého kořene rodiče prvního a vezměte další spojení.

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
| `steps` | seznam záznamů (accesses, first, left, links, root, second, under) |

## Složitost

**úměrně výšce stromu na hledání, v nejhorším případě n**

Sjednocení zapisuje jednou, ale jeho dvě hledání stoupají. Jak daleko, je jen věc štěstí: při nešťastném
pořadí spojení je les jedna dlouhá cesta a hledání z jejího konce projde všechna místa.

## Cíle učení

- Zlevnit sjednocení tím, že se jeden kořen pověsí pod druhý.
- Vidět, proč stromy nic nedrží nízké: řetězový vstup promění les v jedinou cestu.

## Časté omyly

- Pod druhé místo jde to jmenované; jde tam jeho kořen, jinak se zbytek jeho stromu odřízne.
- Sjednocení stojí jeden zápis, takže metoda je levná; obě hledání před ním stoupají po stromech a ty nic nedrží nízké.
- Hluboký strom znamená, že se plýtvalo spojeními; řetěz nemá žádné navíc, a přesto je hluboký, jak jen to jde.

## Cvičení

- **move-the-site-alone** · Pověste pod druhý kořen jmenované místo místo jeho kořene, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které místo se odřízne?
- **under-the-site** · Pověste první kořen pod místo, které bylo jmenováno jako druhé, a ne pod jeho kořen. Vše zůstane propojené; co naroste?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/quick-union?lang=cs) a spusťte níže
uvedený požadavek. Les je jedna cesta hluboká tři odkazy. Přidejte na konec spojení `[0,3]`: nic nespojí a
jeho hledání z místa 0 vystoupá po všech třech odkazech.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `one-root-exactly-when-connected`: dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou spočítány správně
- `deepest-way-walked`: deepest je nejdelší cesta z místa nahoru k jeho kořeni
- `quick-union-replays`: každé spojení pověsí kořen prvního místa pod kořen druhého a započte se každé čtení i zápis do pole

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že pověšení jednoho kořene pod druhý přesune právě místa jeho stromu, o jeden odkaz dál od
nového kořene, takže dvě místa mají společný kořen, když ho měla dřív nebo když stála ve dvou spojených
stromech, a že řetěz spojení udělá ze všech míst jednu cestu, a formuluje rodiče každého referenčního
případu; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Ať každý ukáže na jiného člověka své skupiny, a na sebe, pokud ji vede. Spojit dvě skupiny pak znamená, že
jeden vedoucí ukáže na druhého. V prvním rozbitém cvičení ukáže ten, kdo byl vyvolán, a ne vedoucí, a část
skupiny se ztratí. Ve druhém se ukazuje na vyvolaného místo na jeho vedoucího; neztratí se nikdo a cesty se
prodlouží.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-union) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/quick-union) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/quick-union?file=algorithms%2Fquick-union%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-union -` |
| HTTP | `POST /capabilities/algoglyph.quick-union/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quick-union` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:99f67f80294e3500327317e048b27690893904c9c47b8adc17a20d917b818b21` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/quick-union/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:4092fda68c8e34294a1551bc2a9abc1477e6a418150f5dd85ceb6ff1aa0d8523` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
