---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bellman-ford (i18n/*.md, algorithm.rhai, contract.json), algorithms/bellman-ford/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bellman-ford
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bellmanův–Fordův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bellman-ford?file=algorithms%2Fbellman-ford%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejkratší vzdálenosti z jednoho zdroje v orientovaném grafu, jehož hrany mohou mít zápornou váhu:
v kolech uvolňuje každou hranu vedoucí z dosaženého vrcholu, tedy sníží vzdálenost jejího konce všude,
kde hrana nabízí kratší cestu, dokud některé kolo nezmění nic.

## Proč na tom záleží

Směnárník převádí peníze řetězem kurzů, hybridní auto se z kopce dobíjí, směrovač zná vzdálenosti jen
z doslechu od sousedů. V prvních dvou případech může krok stát méně než nic a Dijkstrova metoda, která se
k hotovému vrcholu nevrací, pak odpovídá špatně. Bellman a Ford v padesátých letech popsali trpělivou
cestu: procházet všechny hrany znovu a znovu, dokud se něco zlepšuje.

## Jak to funguje

Po kole k má konečnou vzdálenost každý vrchol, jehož nejkratší cesta má nejvýš k hran. Není-li dosažitelný
záporný cyklus, stačí tedy vždy V − 1 kol a kola skončí dřív prvním, které nic nezmění. V-té kolo, které
ještě některou vzdálenost sníží, prozradí záporný cyklus; najde se chůzí po rodičovských hranách zpět od
vrcholu, který toto kolo snížilo naposled, a `cycle` ho uvádí v pořadí hran. Každý řádek `by_round` je
jedno kolo: uvolněné hrany, poprvé dosažené vrcholy a celkový pokles vzdáleností, které už byly konečné.
`dist` je null tam, kam se ze zdroje nedá dojít; `parent` je vrchol, ze kterého vzdálenost pochází, −1
u zdroje a u nedosažených.

### Krok za krokem

1. Zdroji dejte vzdálenost 0 a ostatní nechte bez ní.
2. Projděte všechny hrany v daném pořadí. U každé, jejíž začátek má vzdálenost, zjistěte, zda se přes ni dá na její konec dojít levněji.
3. Pokud ano, snižte vzdálenost konce a jako rodiče si zapište začátek.
4. Když celé kolo nezmění nic, skončete: vzdálenosti jsou konečné.
5. Pokud V-té kolo stále něco mění, zdroj dosáhne na záporný cyklus. Najdete ho chůzí po rodičích zpět od naposled změněného vrcholu.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

Hrana z u do v s váhou w sníží vzdálenost svého konce, když je cesta přes ni levnější.

## Předpoklady

- vertices je celé číslo od 1 do 100; edges je seznam nejvýš 2 000 celočíselných trojic [odkud, kam, váha] s oběma konci od 0 do vertices − 1 a s |váhou| ≤ 1 000 000; a source je jeden z vrcholů.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[4,5,35], [5,4,35], [4,7,37], [5,7,28], … 15 položek]` | nejvýše 2000 položek | orientované hrany [odkud, kam, váha], \|váha\| ≤ 1 000 000 |
| `source` | celé číslo | `0` | od 0, do 99 | vrchol, od kterého se vzdálenosti měří |
| `vertices` | celé číslo | `8` | od 1, do 100 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `by_round` | seznam záznamů (decrease, reached, relaxed, round) |
| `cycle` | seznam celých čísel |
| `decrease_by_round` | seznam celých čísel |
| `dist` | seznam celých čísel |
| `edge_checks` | celé číslo |
| `parent` | seznam celých čísel |
| `reached` | celé číslo |
| `relaxations` | celé číslo |
| `rounds` | celé číslo |
| `status` | text |

## Složitost

**O(VE)**

Každé kolo se podívá nejvýš na E hran a kol je nejvýš V, takže dvojnásobný graf je v nejhorším případě
čtyřikrát pomalejší. O tom, jak blízko se k tomu dostanete, rozhoduje pořadí hran: ve směru cesty je vše
hotové v jednom kole a druhé to potvrdí, proti směru vyřeší každé kolo jen jeden další vrchol.

## Cíle učení

- Uvolňovat v kolech každou hranu z dosaženého vrcholu a sledovat, jak vzdálenosti kolo za kolem klesají, dokud některé kolo nic nezmění, čímž výpočet skončí dřív.
- Vysvětlit, proč bez dosažitelného záporného cyklu vždy stačí V − 1 kol a proč V-té kolo, které ještě zlepší některou vzdálenost, takový cyklus prozradí.
- Najít záporný cyklus chůzí po rodičovských hranách zpět od vrcholu, který zlepšilo poslední kolo.

## Časté omyly

- Záporné váhy hran samy o sobě netvoří záporný cyklus; vstup se znaménky má záporné hrany, ale díky své konstrukci žádný záporný cyklus.
- Vždy je potřeba V − 1 kol; výpočet však končí prvním kolem, které nic nezmění, a při šťastném pořadí hran je to hned druhé.
- Přičtením konstanty ke všem vahám se záporných hran bezpečně zbavíme; cestě se ale přičte jednou za každou hranu, takže nejkratší může být potom jiná cesta.

## Cvičení

- **lengths-without-sign** · Vezměte u každé váhy absolutní hodnotu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která cesta k vrcholu 1 má teď přednost a kolik doopravdy stojí?
- **stop-too-early** · Ukončete hledání kolem, které změnilo jednu vzdálenost, místo kolem, které nezměnilo žádnou. Hrany tu stojí v nejhorším pořadí; ke kterému vrcholu se nikdy nedojde?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/bellman-ford?lang=cs) a spusťte níže
uvedený požadavek. Hrany cesty jsou v nejhorším pořadí, takže jsou potřeba čtyři kola. Otočte seznam a
stačí dvě. Potom přidejte hranu `[3,1,-3]`: kruh vrcholů 1, 2 a 3 teď s každým oběhem ztrácí 1 a odpověď
ho pojmenuje.

```json input
{"vertices":4,"source":0,"edges":[[2,3,1],[1,2,1],[0,1,1]]}
```

## Co kontroluje nezávislé orákulum

- `distances-least-from-source`: vrchol má vzdálenost právě tehdy, když se k němu ze zdroje dá dojít, a bez záporného cyklu je to nejmenší cena ze všech sledů
- `negative-cycle-told-and-shown`: stav říká, zda zdroj dosáhne na záporný cyklus, a uvedený cyklus jím skutečně je a vede po hranách grafu
- `parents-lead-to-the-source`: bez záporného cyklu vedou rodiče každého dosaženého vrcholu zpět ke zdroji a hrany po cestě dávají jeho vzdálenost
- `relaxation-rounds-replay`: každé kolo uvolňuje hrany v daném pořadí a počty, vzdálenosti i rodiče jsou ty, které kola zanechají

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že po k kolech nepřevýší vzdálenost cenu žádného sledu o nejvýš k hranách, že kolo, které
nic nezmění, zanechá nejmenší ceny a že žádné takové nenastane, dokud zdroj dosáhne na záporný cyklus, a
formuluje vzdálenosti každého referenčního případu; nic nedokazuje, že algorithm.rhai počítá právě tento
model.

## Poznámky pro výuku

Ať studenti hrají vrcholy a jednou za kolo zavolají na sousedy svou nejlepší vzdálenost; kola pak není
třeba vysvětlovat. První rozbité cvičení počítá zisk jako náklad a levnou okliku mine. Druhé skončí
o kolo dřív, což vypadá neškodně, dokud hrany nestojí ve špatném pořadí.

## Přístupnost

Stopa je tabulka s jedním řádkem na kolo: uvolněné hrany, poprvé dosažené vrcholy a celkový pokles.
Nedosažitelný vrchol má vzdálenost null, nikdy jen jinou barvu. Tabule uvádí počet kol, dosažené vrcholy
i záporný cyklus jako údaje v textu a ovládá se jezdci a nabídkami, které fungují z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bellman-ford) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bellman-ford) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bellman-ford?file=algorithms%2Fbellman-ford%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[4,5,35],[5,4,35],[4,7,37],[5,7,28],[7,5,28],[5,1,32],[0,4,38],[0,2,26],[7,3,39],[1,3,29],[2,7,34],[6,2,-120],[3,6,52],[6,0,-140],[6,4,-125]],"source":0,"vertices":8}' \| just capabilities invoke algoglyph.bellman-ford -` |
| HTTP | `POST /capabilities/algoglyph.bellman-ford/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bellman-ford` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:1f00c7a972a48264b5672a056e8211bf4c4fa76e8cf9389dc57ebf25de42ff09` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bellman-ford/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:5db4a8c6f70063879c47cbb492dbc4f92373d16faf95099c5a8db60f0bb8d115` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
