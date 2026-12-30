---
# Derived by `node scripts/i18n.mjs --write` from algorithms/critical-path (i18n/*.md, algorithm.rhai, contract.json), algorithms/critical-path/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: critical-path
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Kritická cesta

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/critical-path?file=algorithms%2Fcritical-path%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Naplánuje úlohy, které na sebe čekají: dopředný průchod dá každé nejdřívější začátek, zpětný nejpozdější,
který nic nezdrží, a jak dlouho projekt trvá, rozhodují úlohy, u nichž se oba shodují.

## Proč na tom záleží

Dům nedostane střechu dřív než zdi, zahrada však počká. Na konci padesátých let takto plánovala společnost
DuPont odstávky svých závodů: které ze stovek prací rozhodují o termínu a které se mohou opozdit, aniž si
toho někdo všimne? Morgan Walker a James Kelley odpověděli dvěma průchody plánem.

## Jak to funguje

Hrana [a, b] říká, že úloha b začne až po skončení úlohy a. Dopředný průchod bere úlohy v topologickém
pořadí a každou začne, když skončí její poslední předchůdce; `length` je nejpozdější konec. Zpětný průchod
jde opačně a dovolí každé úloze skončit, až když musí začít první z jejích následovníků. `slack` je čas mezi
oběma začátky, `critical` uvádí úlohy, které žádný nemají, a `path` je jeden jejich řetěz, který na sebe
navazuje od začátku projektu do konce. Každý řádek `steps` je jedna úloha v jednom z průchodů se začátkem
a koncem, které jí průchod dává.

### Krok za krokem

1. Zapište úlohy do řady tak, aby každá stála za všemi, na které čeká.
2. Jděte zleva doprava. Úloha začne, když skončí poslední z úloh, na které čeká, nebo v čase 0, když nečeká na žádnou.
3. Nejpozdější konec je délka projektu.
4. Jděte zprava doleva. Úloha smí skončit nejpozději tehdy, kdy musí začít první z úloh, které na ni čekají, nebo na konci projektu, když nečeká žádná.
5. Odečtěte oba začátky. Kritické jsou úlohy, u kterých mezi nimi nic nezbývá.

```math
s_v = \max_{u \to v} (s_u + t_u), \qquad l_v = \min_{v \to w} l_w - t_v, \qquad r_v = l_v - s_v
```

Nejdřívější začátek s úlohy je nejpozdější konec úloh, na které čeká, každé s jejím trváním t.
Nejpozdější začátek l je první nejpozdější začátek úloh, které čekají na ni, minus její trvání. Rezerva
r je to, co leží mezi nimi.

## Předpoklady

- durations je seznam 1 až 300 celých čísel od 0 do 1 000 000 a edges je seznam nejvýš 3 000 dvojic [dřív, později] úloh číslovaných od 0, bez cyklu.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `durations` | seznam celých čísel | `[3, 2, 4, 1, … 7 položek]` | nejvýše 300 položek | jak dlouho každá úloha trvá, 0 až 1 000 000; úlohy jsou číslované od 0 |
| `edges` | [array] | `[[0,2], [1,2], [1,3], [2,4], … 8 položek]` | nejvýše 3000 položek | [a, b]: úloha b čeká na úlohu a; bez cyklu |

## Výstup

| Pole | Typ |
|---|---|
| `critical` | seznam celých čísel |
| `earliest` | seznam celých čísel |
| `latest` | seznam celých čísel |
| `length` | celé číslo |
| `path` | seznam celých čísel |
| `slack` | seznam celých čísel |
| `steps` | seznam záznamů (finish, pass, start, task) |
| `tasks` | celé číslo |

## Složitost

**O(V + E)**

Každý průchod se podívá na každou úlohu a každé čekání jednou, takže dvakrát větší plán trvá dvakrát déle.
Proto se dá plán po každé drobné změně spočítat znovu a nemusí se udržovat ručně.

## Cíle učení

- Provést dopředný průchod, který určí každé úloze nejdřívější začátek, a zpětný, který jí dá rezervu.
- Poznat kritické úlohy, tedy ty bez rezervy, a těsné závislosti mezi nimi.
- Vysvětlit, proč zdržení kritické úlohy zdrží o stejný čas celý projekt, zatímco každá jiná se může opozdit o svou rezervu.

## Časté omyly

- Kritická cesta je ta s nejvíce úlohami; je to však ta, která trvá nejdéle, a jediná dlouhá úloha převáží mnoho krátkých.
- Zkrácením kterékoli kritické úlohy se zkrátí projekt; když je však jiný řetěz stejně dlouhý, drží konec na místě dál.
- Rezerva patří jen své úloze; úlohy na jednom řetězu ji však sdílejí, a co spotřebuje první, to už dalším nezbude.

## Cvičení

- **trust-the-last-predecessor** · Nechte úlohu začít, když skončí předchůdce, na kterého se výpočet podíval naposled, ať ostatní říkají cokoli, výpočet spusťte a přečtěte si, které vlastnosti nezávislé orákulum označí. Které čekání je tu porušené?
- **finish-with-the-last-successor** · Ve zpětném průchodu nechte o nejpozdějším konci rozhodnout následovníka, na kterého se výpočet podíval naposled. Která úloha si teď myslí, že se může opozdit?
- **check-lies** · Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/critical-path?lang=cs) a spusťte níže
uvedený požadavek. Obě cesty z úlohy 0 do úlohy 3 trvají stejně dlouho, kritické jsou tedy všechny čtyři.
Zkraťte úlohu 1 a délka zůstane; získáte jen její rezervu. Zkraťte i úlohu 2 a konec se posune.

```json input
{"durations":[1,3,3,1],"edges":[[0,1],[0,2],[1,3],[2,3]]}
```

## Co kontroluje nezávislé orákulum

- `starts-are-longest-waits`: každá úloha začne, jakmile skončí nejdelší řetěz úloh, na které čeká
- `slack-is-what-does-no-harm`: každá úloha smí skončit tak pozdě, jak dovolí nejdelší řetěz po ní, její rezerva je čas mezi tím a kritické jsou úlohy, které žádnou nemají
- `a-path-explains-the-length`: délka je nejdelší řetěz úloh a cesta je takový řetěz, v němž každá úloha čeká na předchozí
- `two-passes-replay`: kroky jsou dopředný průchod v popsaném pořadí a zpětný v opačném, v každém jeden řádek na úlohu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že řetěz čekajících úloh omezuje délku každého rozvrhu zdola, takže rozvrh stejně dlouhý jako
takový řetěz je nejkratší a úlohy řetězu se v něm nemohou opozdit, a ověřuje toto osvědčení u každého
referenčního případu; nic nedokazuje, že takový řetěz vždy existuje, ani že algorithm.rhai počítá právě
tento model.

## Poznámky pro výuku

Naplánujte snídani: čaj, vejce, toast, stůl. Studenti najdou kritický řetěz citem a potom ho ověří oběma
průchody. První rozbité cvičení nechá úlohu začít dřív, než skončí jeden z jejích předchůdců. Druhé ponechá
začátky správně a vymyslí si rezervu tam, kde žádná není, což je dražší chyba.

## Přístupnost

Stopa je tabulka s jedním řádkem na úlohu a průchod: její začátek a konec. Kritické úlohy jsou vypsané čísly
a mají rezervu 0, nikdy jen jinou barvu. Tabule uvádí délku projektu a počet kritických úloh v textu a její
jezdce fungují z klávesnice.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"durations":[3,2,4,1,5,2,3],"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,6],[5,6]]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.critical-path) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/critical-path) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/critical-path?file=algorithms%2Fcritical-path%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"durations":[3,2,4,1,5,2,3],"edges":[[0,2],[1,2],[1,3],[2,4],[3,4],[3,5],[4,6],[5,6]]}' \| just capabilities invoke algoglyph.critical-path -` |
| HTTP | `POST /capabilities/algoglyph.critical-path/invoke` (`just capabilities http`) |
| MCP | `algoglyph_critical-path` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:84214d03bb53247a15ec7f16f49664186d8ae6e25635060708add1f74e0a2aa2` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/critical-path/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:6206e2635792fac76f17990661ef471f661b62f9944a0cafade0dc825ec556c5` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
