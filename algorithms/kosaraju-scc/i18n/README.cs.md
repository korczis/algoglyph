---
# Derived by `node scripts/i18n.mjs --write` from algorithms/kosaraju-scc (i18n/*.md, algorithm.rhai, contract.json), algorithms/kosaraju-scc/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: kosaraju-scc
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Silné komponenty (Kosaraju)

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?file=algorithms%2Fkosaraju-scc%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Rozdělí vrcholy orientovaného grafu na silné komponenty, největší množiny, v nichž každý vrchol dosáhne na
každý jiný, a to dvěma obyčejnými prohledáváními: jedním proti hranám, které najde pořadí, a jedním po
hranách, které komponenty posbírá.

## Proč na tom záleží

Stránky, které na sebe odkazují dokola, moduly, které se navzájem importují, firmy, které se navzájem
vlastní: zvenku je každá taková skupina jedna věc. Ptát se u každé dvojice, zda na sebe dosáhnou, trvá příliš
dlouho. S. Rao Kosaraju si roku 1978 všiml, že to zvládnou dvě obyčejná prohledávání, pokud jedno z nich
půjde opačným směrem.

## Jak to funguje

První prohledávání jde do hloubky po obrácených hranách a každý vrchol zapíše, když je s ním hotové. Druhé
bere vrcholy v opačném pořadí, naposled dokončený první; vše, kam se po hranách dostane z dosud
nezařazeného vrcholu, je jedna komponenta. `component` dává každému vrcholu číslo jeho komponenty v pořadí,
v jakém se našly, a žádná hrana nevede do komponenty nalezené později. Každý řádek `steps` je jeden vrchol:
dokončený v prvním průchodu (komponenta −1) a potom odebraný ve druhém se svou komponentou. Oba průchody se
na každou hranu podívají jednou, takže `edge_checks` je dvojnásobek počtu hran.

### Krok za krokem

1. Prohledávejte do hloubky proti směru hran a po každém konci začněte znovu z dalšího vrcholu. Vrchol zapište, když už z něj není kam pokračovat.
2. Čtěte seznam od konce. Vezměte první vrchol, který ještě nemá komponentu.
3. Jděte z něj po směru hran a nikdy nevstupujte do vrcholu, který komponentu už má. Vše, kam dojdete, je jedna komponenta.
4. Opakujte od dalšího vrcholu seznamu bez komponenty, dokud nějaký zbývá.

## Předpoklady

- vertices je celé číslo od 1 do 300 a edges je seznam nejvýš 3 000 celočíselných dvojic [odkud, kam] s oběma konci od 0 do vertices − 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `edges` | [array] | `[[0,1], [1,2], [2,0], [2,3], … 12 položek]` | nejvýše 3000 položek | orientované hrany [odkud, kam] |
| `vertices` | celé číslo | `9` | od 1, do 300 | vrcholy jsou 0 až n − 1 |

## Výstup

| Pole | Typ |
|---|---|
| `component` | seznam celých čísel |
| `components` | [array] |
| `count` | celé číslo |
| `edge_checks` | celé číslo |
| `finished` | seznam celých čísel |
| `largest` | celé číslo |
| `steps` | seznam záznamů (component, pass, vertex) |
| `vertices` | celé číslo |

## Složitost

**O(V + E)**

Obě prohledávání se na každou hranu podívají jednou, takže práce roste spolu s grafem: dvakrát víc vrcholů a
hran, dvakrát delší čas. Tarjanově metodě stačí jedno prohledávání, ale musí si cestou víc pamatovat.

## Cíle učení

- Prohledat do hloubky obrácený graf a potom graf samotný v obráceném pořadí dokončení; každý strom druhého prohledávání je silná komponenta.
- Sledovat, jak druhý průchod bere kořeny v obráceném pořadí dokončení a každý strom obarví vlastní barvou, takže vrcholy, které na sebe navzájem dosáhnou, mají barvu stejnou.
- Všimnout si, že každá komponenta vrstveného acyklického grafu je jediný vrchol, protože se v něm žádný vrchol nedostane zpět k sobě.

## Časté omyly

- Stačilo by jedno prohledávání po hranách; z vrcholu, který vede ven ze své komponenty, však poběží dál do další a obě smíchá.
- Obě prohledávání mohou jít po směru hran; jedno však musí jít proti, jinak pořadí dokončení neříká nic o tom, kde začít.
- I druhé prohledávání musí jít do hloubky; ve skutečnosti tam poslouží jakékoli, protože záleží jen na množině vrcholů, kam se dostane.

## Cvičení

- **never-turn-round** · Nechte jít proti hranám i druhé prohledávání, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Který vrchol se přidá ke komponentě, do které nepatří?
- **first-finished-first** · Začněte druhé prohledávání u vrcholu dokončeného jako první místo posledního. Proč teď vyběhne ze své komponenty?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?lang=cs) a spusťte níže
uvedený požadavek. Kruh vrcholů 0, 1 a 2 vede dál do vrcholu 3, a přesto se 3 najde první a sama. Přidejte
hranu `[3,0]` a zbude jediná komponenta.

```json input
{"vertices":4,"edges":[[0,1],[1,2],[2,0],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `two-share-a-component-when-mutual`: dva vrcholy mají společnou komponentu právě tehdy, když prohledávání do šířky z každého dosáhne na druhý; seznamy, počet i největší komponenta říkají totéž
- `found-in-sink-order`: žádná hrana nevede do komponenty nalezené později
- `two-searches-replay`: vrcholy se dokončují proti hranám a potom odebírají po nich v popsaném pořadí a na každou hranu se výpočet podívá dvakrát

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že když první prohledávání dokončí vrchol dřív než jiný, který na něj dosáhne, jen tehdy,
dosáhne-li i on na ten druhý, je každý strom druhého prohledávání právě jedna silná komponenta, a formuluje
komponenty každého referenčního případu; nic nedokazuje, že prohledávání do hloubky dokončuje vrcholy
v takovém pořadí, ani že algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Zeptejte se, kde smí prohledávání po hranách začít, aby nevyběhlo ze své komponenty; odpověď, totiž v té,
ze které žádná hrana nevede, je právě to, co najde první průchod. První rozbité cvičení se zapomene otočit.
Druhé začne na špatném konci seznamu, v komponentě, která vede do dalších.

## Přístupnost

Stopa je tabulka s jedním řádkem na vrchol a průchod a slovem říká, kterým směrem prohledávání šlo.
Komponenty jsou seznamy čísel, nikdy je neodlišuje jen barva. Tabule uvádí jejich počet i největší z nich
v textu a její nabídka a jezdce fungují z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,3],[5,4],[5,6],[6,7],[7,5],[1,6],[8,8]],"vertices":9}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.kosaraju-scc) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/kosaraju-scc) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/kosaraju-scc?file=algorithms%2Fkosaraju-scc%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"edges":[[0,1],[1,2],[2,0],[2,3],[3,4],[4,3],[5,4],[5,6],[6,7],[7,5],[1,6],[8,8]],"vertices":9}' \| just capabilities invoke algoglyph.kosaraju-scc -` |
| HTTP | `POST /capabilities/algoglyph.kosaraju-scc/invoke` (`just capabilities http`) |
| MCP | `algoglyph_kosaraju-scc` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:221adc9d9834f5db786b929a372aadde44b3d41c9a8a373038c9b57f0092a0bd` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/kosaraju-scc/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c43f5a42d7f02d983e979bf335ecd7406f6285b4253065f702d1309519071395` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
