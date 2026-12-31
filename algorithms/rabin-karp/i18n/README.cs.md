---
# Derived by `node scripts/i18n.mjs --write` from algorithms/rabin-karp (i18n/*.md, algorithm.rhai, contract.json), algorithms/rabin-karp/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: rabin-karp
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Rabin–Karp

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/rabin-karp?file=algorithms%2Frabin-karp%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Najde každý výskyt vzoru v textu pomocí otisků: každé okno m znaků čte jako číslo o základu R modulo q, posouvá ho o jednu pozici v konstantní práci a znaky porovnává jen tam, kde se otisk okna rovná otisku vzoru.

## Proč na tom záleží

Rabin–Karp mění hledání v textu v aritmetiku: okno m znaků čte jako jedno číslo a číslo dalšího okna
plyne z předchozího v konstantní práci. Porovnat dvě čísla je levnější než porovnat m znaků, a tak se
znaky porovnávají jen tam, kde se čísla shodují. Je to nejjasnější místo, kde se naučit, co je otisk:
stejné řetězce mají vždy stejné otisky, různé obvykle ne, a vzácnou výjimku, falešný zásah, zaplatí
kontrola, nikdy špatná odpověď. Tentýž posouvaný otisk hledá zdvojené pasáže v dokumentech a dělí
soubory na bloky pro deduplikaci.

## Jak to funguje

Shoda otisků ještě není shoda: znaky se vždy porovnají dřív, než se výskyt ohlásí, takže základ a modul posouvají kolize, ale nikdy výskyty. Každý řádek `hits` je jedno okno, jehož otisk se rovná otisku vzoru, s počtem srovnání, která ho potvrdila nebo vyvrátila; `spurious` počítá vyvrácená okna, která malý modul jako 13 dělá častými. Vzor a první okno stojí každé m aktualizací otisku a každý posun jednu další, takže text o n znacích stojí n + m aktualizací při jakémkoli základu. `window_hashes` je otisk každého okna od pozice 0; hodnota znaku je jeho kódový bod Unicode.

### Krok za krokem

1. Přečti vzor jako číslo o základu R modulo q, znak po znaku Hornerovým schématem: m aktualizací otisku.
2. Stejně spočti otisk prvního okna textu: dalších m aktualizací.
3. Pokud se otisk okna rovná otisku vzoru, porovnávej jeho znaky jeden po druhém až k první neshodě; výskyt ohlas, jen když se shoduje všech m, jinak započti falešný zásah.
4. Posuň otisk o jednu pozici: odečti odcházející znak krát R^(m−1), vynásob R a přičti přicházející znak, vše modulo q: jedna aktualizace.
5. Opakuj kroky 3 a 4 až do posledního okna; celkem n + m aktualizací.

```math
g = (h - t_s R^{m-1}) \bmod q, \qquad h \leftarrow (g\,R + t_{s+m}) \bmod q
```

Odcházející znak t na místě s odejde se svou mocninou základu R. Co zbude, g, se posune o jednu číslici
a přičte se přicházející znak.

## Předpoklady

- text má nejvýše 2048 znaků, vzor 1 až 64, základ je celé číslo od 2 do 1024 a modul celé číslo od 2 do 1000003, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `modulus` | celé číslo | `13` | od 2, do 1000003 | prvočíslo rozprostře otisky nejlépe |
| `pattern` | text | `"been"` |  | vzor, 1 až 64 znaků |
| `radix` | celé číslo | `256` | od 2, do 1024 |  |
| `text` | text | `"it has not been easy,  but it has been worth it: we have been here before"` |  | prohledávaný text, nejvýše 2048 znaků |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `count` | celé číslo |
| `hash_hits` | celé číslo |
| `hash_updates` | celé číslo |
| `hits` | seznam záznamů (at, comparisons, hash, matched) |
| `m` | celé číslo |
| `matches` | seznam celých čísel |
| `n` | celé číslo |
| `pattern_hash` | celé číslo |
| `spurious` | celé číslo |
| `window_hashes` | seznam celých čísel |

## Složitost

**v průměru O(n + m); O(n m), když koliduje každé okno**

Mez počítá porovnání znaků a aktualizace otisku. Aktualizací je přesně n + m, ať je základ a modul
jakýkoli: m pro vzor, m pro první okno a jedna na posun. Porovnání závisejí na zásazích: každý výskyt
stojí m porovnání a každý falešný zásah tolik, kolik je třeba k nalezení první neshody. S velkým
prvočíselným modulem jsou falešné zásahy vzácné a očekávaná práce je O(n + m); s malinkým modulem jako
2 koliduje mnoho oken, a když koliduje každé okno se vzorem, který se skoro shoduje, roste práce na
O(n m).

## Cíle učení

- Čti každé okno jako číslo o základu R (výchozí základ 256) modulo prvočíslo q a posuň ho o jednu pozici v konstantní práci.
- Porovnávej znaky, jen když se otisk okna rovná otisku vzoru, takže se žádný výskyt neohlásí falešně.
- Sleduj, jak malý modul jako 13 dělá falešné zásahy otisku a kolik porovnání stojí.

## Časté omyly

- Shoda otisků není shoda; znaky se vždy porovnají dřív, než se výskyt ohlásí.

## Cvičení

- **count-the-spurious-hits** · Než to spustíš, odhadni, kolik oken s otiskem jako "been" modulo 13 jsou skutečné výskyty; pak to spusť a přečti každý řádek zásahu, jeho srovnání a zda se shodl.
- **trust-the-hash** · Pokaz potvrzení tak, aby se každý zásah otisku ohlásil jako výskyt bez porovnání znaků, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **roll-the-wrong-character** · Pokaz posun tak, aby se hodnota vstupujícího znaku počítala o jedna vyšší. Spusť to a přečti, která vlastnost jmenuje otisky oken; pak ověř, zda se ztratil nějaký výskyt.
- **forget-a-slide-update** · Vynech aktualizaci otisku při posunu z počtu. Výskyty jsou stále správné; spusť to a přečti, který počet orákulum odmítne.
- **check-lies** · Tytéž nepotvrzené zásahy, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/rabin-karp), zvol **Krok** a spusť
referenční požadavek níže, pak čti každý zásah: okno, jeho otisk, porovnané znaky a zda se shodl.
Potom zvyš modul na 1000003 a spusť znovu: falešný zásah zmizí a tři výskyty zůstanou. Nakonec nastav
základ na 2 a ověř, že výskyty jsou stále tytéž tři.

```json input
{"text":"it has not been easy, but it has been worth it: we have been here before","pattern":"been","radix":256,"modulus":13}
```

## Co kontroluje nezávislé orákulum

- `rabin-karp-matches-naive`: výskyty jsou přesně ty posuny, které najde naivní prohledání každé pozice, včetně překryvů
- `rabin-karp-hashes-are-horner`: otisk vzoru i každého okna se rovná číslu jeho znaků o základu R modulo q, přepočtenému Hornerovým schématem bez posouvání
- `rabin-karp-hits-replay`: jeden typovaný řádek na každé okno, jehož otisk se rovná otisku vzoru, v pořadí, každý přehraný proti textu (výskyt nebo falešný zásah, porovnané znaky), a součty řádků jsou celkové počty
- `rabin-karp-updates-are-n-plus-m`: vzor i první okno stojí každé m aktualizací otisku a každý posun jednu další: celkem n + m, a m, když je vzor delší než text

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro svůj vlastní model nad kódovými body dokazuje, že otisk s redukcí v každém kroku je hodnota okna redukovaná jednou a že zásahy potvrzené znak po znaku jsou přesně výskyty naivního prohledání, a každý referenční případ včetně posouvaných otisků vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, že posouvání je obecně správné, ani jeho počty.

## Poznámky pro výuku

Nech žáky před spuštěním odhadnout, zda menší modul může někdy ztratit výskyt; odpověď je ne, protože
stejná okna mají stejné otisky, a soubor v Leanu to pro svůj model přesně dokazuje. Pokažená cvičení
jsou vybraná tak, aby oddělila obě poloviny myšlenky: důvěra v otisk bez porovnání ohlásí falešné
výskyty, kdežto špatný posun poškodí otisky a může ztratit skutečné výskyty. Řekni nahlas, co soubor v
Leanu dokazuje: že v jeho vlastním modelu jsou zásahy potvrzené znak po znaku přesně naivní výskyty,
ne že toto Rhai počítá tento model; Rhai je ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na zásah otisku: tenkou šedou čáru za text a pruh nad oknem, které zasáhlo,
zelený, když se jeho znaky shodovaly, a jantarový, když byl zásah falešný. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo zásahu, jeho okno, otisk, porovnání a zda šlo o výskyt, nebo
falešný zásah, slovy a čísly. `hits` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky
může hledání sledovat zásah po zásahu. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"modulus":13,"pattern":"been","radix":256,"text":"it has not been easy, but it has been worth it: we have been here before"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.rabin-karp) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/rabin-karp) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/rabin-karp?file=algorithms%2Frabin-karp%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"modulus":13,"pattern":"been","radix":256,"text":"it has not been easy, but it has been worth it: we have been here before"}' \| just capabilities invoke algoglyph.rabin-karp -` |
| HTTP | `POST /capabilities/algoglyph.rabin-karp/invoke` (`just capabilities http`) |
| MCP | `algoglyph_rabin-karp` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:6f8b87aa2bd859cb7a1a47e1a152e68eb5c1d371a73a83cb89c928f8d207548b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/rabin-karp/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:714f04f660d69672bc8acb45010045c6f3a23668e1b153b4b82afe65c0a9c228` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
