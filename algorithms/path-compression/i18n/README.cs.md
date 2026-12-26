---
# Derived by `node scripts/i18n.mjs --write` from algorithms/path-compression (i18n/*.md, algorithm.rhai, contract.json), algorithms/path-compression/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: path-compression
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Vážený quick-union s kompresí cest

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/path-compression?file=algorithms%2Fpath-compression%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sleduje, která místa jsou propojená, zatímco spojení přibývají, v lese rodičů, menší strom věší pod větší a
po každém hledání nasměruje každé místo, kterým prošlo, přímo na kořen.

## Proč na tom záleží

Hledání vystoupá po dlouhé cestě ke kořeni a všechno, co vidělo, zapomene. Příští hledání z téhož místa jde
celou cestu znovu. Zapsat do každého místa, co se právě zjistilo, totiž kde je kořen, stojí jeden průchod
navíc a ušetří všechny pozdější.

## Jak to funguje

Hledání stoupá z místa ke kořeni, tedy k místu, které je samo sobě rodičem, a potom projde tutéž cestu
ještě jednou a do každého místa na ní zapíše kořen. Příští hledání z kteréhokoli z nich projde jediný
odkaz. Kořen si pamatuje i to, kolik míst jeho strom má; pod druhý jde strom, který jich má méně, a při
shodě jde strom druhého místa pod strom prvního. `size` drží u každého kořene počet a u jiného místa počet
z doby, kdy bylo kořenem naposledy; `deepest` říká, kolik odkazů pod svým kořenem je nakonec nejhlubší
místo. `accesses` počítá každé čtení i zápis do obou polí, první dva na každé místo na jejich naplnění:
hledání přečte jednu položku na každý odkaz a jednu na kořen, jeho druhý průchod na každý odkaz jednu
přečte a jednu zapíše a sjednocení přečte dvě velikosti a zapíše rodiče a velikost. Každý řádek `steps` je
jedno spojení: kolik odkazů obě hledání prošla, který kořen zůstal, který šel pod něj (−1, když už spojené
byly), kolik komponent zbývá a kolik přístupů to stálo.

### Krok za krokem

1. Vystoupejte z místa ke kořeni.
2. Projděte tutéž cestu ještě jednou a z kořene udělejte rodiče každého místa, kterým jdete.
3. Obojí proveďte pro obě místa spojení.
4. Liší-li se kořeny, pověste strom s méně místy pod druhý a velikosti sečtěte.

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

**O(m α(n)) přístupů k poli na m operací**

Jedno hledání může pořád vystoupat po lg n odkazech. Za celý běh ale drahá hledání zaplatí ta levná po nich
a průměr vyjde na číslo, které pro žádný vstup, jaký se vejde do počítače, nepřekročí čtyři.

## Cíle učení

- Narovnat každou cestu, kterou hledání projde, aby pozdější hledání z těchto míst udělala jediný krok.
- Přečíst amortizovanou mez vážení s kompresí: α(n), v praxi nejvýš čtyři.

## Časté omyly

- Komprese dělá hledání levnějším; to, které ji provádí, stojí na každý odkaz trojnásobek a vydělají až ta pozdější.
- Po jednom hledání je celý strom plochý; stěhují se jen místa, kterými prošlo, a ostatní zůstanou stejně hluboko nebo vystoupí s nimi.
- Nasměrovat místa na kořen změní, kdo je s kým propojený; každé místo si nechá kořen, který mělo.

## Cvičení

- **large-under-small** · Otočte porovnání, aby šel větší strom pod menší, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Samotná komprese tento les nezachrání; proč ne?
- **write-the-parent-back** · Nechte druhý průchod zapsat každému místu rodiče, kterého mělo. Množiny i velikosti zůstanou správné; které cesty jsou delší, než mají být?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/path-compression?lang=cs) a spusťte
níže uvedený požadavek: místo 3 je dva odkazy hluboko. Přidejte spojení `[3,3]`, které nic nespojí. Jeho
první hledání projde dva odkazy, druhé už jen jeden a potom není žádné místo hlouběji než jeden odkaz.

```json input
{"sites":4,"pairs":[[0,1],[2,3],[0,2]]}
```

## Co kontroluje nezávislé orákulum

- `one-root-exactly-when-connected`: dvě místa stojí pod jedním kořenem právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou spočítány správně
- `sizes-counted-no-way-past-lg`: každý kořen drží počet míst svého stromu a žádná cesta není delší než lg tohoto počtu
- `path-compression-replays`: každé hledání nasměruje všechna místa, kterými prošlo, na kořen, každé sjednocení pověsí strom s méně místy pod druhý a započte se každé čtení i zápis

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že nasměrovat místo, nebo každé místo cesty, přímo na jeho kořen nechá každé místo pod
kořenem, který mělo, a žádné hledání neprodlouží, a formuluje rodiče každého referenčního případu; nic
nedokazuje amortizovanou mez ani to, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Zeptejte se, k čemu je tu spojení místa se sebou samým: je to hledání a nic jiného. První rozbité cvičení
ukazuje, že komprese vážení nenahradí. Druhé zapisuje zpátky, co přečetlo, což stojí stejně a nikomu
nepomůže.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.path-compression) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/path-compression) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/path-compression?file=algorithms%2Fpath-compression%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.path-compression -` |
| HTTP | `POST /capabilities/algoglyph.path-compression/invoke` (`just capabilities http`) |
| MCP | `algoglyph_path-compression` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:a1d21d4ff80eb4042ddd4166dc748a841cb16154a9ff9882c2698bc39a63419b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/path-compression/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:de67f9ce033c41718849456751662ef38e05a52423a6904d1046b03cbf83587d` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
