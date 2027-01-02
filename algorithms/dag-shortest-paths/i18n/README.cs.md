---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dag-shortest-paths (i18n/*.md, algorithm.rhai, contract.json), algorithms/dag-shortest-paths/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dag-shortest-paths
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Nejkratší cesty v acyklickém grafu

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?file=algorithms%2Fdag-shortest-paths%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejkratší vzdálenosti z jednoho zdroje v orientovaném grafu bez cyklů, jehož hrany mohou mít zápornou váhu:
seřadí vrcholy topologicky a potom v tomto pořadí jednou uvolní hrany z každého dosaženého vrcholu.

## Proč na tom záleží

Kroky receptu, předměty studia, buňky tabulky: cokoli má předtím a potom, tvoří graf bez cyklů. Nejlevnější
cestu jím pak najde jediný průchod, i když některé kroky místo placení vynášejí. Zarovnání dvou řetězců
nebo rozdělení řádku textu na slova je tatáž úloha v přestrojení.

## Jak to funguje

Každá hrana míří v tomto pořadí dopředu, takže když na vrchol dojde řada, nemůže už jeho vzdálenost nic
snížit a jeden průchod stačí. Pořadí je Kahnovo: nejdřív vzestupně vrcholy, do kterých žádná hrana nevede,
a potom každý vrchol ve chvíli, kdy byl odebrán jeho poslední předchůdce. Graf s orientovaným cyklem takové
pořadí nemá a je odmítnut. `dist` je null tam, kam se ze zdroje nedá dojít; `parent` je vrchol, ze kterého
vzdálenost pochází, −1 u zdroje a u nedosažených. Každý řádek `steps` je jeden dosažený vrchol, na který
došla řada: jeho konečná vzdálenost, hrany z něj a kolik z nich nabídlo kratší cestu.

### Krok za krokem

1. Spočítejte hrany, které vedou do každého vrcholu, a zapište si vrcholy, do kterých nevede žádná.
2. Berte zapsané vrcholy jeden po druhém. Škrtněte hrany, které z vrcholu vedou; když škrtnete poslední hranu do jiného vrcholu, připište ho na konec řady.
3. Zdroji dejte vzdálenost 0 a ostatní nechte bez ní.
4. Projděte řadu zleva doprava. Má-li vrchol vzdálenost, zjistěte u každé hrany z něj, zda se přes ni dá na její konec dojít levněji, a vzdálenost tam snižte.
5. Na konci řady jsou všechny vzdálenosti konečné.

```math
d_v \leftarrow \min(d_v, d_u + w_{uv})
```

Hrana z u do v s váhou w sníží vzdálenost svého konce, když je cesta přes ni levnější.

## Předpoklady

- vertices je celé číslo od 1 do 300; edges je seznam nejvýš 3 000 celočíselných trojic [odkud, kam, váha] s oběma konci od 0 do vertices − 1, s |váhou| ≤ 1 000 000 a bez orientovaného cyklu; a source je jeden z vrcholů.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[1,4,5], [1,2,3], [2,4,-4], [2,6,7], … 9 položek]` | nejvýše 3000 položek | orientované hrany [odkud, kam, váha], \|váha\| ≤ 1 000 000, bez cyklu |
| `source` | celé číslo | `1` | od 0, do 299 | vrchol, od kterého se vzdálenosti měří |
| `vertices` | celé číslo | `7` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `dist` | seznam celých čísel |
| `edge_checks` | celé číslo |
| `order` | seznam celých čísel |
| `parent` | seznam celých čísel |
| `reached` | celé číslo |
| `relaxations` | celé číslo |
| `steps` | seznam záznamů (distance, edges, shorter, vertex) |

## Složitost

**O(V + E)**

Každý vrchol i každá hrana přijde na řadu jednou při hledání pořadí a nejvýš jednou při uvolňování, takže
dvojnásobný graf znamená dvojnásobnou práci. Dijkstrova metoda k tomu potřebuje prioritní frontu a
Bellmanův–Fordův algoritmus v nejhorším případě kolo za každý vrchol; úsporu platí to, že v grafu nejsou
cykly.

## Cíle učení

- Nejdřív sestavit topologické pořadí a potom v něm uvolnit hrany z každého dosaženého vrcholu právě jednou.
- Vysvětlit, proč stačí jeden průchod: všichni předchůdci jsou hotoví dřív, než na vrchol dojde řada, takže záporné váhy neškodí.
- Porovnat počet uvolnění s koly Bellmanova–Fordova algoritmu na vrstveném acyklickém grafu v laboratoři nejkratších cest.

## Časté omyly

- Záporné váhy si na acyklickém grafu nevynucují pomalejší algoritmus; kde by se Dijkstrovo hladové uzavírání mohlo zmýlit, dá topologické pořadí jediným průchodem tytéž vzdálenosti jako Bellmanův–Fordův algoritmus.
- Jeden průchod stačí, protože jsou hrany seřazené podle váhy; váhy však v pořadí nehrají žádnou roli, rozhodují jen směry hran.
- Zdroj musí být v pořadí první; na vrcholy před ním se z něj však nedá dojít a průchod je přeskočí.

## Cvičení

- **lengths-without-sign** · Vezměte u každé váhy absolutní hodnotu, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která cesta k vrcholu 1 má teď přednost a kolik doopravdy stojí?
- **take-them-by-number** · Uvolňujte vrcholy podle jejich čísel místo v topologickém pořadí. Na který vrchol tu dojde příliš brzy a ke kterému se proto nikdy nedojde?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?lang=cs) a spusťte
níže uvedený požadavek. Vrchol 3 dostane nejdřív nabídku 9 a později 1, přes hranu, která vynáší. Potom
změňte zdroj na 2: vrcholy před ním zůstanou bez vzdálenosti. Přidejte hranu `[3,0,1]` a požadavek bude
odmítnut.

```json input
{"vertices":4,"source":0,"edges":[[0,1,2],[1,3,7],[1,2,6],[2,3,-7]]}
```

## Co kontroluje nezávislé orákulum

- `dag-order-points-every-edge-forward`: pořadí obsahuje každý vrchol jednou a každá hrana vede z dřívějšího vrcholu do pozdějšího
- `dag-distances-least-of-all-paths`: vrchol má vzdálenost právě tehdy, když se k němu ze zdroje dá dojít, a je to nejmenší cena ze všech cest
- `dag-parents-carry-the-distances`: vzdálenost každého dosaženého vrcholu je vzdálenost jeho rodiče a hrana mezi nimi; zdroj a nedosažené vrcholy rodiče nemají
- `one-pass-replays`: dosažené vrcholy uvolní své hrany jednou v popsaném pořadí a počty i rodiče jsou ty, které průchod zanechá

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeden průchod hranami v topologickém pořadí jejich začátků zanechá nejmenší cenu ze všech
sledů ze zdroje, ať mají váhy jakákoli znaménka, a formuluje pořadí a vzdálenosti každého referenčního
případu; nic nedokazuje, že každý graf bez cyklu takové pořadí má, ani že algorithm.rhai počítá právě tento
model.

## Poznámky pro výuku

Rozložte vrcholy do řady a nechte studenty ověřit, že žádná šipka nemíří doleva; pak se zeptejte, co by ještě
mohlo snížit vzdálenost, když na vrchol dojde řada. První rozbité cvičení počítá zisk jako náklad. Druhé
počítá správně a zkazí jen pořadí, a zmizí celý kus grafu.

## Přístupnost

Stopa je tabulka s jedním řádkem na dosažený vrchol: jeho konečná vzdálenost, hrany z něj a kolik z nich
nabídlo kratší cestu. Nedosažitelný vrchol má vzdálenost null, nikdy jen jinou barvu. Tabule uvádí dosažené
vrcholy i největší vzdálenost v textu; velikost nastavuje jezdec, který funguje z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[1,4,5],[1,2,3],[2,4,-4],[2,6,7],[4,3,2],[6,3,-6],[3,5,1],[4,5,9],[0,2,1]],"source":1,"vertices":7}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dag-shortest-paths) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dag-shortest-paths) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dag-shortest-paths?file=algorithms%2Fdag-shortest-paths%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[1,4,5],[1,2,3],[2,4,-4],[2,6,7],[4,3,2],[6,3,-6],[3,5,1],[4,5,9],[0,2,1]],"source":1,"vertices":7}' \| just capabilities invoke algoglyph.dag-shortest-paths -` |
| HTTP | `POST /capabilities/algoglyph.dag-shortest-paths/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dag-shortest-paths` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:46c9b81107692a9695059cf59558d1fe548180571cb1d83c2838a283e4845a52` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dag-shortest-paths/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:04ecc1c3febf4efb0a359ac300455c2d8739b400679e554cce8364035dd25b11` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
