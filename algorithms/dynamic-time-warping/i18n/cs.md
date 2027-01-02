---
schema: algoglyph.i18n/v1
id: dynamic-time-warping
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:0b44d0d7bb1ca27d"
  summary: "sha256:f886dca14aad0f18"
  explanation: "sha256:6aca161cc36b3283"
  complexity: "sha256:c8cb2a7d34dca2fd"
  exercise.signed-cost: "sha256:0d88d03deeb3967b"
  exercise.check-lies: "sha256:fff143ac1eab66c0"
  precondition.two-bounded-series: "sha256:a19b61cefb4c6b0e"
  precondition.band-admits-a-path: "sha256:bb5efdcd1e9ab462"
  property.warping-path-is-valid: "sha256:4588c09df4d86c56"
  property.path-costs-re-add: "sha256:23b78a4fa99993ea"
  property.distance-is-the-least-warping-cost: "sha256:915bd09721cbf8da"
  property.path-counts-follow: "sha256:c5ddd04a2eb01e17"
  formal.scope: "sha256:a24db7e39daaefac"
  param.a: "sha256:c525ca0696fc6173"
  param.b: "sha256:f73e60cfad2efb17"
  param.band: "sha256:0c64621d65d07892"
  motivation: "sha256:85a4e1b4a142c073"
  steps: "sha256:51c33af7f68146d0"
  complexity-interpretation: "sha256:f3e08e83bac82ab9"
  experiment: "sha256:76f0d82433ec701a"
  teaching: "sha256:d4b8f9fcc1302068"
  accessibility: "sha256:87fc9b10fdf5864e"
  objective.fill-and-trace: "sha256:d77596e29a784552"
  objective.tempo-versus-form: "sha256:7708b99a461b779b"
  objective.band: "sha256:878fe90c29d24374"
  objective.form-or-timing: "sha256:79a98ea92f1e3710"
  misconception.small-means-same-rhythm: "sha256:a141dab2a9a225b2"
  misconception.path-is-unique: "sha256:624ddfe581bfcbc9"
  misconception.band-is-speed-only: "sha256:84417af3e9e04973"
---

## title

Dynamické borcení času

## summary

Borcená vzdálenost dvou řad a cesta, která ji dosahuje: vyplň matici nasčítaných cen sloupec po sloupci uvnitř pásma Sakoe–Chiba (každá buňka má svou cenu |a[i] − b[j]| plus nejmenší z cen tří předchůdců) a pak zpětně sleduj optimální cestu od poslední dvojice.

## explanation

Buňka (i, j) leží v pásmu, když |i − j·(M − 1)/(N − 1)| ≤ band, stejně jako na ploše. `cells` počítá spočtené buňky; `path` drží dvojice od (0, 0) do (M − 1, N − 1), každou s vlastní cenou a průběžným součtem, a zpětné sledování dává při shodě cen přednost diagonále, pak kroku v `a`, pak kroku v `b`. `distance` je poslední součet a `per_step` vzdálenost dělená délkou cesty. Používá se jen sčítání, odčítání, absolutní hodnota, porovnání a jedno dělení, takže čísla jsou na každém stroji stejná.

## complexity

O(M · N) buněk bez pásma, O((M + N) · r) uvnitř pásma o poloměru r

## exercise.signed-cost

Odstraň absolutní hodnotu z ceny, kterou se matice plní, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Cesta je stále borcenou cestou a její ceny se stále sečtou.

## exercise.check-lies

Stejná cena se znaménkem, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.two-bounded-series

a a b jsou seznamy 2 až 128 čísel v rozsahu ±1e6, tedy deklarované meze balíčku.

## precondition.band-admits-a-path

band je celé číslo od 0 do 256, jehož pásmo Sakoe–Chiba obsahuje borcenou cestu od první dvojice k poslední.

## property.warping-path-is-valid

cesta začíná první dvojicí, končí poslední, v každém kroku postoupí o jeden snímek v a, v b nebo v obou a zůstává v pásmu

## property.path-costs-re-add

cena každé dvojice je |a[i] − b[j]|, součty po nich běží a vzdálenost je poslední součet

## property.distance-is-the-least-warping-cost

vzdálenost je nejmenší cena borcení, přepočtená řádek po řádku odděleně od balíčku

## property.path-counts-follow

steps je délka cesty, per_step vzdálenost dělená touto délkou a cells počet buněk v pásmu

## formal.scope

Lean dokazuje pro svůj vlastní model v přesných zlomcích, že každé políčko tabulky je nejmenší cena borcené cesty ke své dvojici uvnitř pásu, nebo správně říká, že žádná není, a že každá referenční vzdálenost je touto nejmenší cenou. Nic nedokazuje, že algorithm.rhai počítá tento model, ani neomezuje jeho zaokrouhlení, ani že je jeho zpětná cesta optimální; Rhai je ověřováno shodou s dynamickým programem po řádcích napsaným odděleně od něj a každá odpověď MCP je certifikována dolní mezí z LP duality.

## param.a

první řada (šablona), 2 až 128 hodnot v rozsahu ±1e6

## param.b

druhá řada (pokus), 2 až 128 hodnot v rozsahu ±1e6

## param.band

poloměr pásma Sakoe–Chiba: jak daleko, ve snímcích a, se cesta smí vzdálit od diagonály

## motivation

Dva záznamy téhož pohybu nikdy nemají stejné tempo: sportovec udeří pomaleji než trenér, řečník
protáhne slabiku, senzor vzorkuje pozdě. Porovnání snímek po snímku hodnotí rytmus, ne tvar.
Dynamické borcení času přiřadí každému snímku jedné řady ten snímek druhé, kterému odpovídá, a sečte
rozdíly těchto dvojic, takže hodnocení měří formu. Je to standardní způsob, jak porovnat gesta, řeč
a záznamy senzorů se šablonou.

## steps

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

## complexity-interpretation

Bez pásma se počítá každá z M · N buněk; pásmo o poloměru r jich ponechá zhruba (M + N) · r, a právě
proto se pásmo na dlouhých záznamech používá. `cells` ve výsledku počítá přesně buňky uvnitř pásma,
takže úsporu lze přečíst z běhu. Zpětné sledování přidá nejvýše M + N kroků, jeden na každou dvojici
cesty.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/dynamic-time-warping) a spusť
referenční požadavek níže: šablonu o sedmi snímcích proti pomalejšímu pokusu o devíti. Přečti cestu:
kde páruje jeden snímek šablony se dvěma snímky pokusu? Pak nastav `band` na 0 a uvidíš, že požadavek
je odmítnut, protože se do pásma nevejde žádná cesta; nastav ho na 1 a porovnej vzdálenost a buňky
s výchozím nastavením.

```json input
{"a":[0.0,1.5,3.25,4.0,3.5,1.25,0.0],"b":[0.0,0.25,1.5,3.0,4.0,4.25,3.5,1.0,0.5],"band":3}
```

## teaching

Nech žáky předpovědět cestu dvou stejných řad a pak řady proti sobě samé přehrané dvakrát pomaleji,
než kteroukoli spustí. Pokažené cvičení odstraní z ceny absolutní hodnotu: cesta je stále platnou
borcenou cestou a její vlastní ceny se stále sečtou, takže ji odhalí až nezávislý přepočet nejmenší
ceny borcení. Řekni nahlas, že soubor v Leanu dokazuje optimálnost tabulky pro svůj vlastní
přesný model, ne pro skript; skript je ověřen shodou s dynamickým programem
napsaným odděleně od něj a každá odpověď MCP nese certifikát dolní meze.

## accessibility

IDE ukazuje stopu jako tabulku, jeden řádek na dvojici cesty se snímkem z `a`, snímkem z `b`, cenou
a průběžným součtem, takže nic nezávisí na barvě ani na čtení obrázku. `path` ve výsledku drží tytéž
řádky jako data pro čtečku obrazovky a `distance`, `steps`, `per_step` a `cells` jsou obyčejná čísla.
Posuvník Krok prochází dvojicemi pomocí šipek.

## objective.fill-and-trace

Vyplň matici borcení času podle její rekurence a sleduj optimální cestu zpět od vzdáleného rohu.

## objective.tempo-versus-form

Vysvětli, proč porovnání snímek po snímku trestá tempo a borcení času ne, a přečti obojí z téže dvojice.

## objective.band

Použij pásmo Sakoe–Chiba k úspoře práce a rozpoznej cenu, kterou přidá, když skutečné borcení z pásma vybočí.

## objective.form-or-timing

Rozliš chybu formy (krátké natažení) od chyby načasování podle toho, kterou vzdálenost zvětší.

## misconception.small-means-same-rhythm

Malá borcená vzdálenost neznamená, že pokus měl stejný rytmus; borcení času rytmus odstraní dřív, než měří.

## misconception.path-is-unique

Cesta není jednoznačná tam, kde jsou obě křivky ploché; podél držené gardy stojí každé spárování stejně a cesta se může volně toulat.

## misconception.band-is-speed-only

Pásmo není jen zrychlení; je to předpoklad o tom, jak daleko se tempo smí posunout, a chybný předpoklad ohodnotí dobrý pohyb špatně.
