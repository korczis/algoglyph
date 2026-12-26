---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bipartite-matching (i18n/*.md, algorithm.rhai, contract.json), algorithms/bipartite-matching/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bipartite-matching
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Párování v bipartitním grafu

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?file=algorithms%2Fbipartite-matching%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Spáruje co nejvíc vrcholů levé strany s vrcholy pravé strany, kolik hrany dovolí, žádný vrchol dvakrát:
z každého levého vrcholu postupně hledá volný pravý vrchol po hranách, které mohou už spárovaný levý vrchol
požádat o jiného partnera (Kuhnův algoritmus).

## Proč na tom záleží

Uchazeči a místa, taxíky a cestující, zkoušky a učebny: každá dvojice je možná, nebo ne, a uskutečnit se jich
má co nejvíc. Kdo bere prvního volného partnera, brzy uvázne, i když by pár výměn pustilo dovnitř všechny.
Jak takové výměny hledat, popsal roku 1955 Harold Kuhn s využitím práce Maďarů Kőniga a Egerváryho.

## Jak to funguje

Nalezená cesta se jmenuje zlepšující: její hrany z levé strany do párování vstoupí, ostatní ho opustí a
párování vzroste o jednu. Levý vrchol, jehož hledání selže, se už znovu nezkouší. `cover_left` a
`cover_right` jsou Kőnigovo vrcholové pokrytí: dotýkají se každé hrany a je jich stejně jako dvojic, a
protože každá dvojice potřebuje v každém pokrytí vlastní vrchol, žádné párování není větší. Každý řádek
`searches` je jeden levý vrchol: prozkoumané hrany, délka cesty v hranách (0, když hledání selhalo) a
velikost párování po něm.

### Krok za krokem

1. Vezměte další levý vrchol a procházejte jeho hrany jednu po druhé.
2. Je-li pravý vrchol na konci volný, spárujte je a pokračujte dalším levým vrcholem.
3. Má-li už partnera, požádejte ho stejným způsobem, ať si najde jiný pravý vrchol. V jednom hledání se na žádný pravý vrchol neptáme dvakrát.
4. Když řetěz dotazů skončí u volného vrcholu, každý na něm přejde k právě nalezenému partnerovi a dvojic je o jednu víc.
5. Když selžou všechny dotazy, nechte levý vrchol samotný; znovu ho zkoušet netřeba.

## Předpoklady

- left a right jsou celá čísla od 1 do 100 a edges je seznam nejvýš 2 000 celočíselných dvojic [levý vrchol, pravý vrchol], každý číslovaný od 0 na své straně.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,0], [0,1], [1,0], [2,1], … 11 položek]` | nejvýše 2000 položek | hrany [levý vrchol, pravý vrchol] |
| `left` | celé číslo | `6` | od 1, do 100 | levé vrcholy jsou 0 až left − 1 |
| `right` | celé číslo | `6` | od 1, do 100 | pravé vrcholy jsou 0 až right − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `cover_left` | seznam celých čísel |
| `cover_right` | seznam celých čísel |
| `edge_checks` | celé číslo |
| `pairs` | [array] |
| `searches` | seznam záznamů (examined, left, path, size) |
| `size` | celé číslo |

## Složitost

**O(V E)**

Jedno hledání se na každou hranu podívá nejvýš jednou a hledání je tolik, kolik je levých vrcholů, takže
dvojnásobek vrcholů i hran znamená asi čtyřnásobnou práci. V praxi většina hledání skončí po několika
hranách, protože volný partner je blízko.

## Cíle učení

- Z každého levého vrcholu postupně hledat do hloubky po střídavých cestách, libovolnou hranou doprava a párovací hranou zpět, dokud se nenajde volný pravý vrchol, a převrácením cesty zvětšit párování o jednu.
- Párovat dvě strany po střídavých cestách jako úlohu o toku v přestrojení, tedy Fordův–Fulkersonův algoritmus na síti s jednotkovými kapacitami.
- Doložit, že párování je největší, stejně velkým vrcholovým pokrytím, které v bipartitním grafu zaručuje Kőnigova věta.

## Časté omyly

- Levý vrchol, jehož hledání selhalo, je třeba zkusit znovu, až párování vzroste; vrchol, který jednou neuspěje, však neuspěje ani později, takže jeden průchod levou stranou stačí.
- Párování, ke kterému se nedá přidat hrana, je největší; může však ještě vzrůst, když některé dvojice vymění partnery, a že už to nejde, dokáže jen to, že neexistuje zlepšující cesta.
- Levý vrchol, který našel partnera, o něj může zase přijít; zlepšující cesta mu však dá jiného a samotného ho nikdy nenechá.

## Cvičení

- **never-ask-for-a-change** · Když má pravý vrchol partnera, vzdejte to, místo abyste partnera požádali o jiného, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Který levý vrchol zůstane sám?
- **meet-each-only-once** · Přeskakujte pravý vrchol, který potkalo kterékoli dřívější hledání, nejen toto. Proč teď druhý levý vrchol nikoho nenajde?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?lang=cs) a spusťte
níže uvedený požadavek. Poslední levý vrchol chce jen pravý vrchol 0 a jeho hledání přesune všechny tři
dřívější dvojice: cesta má sedm hran. Odeberte hranu `[2,3]` a hledání selže; pokrytí ukáže proč.

```json input
{"left":4,"right":4,"edges":[[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[3,0]]}
```

## Co kontroluje nezávislé orákulum

- `pairs-are-edges-apart`: každá dvojice je hrana, žádný vrchol není ve dvou dvojicích a size je počítá
- `no-matching-is-larger`: párování má stejně dvojic jako to, které se najde z druhé strany prohledáváním do šířky
- `koenig-cover-as-large-as-the-matching`: pokrytí se dotýká každé hrany a má tolik vrcholů, kolik má párování dvojic, což dokazuje, že žádné párování není větší
- `kuhn-searches-replay`: každý levý vrchol hledá jednou po svých hranách v daném pořadí a prozkoumané hrany, cesty i dvojice jsou ty, které dá znovu napsané hledání

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že párování nikdy nemá víc hran, než kolik má vrcholové pokrytí vrcholů, takže dvojice stejně
velkých je největší párování a nejmenší pokrytí, a ověřuje toto osvědčení u každého referenčního případu;
nic nedokazuje, že takové pokrytí vždy existuje, ani že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Rozdejte studentům kartičky s názvy míst a nechte je měnit se u tabule. Až uváznou, chtějte důkaz, že už se
nikdo další nevejde: několik lidí a míst, kteří se dohromady účastní každé možné dvojice. První rozbité
cvičení výměny zakáže. Druhé zapomene, že každé hledání začíná nanovo.

## Přístupnost

Stopa je tabulka s jedním řádkem na levý vrchol: prozkoumané hrany, délka nalezené cesty a velikost párování.
Dvojice i pokrytí jsou seznamy čísel, takže nezáleží na tom, zda někdo vidí zvýrazněné hrany. Tabule uvádí
velikost párování i pokrytí v textu a její jezdec funguje z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,0],[0,1],[1,0],[2,1],[2,2],[3,2],[3,4],[4,4],[4,3],[5,0],[5,1]],"left":6,"right":6}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bipartite-matching) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bipartite-matching) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bipartite-matching?file=algorithms%2Fbipartite-matching%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,0],[0,1],[1,0],[2,1],[2,2],[3,2],[3,4],[4,4],[4,3],[5,0],[5,1]],"left":6,"right":6}' \| just capabilities invoke algoglyph.bipartite-matching -` |
| HTTP | `POST /capabilities/algoglyph.bipartite-matching/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bipartite-matching` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:691c89c9c6db18d6f64ae9d662aed8e58224c51e70a01da1be01b8e7d8a55f6e` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bipartite-matching/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:a91bef592263ca42d07a77aea31604fc1961b81d1b85d2f24772b363c49614f1` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
