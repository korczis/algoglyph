---
schema: algoglyph.i18n/v1
id: knuth-morris-pratt
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
identical:
  - title
translates:
  title: "sha256:9e574a4f56299143"
  summary: "sha256:58666bf2fe2d0158"
  explanation: "sha256:20ea24a0d35e0e16"
  complexity: "sha256:88d5a0107a6ec3df"
  exercise.predict-the-prefix-function: "sha256:16cbe7bc48a42fec"
  exercise.restart-after-a-mismatch: "sha256:5906f25150fddd1d"
  exercise.forget-the-borders: "sha256:b74961bd151c12c0"
  exercise.check-lies: "sha256:0b927d3ee8ea63f5"
  precondition.kmp-request: "sha256:9d5e8c0478299c8c"
  property.kmp-matches-naive: "sha256:f30c4dc081cd70f8"
  property.kmp-prefix-function-is-borders: "sha256:62c1b7c4bca8cbb0"
  property.kmp-slides-replay: "sha256:b34bb6995fc7debb"
  property.kmp-comparisons-match-reference: "sha256:d625757bcf7b8fe6"
  property.kmp-comparisons-within-bounds: "sha256:1b0142771a2c83a6"
  formal.scope: "sha256:2b19eecd34b77bcb"
  param.pattern: "sha256:0801e1095dceb11e"
  param.text: "sha256:233446af48a5d48d"
  motivation: "sha256:0cdfd4cc4611fa86"
  steps: "sha256:058ea0eac236347b"
  complexity-interpretation: "sha256:cc22a92a17f4ee24"
  experiment: "sha256:2a3b1bf3fffbb366"
  teaching: "sha256:db9e5d20130bb4e1"
  accessibility: "sha256:05df1c3e81c29eac"
  objective.fill-the-prefix-function: "sha256:0fe5afd1b2be8fdf"
  objective.slide-never-back: "sha256:247a7f9cb0763db0"
  objective.linear-on-repetitive: "sha256:1a26bc126ad2fe79"
---

## title

Knuth–Morris–Pratt

## summary

Najde každý výskyt vzoru v textu, aniž by se v textu kdy vracel: nejdřív porovná vzor sám se sebou a vyplní jeho prefixovou funkci, pak po neshodě posune vzor tak, aby znaky, o kterých už ví, že se shodují, se shodovaly dál.

## explanation

`pi[q]` je délka nejdelšího vlastního prefixu `pattern[0..=q]`, který je zároveň jeho sufixem. Každý řádek `slides` je jeden posun po neshodě při hledání: pozice v textu, počet znaků shodných před ní a počet znaků `pi`, které zůstanou. Prefixová funkce stojí nejvýše 2m porovnání znaků a hledání nejvýše 2n: každý znak textu se porovná alespoň jednou a každé další porovnání zaplatí posun, který nemůže vrátit víc shodných znaků, než se jich shodovalo. Hrubá síla může na opakujícím se textu stát n·m. `matches` jsou počáteční pozice, číslované od 0.

## complexity

O(n + m) porovnání: nejvýše 2n při hledání a 2m v prefixové funkci

## exercise.predict-the-prefix-function

Než to spustíš, napiš si pi pro vzor aabaab, tedy nejdelší vlastní hranici každého prefixu; pak to spusť, porovnej a přečti každý posun při hledání.

## exercise.restart-after-a-mismatch

Pokaz posun tak, aby neshoda zahodila všechny shodné znaky jako u hrubé síly, ale bez návratu v textu. Spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.forget-the-borders

Pokaz prefixovou funkci tak, aby nezaznamenala žádnou hranici, spusť to a přečti, která vlastnost jmenuje pi a zda výskyty přežijí.

## exercise.check-lies

Tentýž restart po neshodě, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.kmp-request

text má nejvýše 2048 znaků a vzor 1 až 64, tedy deklarované meze balíčku.

## property.kmp-matches-naive

výskyty jsou přesně ty posuny, které najde naivní prohledání každé pozice, včetně překryvů

## property.kmp-prefix-function-is-borders

každé pi[q] je délka nejdelšího vlastního prefixu pattern[0..=q], který je zároveň jeho sufixem, nalezená zkoušením každé délky

## property.kmp-slides-replay

jeden typovaný řádek na každý posun, v pořadí: po shodných znacích, které se s textem opravdu shodují, neshoda na té pozici textu a ponechání pi z nich; řádky jsou tytéž jako u referenčního hledání

## property.kmp-comparisons-match-reference

počty porovnání prefixové funkce a hledání se rovnají počtům referenčního KMP napsaného odděleně od balíčku a dávají v součtu celkový počet

## property.kmp-comparisons-within-bounds

hledání porovnává n až 2n krát a prefixová funkce nejvýše 2m krát: O(n + m)

## formal.scope

Lean dokazuje, že jeho definice nejdelší hranice dává vlastní hranici, která není kratší než žádná jiná, a každý referenční případ vyjadřuje v Leanu, kde se výskyty jeho modelu KMP rovnají výskytům naivního prohledání a jeho prefixová funkce se rovná definici; nic nedokazuje, že algorithm.rhai počítá tento model, že je model správný i mimo tyto případy, ani jeho počty.

## param.pattern

vzor, 1 až 64 znaků

## param.text

prohledávaný text, nejvýše 2048 znaků

## motivation

Knuth–Morris–Pratt je hledání v textu, které nikdy nečte znak textu dvakrát zbytečně: po neshodě
hrubá síla posune vzor o jedno místo a začne znovu, kdežto KMP už ví, který ze shodných znaků může být
ještě začátkem výskytu. Ta znalost je prefixová funkce, spočtená jednou jen ze vzoru tak, že se vzor
porovná sám se sebou. Je to nejjasnější místo, kde se naučit, co je hranice, a první vyhledávač v
lineárním čase; tatáž myšlenka automatu prochází algoritmem Aho–Corasick, regulárními výrazy a filtry
proudů dat.

## steps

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

## complexity-interpretation

Mez počítá porovnání znaků včetně těch v prefixové funkci. Každý znak textu se porovná alespoň jednou
a každé další porovnání téhož znaku následuje po posunu, který vrátí shodné znaky; nelze jich vrátit
víc, než se jich shodovalo, takže hledání udělá n až 2n porovnání. Prefixová funkce je tentýž argument
na vzoru: nejvýše 2m. Hrubá síla může na opakujícím se textu, jako je řada písmen a se vzorem a…ab,
porovnat n·m krát; KMP zůstane pod 2n + 2m na každém vstupu.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/knuth-morris-pratt), zvol **Step** a
spusť referenční požadavek níže, pak čti každý posun: pozici neshody v textu, znaky shodné před ní a
znaky, které zůstanou. Potom změň vzor na aabaab a porovnej pi s hranicemi, které najdeš ručně.
Nakonec hledej aaab v řadě písmen a zakončené b a ověř, že hledání porovná méně než 2n krát.

```json input
{"text":"abababcabababcababcababababc","pattern":"ababc"}
```

## teaching

Nech žáky ručně napsat prefixovou funkci krátkého vzoru, než ho spustí; nejdelší hranice každého
prefixu je celá myšlenka. Pokažená cvičení jsou vybraná tak, aby výstup mohl vypadat věrohodně: restart
od nuly po neshodě stále najde některé výskyty, ale mine ty, které překrývají částečnou shodu, a
prefixová funkce bez hranic ukazuje, jak na ní výskyty závisejí. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho definice hranice dává nejdelší vlastní hranici a že na referenčních případech se jeho
model KMP shoduje s naivním prohledáním i s tou definicí, ne že toto Rhai počítá tento model; Rhai je
ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na posun: šedý úsek nad znaky shodnými před neshodou, zelený úsek nad
částí, kterou prefixová funkce ponechá, a jantarovou značku na pozici neshody v textu. Nic není řečeno
jen barvou, protože popisek pod obrázkem uvádí číslo posunu, pozici v textu, počet shodných a
ponechaných znaků slovy a čísly. `slides` ve výsledku drží tytéž řádky jako data, takže čtečka
obrazovky může hledání sledovat posun po posunu. Posuvník Step se ovládá šipkami.

## objective.fill-the-prefix-function

Vyplň prefixovou funkci porovnáním vzoru se sebou samým, kde pi[q] je nejdelší vlastní prefix pattern[0..q], který je zároveň jeho sufixem.

## objective.slide-never-back

Posuň vzor po neshodě tak, aby se pi[q − 1] znaků stále shodovalo, a v textu se nikdy nevracej.

## objective.linear-on-repetitive

Sleduj, jak počet na vstupu Repetitive zůstává lineární, kdežto u hrubé síly roste jako n².
