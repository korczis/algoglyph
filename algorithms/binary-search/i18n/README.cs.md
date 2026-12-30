---
# Derived by `node scripts/i18n.mjs --write` from algorithms/binary-search (i18n/*.md, algorithm.rhai, contract.json), algorithms/binary-search/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: binary-search
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Binární vyhledávání

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/binary-search?file=algorithms%2Fbinary-search%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Najde klíč ve vzestupně seřazeném seznamu tak, že udržuje interval, ve kterém klíč musí ležet, a
nahlíží doprostřed něj: klíč je buď právě tam, nebo může být jen v levé polovině, nebo jen v pravé.

## Proč na tom záleží

Vyhledání je nejčastější věc, kterou program dělá s daty, jež uchovává. Lineární průchod čte jeden
klíč po druhém, dokud nenarazí na hledaný: milion klíčů může stát milion čtení. Jakmile jsou klíče
seřazené, jediné porovnání s prostředním klíčem vyloučí polovinu z nich a na milion klíčů stačí
dvacet porovnání. Binární vyhledávání je nejmenší algoritmus, v němž práci odvádí invariant, a ne
náhoda. Stejná úvaha o půlení se vrací ve vyhledávacích stromech, v metodě půlení intervalu při
hledání kořenů rovnic i v příkazu `git bisect`.

## Jak to funguje

Každý řádek `steps` je jeden dotaz: interval `lo..hi`, prostředek `mid`, klíč, který tam leží, a
směr, kterým hledání pokračovalo. Každý dotaz interval rozpůlí, takže hledání stojí nejvýše
⌊lg n⌋ + 1 dotazů, ať klíč najde, nebo ne (`bound`); při nálezu může skončit dříve. Dotazy všech
možných hledání dohromady vykreslují implicitní vyvážený binární vyhledávací strom nad seznamem.

### Krok za krokem

1. Začněte s intervalem `lo = 0`, `hi = n − 1`: pokud klíč v seznamu je, leží uvnitř.
2. Dokud interval není prázdný (`lo ≤ hi`), podívejte se na jeho prostředek, `mid`.
3. Je-li na pozici `mid` hledaný klíč, skončete: nalezen na `mid`.
4. Je-li tam menší hodnota, klíč může ležet jen napravo: nastavte `lo = mid + 1`.
5. Je-li tam větší hodnota, klíč může ležet jen nalevo: nastavte `hi = mid − 1`.
6. Když je interval prázdný, klíč v seznamu není: index je −1.

Každý dotaz odstraní prozkoumaný prvek a nejméně polovinu zbytku, takže se interval nemůže zmenšovat
donekonečna a cyklus skončí.

```math
\mathit{mid} = \left\lfloor \frac{\mathit{lo} + \mathit{hi}}{2} \right\rfloor
```

Zkouší se střed obou konců intervalu, zaokrouhlený dolů.

## Předpoklady

- keys je seznam nejvýše 4096 celých čísel a key je celé číslo.
- Klíče jsou seřazené vzestupně; jen tehdy je zahozená polovina prokazatelně prázdná.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `key` | celé číslo | `31` |  | hledaný klíč |
| `keys` | seznam celých čísel | `[2, 3, 5, 7, … 15 položek]` | nejvýše 4096 položek | klíče ve vzestupném pořadí |

## Výstup

| Pole | Typ |
|---|---|
| `bound` | celé číslo |
| `found` | ano, nebo ne |
| `index` | celé číslo |
| `n` | celé číslo |
| `probes` | celé číslo |
| `steps` | seznam záznamů (hi, lo, mid, probe, value, went) |

## Složitost

**nejvýše ⌊lg n⌋ + 1 dotazů**

Mez počítá dotazy, ne sekundy: každý dotaz zbytek nejméně rozpůlí, takže pro n klíčů jich je
nejvýše ⌊lg n⌋ + 1. Pro 15 klíčů jsou to 4, pro 4096 klíčů 13 a zdvojnásobení seznamu stojí o jeden
dotaz víc. Neúspěšné hledání vždy projde celou cestu od kořene implicitního stromu k listu; úspěšné
může skončit cestou.

## Cíle učení

- Udržovat interval, který musí obsahovat klíč, a půlit jej dotazem na jeho prostředek.
- Pochopit, proč stačí nejvýše ⌊lg n⌋ + 1 dotazů, ať je klíč nalezen, nebo ne.
- Číst mapu dotazů jako implicitní vyvážený binární vyhledávací strom.

## Časté omyly

- Prostředek se zaokrouhlí nahoru nebo interval ponechá prozkoumaný prvek; obojí buď přeskočí klíč, nebo nikdy neskončí.
- Neúspěšné hledání stojí méně dotazů než úspěšné; ve skutečnosti stojí celých ⌊lg n⌋ + 1 dotazů na cestě, která na klíč nikdy nenarazí.
- Na pořadí klíčů nezáleží; úvaha, že polovinu lze zahodit, přitom vyžaduje vzestupné pořadí.

## Cvičení

- **skip-a-key** · Rozbijte hledání tak, aby přeskočilo pravého souseda prozkoumaného prvku, pak tohoto souseda vyhledejte a přečtěte si, který invariant nezávislé orákulum označí.
- **check-lies** · Totéž rozbité hledání, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, hledání přesto odmítne.

## Experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/binary-search?lang=cs),
zvolte **Step** a spusťte níže uvedený referenční požadavek. Posouvejte jezdcem a sledujte, jak se
interval kolem klíče uzavírá. Potom nastavte `key` na hodnotu, která v seznamu není (třeba 30), a
spočítejte dotazy: neúspěšné hledání vyčerpá celou mez. Nakonec seznam prodlužte na víc než 15 klíčů
a ověřte, že počet dotazů vzroste o jeden pokaždé, když se délka zdvojnásobí.

```json input
{"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47],"key":31}
```

## Co kontroluje nezávislé orákulum

- `found-index-holds-key`: na nalezeném indexu leží klíč
- `miss-is-real`: neúspěch znamená, že klíč v seznamu není, a jeho index je -1
- `agrees-with-linear-scan`: nalezeno, nebo nenalezeno přesně tak, jak říká lineární průchod
- `probes-within-bound`: nejvýše ⌊lg n⌋ + 1 dotazů a jejich počet se rovná délce stopy
- `trace-replays`: stopa je platné binární vyhledávání: každý dotaz míří doprostřed intervalu, který zbyl po předchozím

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro svůj vlastní model dokazuje, že výpočet skončí, že na nalezeném indexu leží klíč, že
neúspěch na vzestupném vstupu je skutečný a že platí mez počtu dotazů; nic nedokazuje, že
algorithm.rhai počítá právě tento model.

## Poznámky pro výuku

Nechte studenty před každým spuštěním odhadnout počet dotazů a zeptejte se, proč se prostředek
zaokrouhluje dolů a proč prozkoumaný prvek z intervalu vypadne: obě rozbitá cvičení odpovídají
protipříkladem, který nezávislé orákulum pojmenuje. Zdůrazněte předpoklad: na neseřazeném seznamu
algoritmus odpověď vrátí také, jen ta odpověď nic neznamená. Lean dokazuje model algoritmu; samotný
skript ověřují testy proti lineárnímu průchodu a ten rozdíl stojí za to vyslovit nahlas. Model
hledá v polootevřeném intervalu od `lo` po `hi`, které už do něj nepatří, kdežto skript a vzorec
používají uzavřený interval, do kterého `hi` patří.

## Přístupnost

Mapa dotazů kreslí klíče jako sloupce a hledaný klíč jako přerušovanou čáru, pod nimi pak jeden
řádek za každý dotaz: pruh nad intervalem, který je ještě ve hře, a tečku na prostředku, do kterého
se dotaz podíval, zelenou, když tam klíč leží. Nic se nesděluje jen barvou. Obrázek nese textový
popis (kolik klíčů, který klíč, kolik dotazů je zobrazeno), každá tečka jmenuje svůj dotaz,
interval, prostředek, hodnotu a směr a popisek pod obrázkem říká totéž o dotazu, na kterém stojí
jezdec. Pole `steps` ve výsledku nese tytéž řádky jako data, takže čtečka obrazovky může hledání
sledovat dotaz po dotazu. Jezdcem kroků lze pohybovat šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.binary-search) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/binary-search) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/binary-search?file=algorithms%2Fbinary-search%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"key":31,"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47]}' \| just capabilities invoke algoglyph.binary-search -` |
| HTTP | `POST /capabilities/algoglyph.binary-search/invoke` (`just capabilities http`) |
| MCP | `algoglyph_binary-search` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 3, `sha256:0ff5ff666384296bfcc203474ea92d82e79335db81a3d937ee1db8e491aa29ad` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/binary-search/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:ccd6b37c207ba7afa21992ef90849515ef7f1ea2128157e1389138482931329c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
