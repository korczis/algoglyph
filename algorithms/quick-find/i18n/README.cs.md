---
# Derived by `node scripts/i18n.mjs --write` from algorithms/quick-find (i18n/*.md, algorithm.rhai, contract.json), algorithms/quick-find/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: quick-find
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Quick-find

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/quick-find?file=algorithms%2Fquick-find%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Sleduje, která místa jsou propojená, zatímco spojení přibývají, a každému místu dává jedno id: dvě místa
jsou propojená právě tehdy, když nesou stejné.

## Proč na tom záleží

Jsou tyto dva počítače v jedné síti, tito dva lidé příbuzní, tyto dva body součástí jedné skvrny? Otázka se
vrací stále znovu, zatímco přibývají nová spojení. Nejjednodušší odpovědí je štítek na každém místě: stejné
štítky, propojeno. Ptát se pak nestojí nic; stojí to udržovat štítky správné.

## Jak to funguje

Hledání je jeden pohled do pole. Sjednocení dvou množin přečte celé pole a každému místu s id prvního místa
dá id druhého, takže `id` vždy pojmenovává množinu jedním z jejích vlastních míst. `accesses` počítá každé
čtení i zápis do pole, prvních `sites` z nich na jeho naplnění: dvě čtení na každé spojení a při sjednocení
jedno čtení na každé místo a jeden zápis na každé místo, které se stěhuje. Každý řádek `steps` je jedno
spojení: id, které zůstalo, id, které zaniklo (−1, když už místa propojená byla), kolik míst se
přestěhovalo, kolik komponent zbývá a kolik přístupů to stálo.

### Krok za krokem

1. Dejte každému místu vlastní id.
2. U každého spojení přečtěte id obou míst. Jsou-li stejná, místa už propojená jsou a nic se nemění.
3. Jinak projděte úplně všechna místa a každému, které nese první id, dejte druhé.
4. Vezměte další spojení.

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
| `id` | seznam celých čísel |
| `sites` | celé číslo |
| `steps` | seznam záznamů (accesses, first, left, moved, root, second, under) |

## Složitost

**jeden přístup k poli na hledání, n na sjednocení: pro n sjednocení kvadraticky**

Otázka je jeden pohled do pole, ať je míst kolik chce. Každé sjednocení dvou množin přečte pole od začátku
do konce, takže spojit n míst v jedno trvá asi n² kroků: desetkrát víc míst, stokrát víc práce.

## Cíle učení

- Odpovídat na dotazy, zda jsou místa propojená, jedním pohledem do pole a vidět, co za to stojí sjednocení.

## Časté omyly

- Hledání musí jít po odkazech; tady je odpovědí samo id a stačí jediný pohled.
- Stačí přepsat id toho jednoho jmenovaného místa; přestěhovat se musí každé, které ho nese, jinak se množina rozpadne.
- Levné hledání dělá levným celek; každé sjednocení přečte všechna místa, ať jsou obě množiny sebemenší.

## Cvičení

- **move-one-site** · Dejte nové id jen místu, které bylo jmenováno, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které místo zůstane pozadu?
- **forget-the-reading** · Počítejte jen místa, která se stěhují, a ne ta, na která se výpočet podíval. Množiny zůstanou správné; co v účtu chybí?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/quick-find?lang=cs) a spusťte níže
uvedený požadavek. Tři spojení přestěhují jedno, dvě a tři místa, protože se přepisuje vždy první množina.
Otočte každé spojení a pokaždé se přestěhuje jen jedno místo; čtení zůstanou.

```json input
{"sites":4,"pairs":[[0,1],[1,2],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `one-id-exactly-when-connected`: dvě místa nesou stejné id právě tehdy, když od jednoho k druhému vede řetěz spojení, a komponenty jsou spočítány správně
- `quick-find-replays`: každé spojení dá celé množině prvního místa id druhého a započte se každé čtení i zápis do pole

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro libovolný seznam spojení dokazuje, že dvě místa nesou stejné id právě tehdy, když je spojuje řetěz
spojení, a že každé id jmenuje místo své vlastní množiny, a formuluje id každého referenčního případu; nic
nedokazuje počet přístupů k poli ani to, že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Rozdejte barevné kartičky, každému jinou barvu, a nechte třídu spojení provádět: všichni s první barvou se
převléknou. První rozbité cvičení přebarví jen toho, kdo byl vyvolán. Druhé má správnou odpověď a špatný
účet, což odhalí jedině počítání práce.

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
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.quick-find) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/quick-find) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/quick-find?file=algorithms%2Fquick-find%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pairs":[[4,3],[3,8],[6,5],[9,4],[2,1],[8,9],[5,0],[7,2],[6,1],[1,0],[6,7]],"sites":10}' \| just capabilities invoke algoglyph.quick-find -` |
| HTTP | `POST /capabilities/algoglyph.quick-find/invoke` (`just capabilities http`) |
| MCP | `algoglyph_quick-find` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:18a03ab223898e699b4c0b53570d0e68786df88f639fedfe33f19175f85e66dd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/quick-find/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c99310359e3df169eddf5b8d4d3e1d3735e49cb0e8683644213b29c760abe372` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
