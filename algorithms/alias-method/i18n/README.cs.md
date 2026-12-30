---
# Derived by `node scripts/i18n.mjs --write` from algorithms/alias-method (i18n/*.md, algorithm.rhai, contract.json), algorithms/alias-method/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: alias-method
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Aliasová metoda

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/alias-method?file=algorithms%2Falias-method%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Falešná kostka o libovolném počtu stran hozená jedním krokem, podle tabulky sloupců po dvou položkách.

## Proč na tom záleží

Slovo losované podle toho, jak je časté, stránka podle svého pořadí, zrno podle velikosti: programy vybírají
z nestejných šancí pořád a často z týchž. Čas na přípravu pak proti času jedné volby nic neznamená.

## Jak to funguje

Váhy se přepočítají tak, aby měly průměr 1. Položka pod 1 je chudá, ostatní jsou bohaté. Dokud je nějaká chudá, dostane sloupec pro sebe: vyplní část, kterou má, zbytek vyplní bohatá a o tolik má méně, čímž může sama zchudnout. Na konci je každý sloupec plný a drží nejvýš dvě položky: svou vlastní do výšky `keep` a nad ní `alias`. Při losování vybere jedno číslo od 0 do 1, vynásobené počtem sloupců, svou celou částí sloupec a zbytkem rozhodne mezi oběma. `steps` drží sloupce v pořadí, v jakém se plnily, a `drawn` položku pro každé z `uniforms`.

### Krok za krokem

1. Přepočítej váhy na průměr 1 a rozděl položky na chudé, pod 1, a bohaté.
2. Vezmi chudou. Její sloupec drží, co má, a bohatá ho doplní a zaplatí za to.
3. Má-li teď bohatá méně než 1, zařaď ji mezi chudé. Pokračuj, dokud nějaká chudá zbývá.
4. Co zbude, po 1 na každou, dostane vlastní sloupec.
5. Při losování ať jedno číslo vybere sloupec a jeho zbytek jednu ze dvou položek v něm.

```math
s_i = \frac{n\,w_i}{\sum_j w_j}
```

Po přepočtu má položka svou váhu w krát počet položek n lomeno součet všech vah, takže průměr je 1.

## Předpoklady

- weights je 1 až 1024 čísel od 0 do 1e9 a nejsou všechna 0.
- uniforms je nejvýš 4096 čísel od 0 těsně pod 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `uniforms` | seznam čísel | `[0.05, 0.2, 0.3, 0.55, 0.7, 0.95]` | nejvýše 4096 položek | jedno číslo od 0 těsně pod 1 pro každé losování, nejvýš 4096 |
| `weights` | seznam čísel | `[1, 2, 3, 4]` | nejvýše 1024 položek | váha každé položky, 1 až 1024 čísel od 0 do 1e9, ne všechna 0; součet nemusí být 1 |

## Výstup

| Pole | Typ |
|---|---|
| `alias` | seznam celých čísel |
| `drawn` | seznam celých čísel |
| `keep` | seznam čísel |
| `steps` | seznam záznamů (alias, column, keep, left) |

## Složitost

**O(n) na stavbu tabulky pro n položek, O(1) na každé losování**

Každé kolo stavby dokončí jeden sloupec, takže skončí po tolika kolech, kolik je položek. Losování na jejich
počtu vůbec nezávisí: jeden součin, jeden pohled, jedno porovnání.

## Cíle učení

- Vysvětlit, proč vždy stačí sloupce po dvou položkách.
- Postavit tabulku pro několik vah ručně.
- Říct, kdy se stavba tabulky vyplatí a kdy hledání v součtech.

## Časté omyly

- Tabulka není přiblížení; až na zaokrouhlení má každá položka přesně svůj díl.
- Tabulka není jediná; jiné pořadí párování dá jiné sloupce a stejné díly.
- Na losování stačí jedno číslo; jeho celá část vybere sloupec a zbytek rozhodne v něm.

## Cvičení

- **debt-forgotten** · Nech bohatou položku za doplněný sloupec nic nezaplatit, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Bohatá položka se pak losuje příliš často.
- **check-lies** · Obrať porovnání při losování a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/alias-method) a spusť požadavek níže,
čtyři položky s vahami 1 až 4. První naplněný sloupec patří položce 1, která si z něj nechá 0,8; zbytek je
položka 3, počítáno od 0. Číslo 0,2 padne do prvního sloupce, do 0,8 jeho výšky, nad těch 0,4, které si
nechává jeho vlastní položka, a vylosuje položku 3.

```json input
{"weights":[1,2,3,4],"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95]}
```

## Co kontroluje nezávislé orákulum

- `shares-of-the-weights`: tabulka losuje každou položku z tak velké části úsečky, jaký díl všech vah má
- `every-column-once`: kroky naplní každý sloupec jednou, tak jak ho tabulka má, a položka, která platí, se nepřečerpá
- `draws-by-the-table`: každé losování je položka, na kterou jeho číslo padne

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, který plní sloupce ze dvou zásobníků a losuje stejně jako skript, a pro libovolné váhy od 0 výš, které nejsou všechny 0: že krok smyčky žádnou váhu nevytvoří ani neztratí, že se smyčka nikdy nezasekne a skončí nejvýš po tolika krocích, kolik je položek, že hotová tabulka má pro každou položku právě jeden sloupec s vlastní částí od 0 do 1 a s některou položkou seznamu nad ní a že dává každé položce přesně její přepočtenou váhu; že číslo od 0 do 1 padne do jednoho sloupce a v jeho první části dá vlastní položku a ve zbytku tu druhou; že délky úseků, které dávají jednu položku, se sečtou na její podíl na vahách, takže položka bez váhy nikdy nepadne; a že v každém referenčním případu má každá položka z tabulky přesně svůj díl. Tabulky případů vznikly odděleně a mohou položky párovat jinak. Nic nedokazuje cokoli o zaokrouhlování, že jsou zadaná čísla rovnoměrná a nezávislá, ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Dejte každé skupině proužky papíru dlouhé jako váhy a sloupce jedné délky. Ať proužky rozstříhá tak, aby
každý sloupec byl plný a měl nejvýš dva kusy. Metodu najdou sami a uvidí, že tabulek je víc než jedna.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na sloupec s jeho vlastním dílem, aliasem a tím, co aliasu
zbývá, a obrázek díly čísluje, takže nic nezávisí na barvě. Posuvník kroků prochází sloupce šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95],"weights":[1,2,3,4]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.alias-method) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/alias-method) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/alias-method?file=algorithms%2Falias-method%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"uniforms":[0.05,0.2,0.3,0.55,0.7,0.95],"weights":[1,2,3,4]}' \| just capabilities invoke algoglyph.alias-method -` |
| HTTP | `POST /capabilities/algoglyph.alias-method/invoke` (`just capabilities http`) |
| MCP | `algoglyph_alias-method` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:e693edead9d83aad68b59dd47eab43204dc568c5f78a0881240e2b69d4bb3b07` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/alias-method/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:45d1de88116b316439e3f73430a2ba23c80317f52425b3e7bea6c27e421c6a72` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
