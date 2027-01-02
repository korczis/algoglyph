---
# Derived by `node scripts/i18n.mjs --write` from algorithms/floyd-warshall (i18n/*.md, algorithm.rhai, contract.json), algorithms/floyd-warshall/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: floyd-warshall
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Floydův–Warshallův algoritmus

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?file=algorithms%2Ffloyd-warshall%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Nejkratší vzdálenost mezi každými dvěma vrcholy orientovaného grafu s váženými hranami, i zápornými:
hrany zapíše do matice a v kole k pak dovolí každé cestě procházet vrcholem k, přičemž d[i][k] + d[k][j]
ponechá všude, kde je menší než d[i][j].

## Proč na tom záleží

Autoatlas tiskne trojúhelník vzdáleností mezi všemi městy. Dá se vyplnit hledáním z každého města, ale
Robert Floyd v roce 1962 otiskl několikařádkový program, který to zvládne třemi vnořenými cykly, a navázal
na metodu Stephena Warshalla pro otázku, zda cesta vůbec existuje. Tytéž cykly najdou nejvyšší podjezd nebo
nejspolehlivější spojení, když „sečti“ a „menší“ dostanou jiný význam.

## Jak to funguje

Jedno kolo zapíše hrany a po něm následuje jedno pro každý z n mezilehlých vrcholů, takže kol je n + 1.
`dist[i][j]` je vzdálenost z i do j, null tam, kde žádná cesta není; každý řádek `by_round` je jedno kolo,
jeho mezilehlý vrchol (−1 u kola, které zapisuje hrany) a počet hodnot, které zlepšilo. Záporné váhy
metodě nevadí, vadí jen záporný cyklus: projeví se zápornou hodnotou na diagonále a výpočet se zastaví
prvním kolem, které nějakou zanechá.

### Krok za krokem

1. Na diagonálu zapište 0 a pro každou dvojici její nejlehčí hranu. Ostatní pole nechte prázdná.
2. Vezměte první vrchol jako mezizastávku.
3. U každé dvojice zjistěte, zda je cesta na zastávku a odtud dál kratší než zapsaná hodnota; pokud ano, zapište ji.
4. Totéž opakujte s každým dalším vrcholem jako zastávkou.
5. Po posledním smí každá cesta procházet každým vrcholem, takže hodnoty jsou nejmenší vzdálenosti.
6. Je-li na diagonále kdykoli záporná hodnota, skončete: okruh zpět na začátek se vyplácí, takže nejkratší cesta neexistuje.

```math
d_{ij} \leftarrow \min(d_{ij}, d_{ik} + d_{kj})
```

Se zastávkou k je cesta z i do j ta kratší ze zapsané hodnoty a cesty přes k.

## Předpoklady

- vertices je celé číslo od 1 do 40 a edges seznam nejvýš 1 600 celočíselných trojic [odkud, kam, váha] s oběma konci od 0 do vertices − 1 a s |váhou| ≤ 1 000 000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1,3], [0,2,8], [0,4,-4], [1,3,1], … 9 položek]` | nejvýše 1600 položek | orientované hrany [odkud, kam, váha], \|váha\| ≤ 1 000 000 |
| `vertices` | celé číslo | `5` | od 1, do 40 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `by_round` | seznam záznamů (improved, round, via) |
| `dist` | [array] |
| `finite_pairs` | celé číslo |
| `improved_by_round` | seznam celých čísel |
| `negative_cycle` | ano, nebo ne |
| `rounds` | celé číslo |
| `vertices` | celé číslo |

## Složitost

**O(V³)**

Tři cykly přes vrcholy dávají V³ kroků bez ohledu na počet hran: 40 vrcholů znamená 64 000, dvojnásobek
osmkrát tolik. Na hustém grafu se to těžko překonává, protože krok je jedno sčítání a jedno porovnání. Na
řídkém je rychlejší hledat z každého vrcholu zvlášť.

## Cíle učení

- Zlepšovat vzdálenosti všech dvojic přes jeden mezilehlý vrchol po druhém, kolo k dovolí každé cestě procházet vrcholem k.
- Číst matici d[i][j], obarvenou od krátkých po dlouhé a prázdnou tam, kde zatím žádná cesta není známa.
- Poznat záporný cyklus podle záporné hodnoty na diagonále na konci výpočtu.

## Časté omyly

- Záporné váhy Floydovu–Warshallovu algoritmu nevadí; vadí jen záporný cyklus a ten se projeví zápornou hodnotou na diagonále.
- Tři cykly mohou stát v libovolném pořadí; mezilehlý vrchol však patří ven, protože kolo k spoléhá na to, že cesty přes předchozí vrcholy jsou už hotové.
- Stačí jeden průchod maticí; ten je ale jen jedním mezilehlým vrcholem a teprve po všech n smí každá cesta procházet každým vrcholem.

## Cvičení

- **skip-the-last-vertex** · Skončete před posledním mezilehlým vrcholem, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Která vzdálenost stále přehlíží cestu přes vrchol 2?
- **no-way-to-itself** · Nechte diagonálu na začátku prázdnou. Co teď matice říká o cestě z vrcholu do něj samotného?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?lang=cs) a spusťte níže
uvedený požadavek. Přímá hrana z 0 do 1 stojí 9, ale poslední kolo najde cestu přes vrchol 2 za 3. Teď
přidejte hranu `[1,0,-4]`: okruh 0, 2, 1 stojí −1 a odpověď ohlásí záporný cyklus.

```json input
{"vertices":3,"edges":[[0,2,4],[2,1,-1],[0,1,9]]}
```

## Co kontroluje nezávislé orákulum

- `distances-least-of-all-pairs`: bez záporného cyklu je každá hodnota nejmenší cenou ze všech sledů a prázdná je právě tam, kde žádný není
- `negative-cycle-on-the-diagonal`: záporný cyklus se hlásí právě tehdy, když ho graf má, a na diagonále je pak záporná hodnota
- `intermediate-rounds-replay`: kola zapíšou hrany a pak projdou po jednom vrcholu a matice i počty jsou ty, které zanechají

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro graf bez záporného cyklu, že po k kolech nepřevýší hodnota cenu žádného sledu s vnitřními
vrcholy menšími než k a že všech n kol dá nejmenší ceny, a v každém grafu, že záporná hodnota na diagonále
je záporný cyklus, a formuluje matici každého referenčního případu; nic nedokazuje, že algorithm.rhai
počítá právě tento model.

## Poznámky pro výuku

Pověste matici na zeď a nechte jednoho studenta hrát zastávku, která se každé dvojice ptá: „nešli byste
přese mě?“. První rozbité cvičení zapomene na poslední zastávku a chybuje jen tam, kde tento vrchol pomáhá,
takže nedbalým testem projde. Potom se zeptejte, proč musí být zastávka vnějším cyklem.

## Přístupnost

Stopa je tabulka s jedním řádkem na kolo: kolo, vrchol, kterým teď smí každá cesta procházet, a počet
zlepšených hodnot. Pole bez cesty je v odpovědi null a v matici na tabuli prázdné, nikdy jen jinak barevné.
Počet kol i záporný cyklus jsou údaje v textu a počet vrcholů je jezdec ovladatelný šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.floyd-warshall) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/floyd-warshall) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/floyd-warshall?file=algorithms%2Ffloyd-warshall%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1,3],[0,2,8],[0,4,-4],[1,3,1],[1,4,7],[2,1,4],[3,0,2],[3,2,-5],[4,3,6]],"vertices":5}' \| just capabilities invoke algoglyph.floyd-warshall -` |
| HTTP | `POST /capabilities/algoglyph.floyd-warshall/invoke` (`just capabilities http`) |
| MCP | `algoglyph_floyd-warshall` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:f7d4ac04798e66d7dde292ed914876e70f44adb78039ffd51255547fc72402fd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/floyd-warshall/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:f85c21188cab377239ff502a17b4d59c74195ab6ce8ea873a765f3ac4de9125e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
