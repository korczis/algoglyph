---
# Derived by `node scripts/i18n.mjs --write` from algorithms/knuth-morris-pratt (i18n/*.md, algorithm.rhai, contract.json), algorithms/knuth-morris-pratt/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: knuth-morris-pratt
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Knuth–Morris–Pratt

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt?file=algorithms%2Fknuth-morris-pratt%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Najde každý výskyt vzoru v textu, aniž by se v textu kdy vracel: nejdřív porovná vzor sám se sebou a vyplní jeho prefixovou funkci, pak po neshodě posune vzor tak, aby znaky, o kterých už ví, že se shodují, se shodovaly dál.

## Proč na tom záleží

Knuth–Morris–Pratt je hledání v textu, které nikdy nečte znak textu dvakrát zbytečně: po neshodě
hrubá síla posune vzor o jedno místo a začne znovu, kdežto KMP už ví, který ze shodných znaků může být
ještě začátkem výskytu. Ta znalost je prefixová funkce, spočtená jednou jen ze vzoru tak, že se vzor
porovná sám se sebou. Je to nejjasnější místo, kde se naučit, co je hranice, a první vyhledávač v
lineárním čase; tatáž myšlenka automatu prochází algoritmem Aho–Corasick, regulárními výrazy a filtry
proudů dat.

## Jak to funguje

`pi[q]` je délka nejdelšího vlastního prefixu `pattern[0..=q]`, který je zároveň jeho sufixem. Každý řádek `slides` je jeden posun po neshodě při hledání: pozice v textu, počet znaků shodných před ní a počet znaků `pi`, které zůstanou. Prefixová funkce stojí nejvýše 2m porovnání znaků a hledání nejvýše 2n: každý znak textu se porovná alespoň jednou a každé další porovnání zaplatí posun, který nemůže vrátit víc shodných znaků, než se jich shodovalo. Hrubá síla může na opakujícím se textu stát n·m. `matches` jsou počáteční pozice, číslované od 0.

### Krok za krokem

1. Vyplň prefixovou funkci: pro každou pozici q vzoru je pi[q] nejdelší vlastní prefix pattern[0..=q], který je zároveň jeho sufixem, nalezený prodloužením předchozí hranice nebo ústupem ke kratší.
2. Čti text zleva doprava a pamatuj si q, počet dosud shodných znaků vzoru.
3. Porovnej další znak textu s pattern[q]: při shodě q vzroste o jedna.
4. Při neshodě s q > 0 posuň vzor tak, aby zůstalo shodných pi[q − 1] znaků, a porovnej tentýž znak textu znovu; při q = 0 pokračuj dalším znakem textu.
5. Když q dosáhne m, ohlas výskyt na aktuální pozici minus m + 1 a ponech shodných pi[m − 1] znaků, aby se našly i překrývající se výskyty.

```math
u_k = p_0 \ldots p_{k-1}, \qquad v_k = p_{q-k+1} \ldots p_q, \qquad \pi_q = \max \{ k \le q : u_k = v_k \}
```

Prefixová funkce v místě q je největší k, pro které se u, prvních k znaků vzoru p, rovná v, posledním k
znakům části končící v q.

## Předpoklady

- text má nejvýše 2048 znaků a vzor 1 až 64, tedy deklarované meze balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `pattern` | text | `"ababc"` |  | vzor, 1 až 64 znaků |
| `text` | text | `"abababcabababcababcababababc"` |  | prohledávaný text, nejvýše 2048 znaků |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `count` | celé číslo |
| `m` | celé číslo |
| `matches` | seznam celých čísel |
| `n` | celé číslo |
| `pi` | seznam celých čísel |
| `prefix_comparisons` | celé číslo |
| `search_comparisons` | celé číslo |
| `slides` | seznam záznamů (at, kept, matched) |

## Složitost

**O(n + m) porovnání: nejvýše 2n při hledání a 2m v prefixové funkci**

Mez počítá porovnání znaků včetně těch v prefixové funkci. Každý znak textu se porovná alespoň jednou
a každé další porovnání téhož znaku následuje po posunu, který vrátí shodné znaky; nelze jich vrátit
víc, než se jich shodovalo, takže hledání udělá n až 2n porovnání. Prefixová funkce je tentýž argument
na vzoru: nejvýše 2m. Hrubá síla může na opakujícím se textu, jako je řada písmen a se vzorem a…ab,
porovnat n·m krát; KMP zůstane pod 2n + 2m na každém vstupu.

## Cíle učení

- Vyplň prefixovou funkci porovnáním vzoru se sebou samým, kde pi[q] je nejdelší vlastní prefix pattern[0..q], který je zároveň jeho sufixem.
- Posuň vzor po neshodě tak, aby se pi[q − 1] znaků stále shodovalo, a v textu se nikdy nevracej.
- Sleduj, jak počet na vstupu Repetitive zůstává lineární, kdežto u hrubé síly roste jako n².

## Časté omyly

## Cvičení

- **predict-the-prefix-function** · Než to spustíš, napiš si pi pro vzor aabaab, tedy nejdelší vlastní hranici každého prefixu; pak to spusť, porovnej a přečti každý posun při hledání.
- **restart-after-a-mismatch** · Pokaz posun tak, aby neshoda zahodila všechny shodné znaky jako u hrubé síly, ale bez návratu v textu. Spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **forget-the-borders** · Pokaz prefixovou funkci tak, aby nezaznamenala žádnou hranici, spusť to a přečti, která vlastnost jmenuje pi a zda výskyty přežijí.
- **check-lies** · Tentýž restart po neshodě, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt), zvol **Krok** a
spusť referenční požadavek níže, pak čti každý posun: pozici neshody v textu, znaky shodné před ní a
znaky, které zůstanou. Potom změň vzor na aabaab a porovnej pi s hranicemi, které najdeš ručně.
Nakonec hledej aaab v řadě písmen a zakončené b a ověř, že hledání porovná méně než 2n krát.

```json input
{"text":"abababcabababcababcababababc","pattern":"ababc"}
```

## Co kontroluje nezávislé orákulum

- `kmp-matches-naive`: výskyty jsou přesně ty posuny, které najde naivní prohledání každé pozice, včetně překryvů
- `kmp-prefix-function-is-borders`: každé pi[q] je délka nejdelšího vlastního prefixu pattern[0..=q], který je zároveň jeho sufixem, nalezená zkoušením každé délky
- `kmp-slides-replay`: jeden typovaný řádek na každý posun, v pořadí: po shodných znacích, které se s textem opravdu shodují, neshoda na té pozici textu a ponechání pi z nich; řádky jsou tytéž jako u referenčního hledání
- `kmp-comparisons-match-reference`: počty porovnání prefixové funkce a hledání se rovnají počtům referenčního KMP napsaného odděleně od balíčku a dávají v součtu celkový počet
- `kmp-comparisons-within-bounds`: hledání porovnává n až 2n krát a prefixová funkce nejvýše 2m krát: O(n + m)

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho definice nejdelší hranice dává vlastní hranici, která není kratší než žádná jiná, a každý referenční případ vyjadřuje v Leanu, kde se výskyty jeho modelu KMP rovnají výskytům naivního prohledání a jeho prefixová funkce se rovná definici; nic nedokazuje, že algorithm.rhai počítá tento model, že je model správný i mimo tyto případy, ani jeho počty.

## Poznámky pro výuku

Nech žáky ručně napsat prefixovou funkci krátkého vzoru, než ho spustí; nejdelší hranice každého
prefixu je celá myšlenka. Pokažená cvičení jsou vybraná tak, aby výstup mohl vypadat věrohodně: restart
od nuly po neshodě stále najde některé výskyty, ale mine ty, které překrývají částečnou shodu, a
prefixová funkce bez hranic ukazuje, jak na ní výskyty závisejí. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho definice hranice dává nejdelší vlastní hranici a že na referenčních případech se jeho
model KMP shoduje s naivním prohledáním i s tou definicí, ne že toto Rhai počítá tento model; Rhai je
ověřeno shodou s orákulem a referenčními případy.

## Přístupnost

Obrázek kreslí jeden řádek na posun: šedý úsek nad znaky shodnými před neshodou, zelený úsek nad
částí, kterou prefixová funkce ponechá, a jantarovou značku na pozici neshody v textu. Nic není řečeno
jen barvou, protože popisek pod obrázkem uvádí číslo posunu, pozici v textu, počet shodných a
ponechaných znaků slovy a čísly. `slides` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může hledání sledovat posun po posunu. Posuvník Krok se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"pattern":"ababc","text":"abababcabababcababcababababc"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.knuth-morris-pratt) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/knuth-morris-pratt) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt?file=algorithms%2Fknuth-morris-pratt%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"pattern":"ababc","text":"abababcabababcababcababababc"}' \| just capabilities invoke algoglyph.knuth-morris-pratt -` |
| HTTP | `POST /capabilities/algoglyph.knuth-morris-pratt/invoke` (`just capabilities http`) |
| MCP | `algoglyph_knuth-morris-pratt` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:96b0a17f0522c37b938d1f491227dce6b03e50b2d1f860af4943334b3a8d0e9b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/knuth-morris-pratt/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2b81ac63ea030f11916d76506e3224f780904021c1523eaa531574e12daef157` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
