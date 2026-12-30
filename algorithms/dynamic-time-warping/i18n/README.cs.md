---
# Derived by `node scripts/i18n.mjs --write` from algorithms/dynamic-time-warping (i18n/*.md, algorithm.rhai, contract.json), algorithms/dynamic-time-warping/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: dynamic-time-warping
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Dynamické borcení času

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping?file=algorithms%2Fdynamic-time-warping%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Borcená vzdálenost dvou řad a cesta, která ji dosahuje: vyplň matici nasčítaných cen sloupec po sloupci uvnitř pásma Sakoe–Chiba (každá buňka má svou cenu |a[i] − b[j]| plus nejmenší z cen tří předchůdců) a pak zpětně sleduj optimální cestu od poslední dvojice.

## Proč na tom záleží

Dva záznamy téhož pohybu nikdy nemají stejné tempo: sportovec udeří pomaleji než trenér, řečník
protáhne slabiku, senzor vzorkuje pozdě. Porovnání snímek po snímku hodnotí rytmus, ne tvar.
Dynamické borcení času přiřadí každému snímku jedné řady ten snímek druhé, kterému odpovídá, a sečte
rozdíly těchto dvojic, takže hodnocení měří formu. Je to standardní způsob, jak porovnat gesta, řeč
a záznamy senzorů se šablonou.

## Jak to funguje

Buňka (i, j) leží v pásmu, když |i − j·(M − 1)/(N − 1)| ≤ band, stejně jako na ploše. `cells` počítá spočtené buňky; `path` drží dvojice od (0, 0) do (M − 1, N − 1), každou s vlastní cenou a průběžným součtem, a zpětné sledování dává při shodě cen přednost diagonále, pak kroku v `a`, pak kroku v `b`. `distance` je poslední součet a `per_step` vzdálenost dělená délkou cesty. Používá se jen sčítání, odčítání, absolutní hodnota, porovnání a jedno dělení, takže čísla jsou na každém stroji stejná.

### Krok za krokem

1. Polož obě řady podél stran matice M × N; buňka `(i, j)` páruje snímek `i` z `a` se snímkem `j` z `b`.
2. Ponech jen buňky uvnitř pásma Sakoe–Chiba kolem diagonály.
3. Plň matici sloupec po sloupci: každá buňka stojí rozdíl svých dvou snímků plus nejmenší nasčítanou cenu ze svých tří předchůdců, pod ní, vlevo a šikmo.
4. Poslední buňka drží borcenou vzdálenost.
5. Sleduj cestu zpět od poslední buňky k `(0, 0)`, vždy k nejlevnějšímu předchůdci, při shodě s předností diagonály.

```math
\left\lvert i - j\,\frac{M - 1}{N - 1} \right\rvert \le R
```

Buňka je uvnitř pásma, když je její řádek i nejvýše o poloměr R, `band`, od diagonály v jejím sloupci j.

```math
x = D_{i-1,j}, \qquad y = D_{i,j-1}, \qquad z = D_{i-1,j-1}, \qquad D_{i,j} = \lvert a_i - b_j \rvert + \min(x, y, z)
```

Nasčítaná cena D buňky je rozdíl jejích dvou snímků plus nejmenší cena z jejích tří předchůdců x, y a z.

## Předpoklady

- a a b jsou seznamy 2 až 128 čísel v rozsahu ±1e6, tedy deklarované meze balíčku.
- band je celé číslo od 0 do 256, jehož pásmo Sakoe–Chiba obsahuje borcenou cestu od první dvojice k poslední.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `a` | seznam čísel | `[0, 1.5, 3.25, 4, … 7 položek]` | nejvýše 128 položek | první řada (šablona), 2 až 128 hodnot v rozsahu ±1e6 |
| `b` | seznam čísel | `[0, 0.25, 1.5, 3, … 9 položek]` | nejvýše 128 položek | druhá řada (pokus), 2 až 128 hodnot v rozsahu ±1e6 |
| `band` | celé číslo | `3` | od 0, do 256 | poloměr pásma Sakoe–Chiba: jak daleko, ve snímcích a, se cesta smí vzdálit od diagonály |

## Výstup

| Pole | Typ |
|---|---|
| `cells` | celé číslo |
| `distance` | číslo |
| `path` | seznam záznamů (cost, i, j, total) |
| `per_step` | číslo |
| `steps` | celé číslo |

## Složitost

**O(M · N) buněk bez pásma, O((M + N) · r) uvnitř pásma o poloměru r**

Bez pásma se počítá každá z M · N buněk; pásmo o poloměru r jich ponechá zhruba (M + N) · r, a právě
proto se pásmo na dlouhých záznamech používá. `cells` ve výsledku počítá přesně buňky uvnitř pásma,
takže úsporu lze přečíst z běhu. Zpětné sledování přidá nejvýše M + N kroků, jeden na každou dvojici
cesty.

## Cíle učení

- Vyplň matici borcení času podle její rekurence a sleduj optimální cestu zpět od vzdáleného rohu.
- Vysvětli, proč porovnání snímek po snímku trestá tempo a borcení času ne, a přečti obojí z téže dvojice.
- Použij pásmo Sakoe–Chiba k úspoře práce a rozpoznej cenu, kterou přidá, když skutečné borcení z pásma vybočí.
- Rozliš chybu formy (krátké natažení) od chyby načasování podle toho, kterou vzdálenost zvětší.

## Časté omyly

- Malá borcená vzdálenost neznamená, že pokus měl stejný rytmus; borcení času rytmus odstraní dřív, než měří.
- Cesta není jednoznačná tam, kde jsou obě křivky ploché; podél držené gardy stojí každé spárování stejně a cesta se může volně toulat.
- Pásmo není jen zrychlení; je to předpoklad o tom, jak daleko se tempo smí posunout, a chybný předpoklad ohodnotí dobrý pohyb špatně.

## Cvičení

- **signed-cost** · Odstraň absolutní hodnotu z ceny, kterou se matice plní, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Cesta je stále borcenou cestou a její ceny se stále sečtou.
- **check-lies** · Stejná cena se znaménkem, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping) a spusť
referenční požadavek níže: šablonu o sedmi snímcích proti pomalejšímu pokusu o devíti. Přečti cestu:
kde páruje jeden snímek šablony se dvěma snímky pokusu? Pak nastav `band` na 0 a uvidíš, že požadavek
je odmítnut, protože se do pásma nevejde žádná cesta; nastav ho na 1 a porovnej vzdálenost a buňky
s výchozím nastavením.

```json input
{"a":[0.0,1.5,3.25,4.0,3.5,1.25,0.0],"b":[0.0,0.25,1.5,3.0,4.0,4.25,3.5,1.0,0.5],"band":3}
```

## Co kontroluje nezávislé orákulum

- `warping-path-is-valid`: cesta začíná první dvojicí, končí poslední, v každém kroku postoupí o jeden snímek v a, v b nebo v obou a zůstává v pásmu
- `path-costs-re-add`: cena každé dvojice je |a[i] − b[j]|, součty po nich běží a vzdálenost je poslední součet
- `distance-is-the-least-warping-cost`: vzdálenost je nejmenší cena borcení, přepočtená řádek po řádku odděleně od balíčku
- `path-counts-follow`: steps je délka cesty, per_step vzdálenost dělená touto délkou a cells počet buněk v pásmu

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro svůj vlastní model v přesných zlomcích, že každé políčko tabulky je nejmenší cena borcené cesty ke své dvojici uvnitř pásu, nebo správně říká, že žádná není, a že každá referenční vzdálenost je touto nejmenší cenou. Nic nedokazuje, že algorithm.rhai počítá tento model, ani neomezuje jeho zaokrouhlení, ani že je jeho zpětná cesta optimální; Rhai je ověřováno shodou s dynamickým programem po řádcích napsaným odděleně od něj a každá odpověď MCP je certifikována dolní mezí z LP duality.

## Poznámky pro výuku

Nech žáky předpovědět cestu dvou stejných řad a pak řady proti sobě samé přehrané dvakrát pomaleji,
než kteroukoli spustí. Pokažené cvičení odstraní z ceny absolutní hodnotu: cesta je stále platnou
borcenou cestou a její vlastní ceny se stále sečtou, takže ji odhalí až nezávislý přepočet nejmenší
ceny borcení. Řekni nahlas, že soubor v Leanu dokazuje optimálnost tabulky pro svůj vlastní
přesný model, ne pro skript; skript je ověřen shodou s dynamickým programem
napsaným odděleně od něj a každá odpověď MCP nese certifikát dolní meze.

## Přístupnost

IDE ukazuje stopu jako tabulku, jeden řádek na dvojici cesty se snímkem z `a`, snímkem z `b`, cenou
a průběžným součtem, takže nic nezávisí na barvě ani na čtení obrázku. `path` ve výsledku drží tytéž
řádky jako data pro čtečku obrazovky a `distance`, `steps`, `per_step` a `cells` jsou obyčejná čísla.
Posuvník Step prochází dvojicemi pomocí šipek.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"a":[0,1.5,3.25,4,3.5,1.25,0],"b":[0,0.25,1.5,3,4,4.25,3.5,1,0.5],"band":3}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.dynamic-time-warping) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/dynamic-time-warping) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping?file=algorithms%2Fdynamic-time-warping%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"a":[0,1.5,3.25,4,3.5,1.25,0],"b":[0,0.25,1.5,3,4,4.25,3.5,1,0.5],"band":3}' \| just capabilities invoke algoglyph.dynamic-time-warping -` |
| HTTP | `POST /capabilities/algoglyph.dynamic-time-warping/invoke` (`just capabilities http`) |
| MCP | `algoglyph_dynamic-time-warping` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:1d7c95cd97e378b5bde0f76cc7257724b1832be061ffeb05d2720b112ac2e71b` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/dynamic-time-warping/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:0e394b8a5b3ff495ec9d9f81ac10cbeee70c8a158f96a23175b1e60d803db28b` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
