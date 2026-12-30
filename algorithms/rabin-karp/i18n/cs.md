---
schema: algoglyph.i18n/v1
id: rabin-karp
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
identical:
  - title
translates:
  title: "sha256:56df1b7873891c6c"
  summary: "sha256:03ba70f28e148b09"
  explanation: "sha256:af4ec4c2d8856b44"
  complexity: "sha256:3ba30690bd7fb4d4"
  exercise.count-the-spurious-hits: "sha256:7b0182d0a94a262b"
  exercise.trust-the-hash: "sha256:c220964ab085eb09"
  exercise.roll-the-wrong-character: "sha256:81a52edeaa375e81"
  exercise.forget-a-slide-update: "sha256:badd82bb7658f786"
  exercise.check-lies: "sha256:a1a3e62d19815664"
  precondition.rabin-karp-request: "sha256:1ec163041d868ae2"
  property.rabin-karp-matches-naive: "sha256:f30c4dc081cd70f8"
  property.rabin-karp-hashes-are-horner: "sha256:03858e161de80837"
  property.rabin-karp-hits-replay: "sha256:0cbdeec8c026daeb"
  property.rabin-karp-updates-are-n-plus-m: "sha256:5fb64c96f262bb6e"
  formal.scope: "sha256:a9a2e3cefd3e55f5"
  param.modulus: "sha256:766b0e7d5c8d3821"
  param.pattern: "sha256:0801e1095dceb11e"
  param.text: "sha256:233446af48a5d48d"
  motivation: "sha256:0bf3e81e35e13d1b"
  steps: "sha256:b264cb03bdff98c0"
  complexity-interpretation: "sha256:c439dbbe36acfb2b"
  experiment: "sha256:68c21a2581491835"
  teaching: "sha256:a4d87b1c4a2663ef"
  accessibility: "sha256:193a1276288e7959"
  objective.roll-the-window: "sha256:5f02d82fc8d60f8c"
  objective.compare-on-a-hit: "sha256:c731fab1a8ac0998"
  objective.small-modulus: "sha256:3a372f96f5da181f"
  misconception.hash-is-a-match: "sha256:76e5db5ab910a53b"
---

## title

Rabin–Karp

## summary

Najde každý výskyt vzoru v textu pomocí otisků: každé okno m znaků čte jako číslo o základu R modulo q, posouvá ho o jednu pozici v konstantní práci a znaky porovnává jen tam, kde se otisk okna rovná otisku vzoru.

## explanation

Shoda otisků ještě není shoda: znaky se vždy porovnají dřív, než se výskyt ohlásí, takže základ a modul posouvají kolize, ale nikdy výskyty. Každý řádek `hits` je jedno okno, jehož otisk se rovná otisku vzoru, s počtem srovnání, která ho potvrdila nebo vyvrátila; `spurious` počítá vyvrácená okna, která malý modul jako 13 dělá častými. Vzor a první okno stojí každé m aktualizací otisku a každý posun jednu další, takže text o n znacích stojí n + m aktualizací při jakémkoli základu. `window_hashes` je otisk každého okna od pozice 0; hodnota znaku je jeho kódový bod Unicode.

## complexity

v průměru O(n + m); O(n m), když koliduje každé okno

## exercise.count-the-spurious-hits

Než to spustíš, odhadni, kolik oken s otiskem jako "been" modulo 13 jsou skutečné výskyty; pak to spusť a přečti každý řádek zásahu, jeho srovnání a zda se shodl.

## exercise.trust-the-hash

Pokaz potvrzení tak, aby se každý zásah otisku ohlásil jako výskyt bez porovnání znaků, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.roll-the-wrong-character

Pokaz posun tak, aby se hodnota vstupujícího znaku počítala o jedna vyšší. Spusť to a přečti, která vlastnost jmenuje otisky oken; pak ověř, zda se ztratil nějaký výskyt.

## exercise.forget-a-slide-update

Vynech aktualizaci otisku při posunu z počtu. Výskyty jsou stále správné; spusť to a přečti, který počet orákulum odmítne.

## exercise.check-lies

Tytéž nepotvrzené zásahy, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.rabin-karp-request

text má nejvýše 2048 znaků, vzor 1 až 64, základ je celé číslo od 2 do 1024 a modul celé číslo od 2 do 1000003, tedy deklarované meze balíčku.

## property.rabin-karp-matches-naive

výskyty jsou přesně ty posuny, které najde naivní prohledání každé pozice, včetně překryvů

## property.rabin-karp-hashes-are-horner

otisk vzoru i každého okna se rovná číslu jeho znaků o základu R modulo q, přepočtenému Hornerovým schématem bez posouvání

## property.rabin-karp-hits-replay

jeden typovaný řádek na každé okno, jehož otisk se rovná otisku vzoru, v pořadí, každý přehraný proti textu (výskyt nebo falešný zásah, porovnané znaky), a součty řádků jsou celkové počty

## property.rabin-karp-updates-are-n-plus-m

vzor i první okno stojí každé m aktualizací otisku a každý posun jednu další: celkem n + m, a m, když je vzor delší než text

## formal.scope

Lean pro svůj vlastní model nad kódovými body dokazuje, že otisk s redukcí v každém kroku je hodnota okna redukovaná jednou a že zásahy potvrzené znak po znaku jsou přesně výskyty naivního prohledání, a každý referenční případ včetně posouvaných otisků vyjadřuje v Leanu; nic nedokazuje, že algorithm.rhai počítá tento model, že posouvání je obecně správné, ani jeho počty.

## param.modulus

prvočíslo rozprostře otisky nejlépe

## param.pattern

vzor, 1 až 64 znaků

## param.text

prohledávaný text, nejvýše 2048 znaků

## motivation

Rabin–Karp mění hledání v textu v aritmetiku: okno m znaků čte jako jedno číslo a číslo dalšího okna
plyne z předchozího v konstantní práci. Porovnat dvě čísla je levnější než porovnat m znaků, a tak se
znaky porovnávají jen tam, kde se čísla shodují. Je to nejjasnější místo, kde se naučit, co je otisk:
stejné řetězce mají vždy stejné otisky, různé obvykle ne, a vzácnou výjimku, falešný zásah, zaplatí
kontrola, nikdy špatná odpověď. Tentýž posouvaný otisk hledá zdvojené pasáže v dokumentech a dělí
soubory na bloky pro deduplikaci.

## steps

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

## complexity-interpretation

Mez počítá porovnání znaků a aktualizace otisku. Aktualizací je přesně n + m, ať je základ a modul
jakýkoli: m pro vzor, m pro první okno a jedna na posun. Porovnání závisejí na zásazích: každý výskyt
stojí m porovnání a každý falešný zásah tolik, kolik je třeba k nalezení první neshody. S velkým
prvočíselným modulem jsou falešné zásahy vzácné a očekávaná práce je O(n + m); s malinkým modulem jako
2 koliduje mnoho oken, a když koliduje každé okno se vzorem, který se skoro shoduje, roste práce na
O(n m).

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/rabin-karp), zvol **Step** a spusť
referenční požadavek níže, pak čti každý zásah: okno, jeho otisk, porovnané znaky a zda se shodl.
Potom zvyš modul na 1000003 a spusť znovu: falešný zásah zmizí a tři výskyty zůstanou. Nakonec nastav
základ na 2 a ověř, že výskyty jsou stále tytéž tři.

```json input
{"text":"it has not been easy, but it has been worth it: we have been here before","pattern":"been","radix":256,"modulus":13}
```

## teaching

Nech žáky před spuštěním odhadnout, zda menší modul může někdy ztratit výskyt; odpověď je ne, protože
stejná okna mají stejné otisky, a soubor v Leanu to pro svůj model přesně dokazuje. Pokažená cvičení
jsou vybraná tak, aby oddělila obě poloviny myšlenky: důvěra v otisk bez porovnání ohlásí falešné
výskyty, kdežto špatný posun poškodí otisky a může ztratit skutečné výskyty. Řekni nahlas, co soubor v
Leanu dokazuje: že v jeho vlastním modelu jsou zásahy potvrzené znak po znaku přesně naivní výskyty,
ne že toto Rhai počítá tento model; Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na zásah otisku: tenkou šedou čáru za text a pruh nad oknem, které zasáhlo,
zelený, když se jeho znaky shodovaly, a jantarový, když byl zásah falešný. Nic není řečeno jen barvou,
protože popisek pod obrázkem uvádí číslo zásahu, jeho okno, otisk, porovnání a zda šlo o výskyt, nebo
falešný zásah, slovy a čísly. `hits` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky
může hledání sledovat zásah po zásahu. Posuvník Step se ovládá šipkami.

## objective.roll-the-window

Čti každé okno jako číslo o základu R (výchozí základ 256) modulo prvočíslo q a posuň ho o jednu pozici v konstantní práci.

## objective.compare-on-a-hit

Porovnávej znaky, jen když se otisk okna rovná otisku vzoru, takže se žádný výskyt neohlásí falešně.

## objective.small-modulus

Sleduj, jak malý modul jako 13 dělá falešné zásahy otisku a kolik porovnání stojí.

## misconception.hash-is-a-match

Shoda otisků není shoda; znaky se vždy porovnají dřív, než se výskyt ohlásí.
