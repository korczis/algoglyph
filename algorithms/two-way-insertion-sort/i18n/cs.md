---
schema: algoglyph.i18n/v1
id: two-way-insertion-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:893e30495c2c5c92"
  summary: "sha256:df236d6a497b59be"
  explanation: "sha256:abe893b31a099f05"
  complexity: "sha256:0d7b206ca60ffbc1"
  exercise.count-the-sorted-case: "sha256:5ab54d6fbcfbbb44"
  exercise.lose-the-key: "sha256:f8c53531c6c00f9b"
  exercise.shift-the-longer-side: "sha256:27bc0613f9a7205d"
  exercise.check-lies: "sha256:b9b7f748de18be00"
  precondition.two-way-keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.two-way-comparisons-are-probes: "sha256:edc304f8e64e82fe"
  property.two-way-shifts-take-the-shorter-side: "sha256:9a91a7006c4c7038"
  property.two-way-aux-writes-are-changed-cells: "sha256:beb6281d561c8389"
  property.two-way-writes-are-the-copy-back: "sha256:a4b433994accae79"
  property.two-way-rows-consistent: "sha256:02a36f345ca18a14"
  formal.scope: "sha256:be94a6bdb3e38c63"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:cc418e97984f5abc"
  steps: "sha256:c8d449599f2ba253"
  complexity-interpretation: "sha256:1447176f858a4f5f"
  experiment: "sha256:ab72401ac279fae8"
  teaching: "sha256:812ccc6589c1d0dd"
  accessibility: "sha256:0c0a5c7918798fdc"
  objective.both-directions: "sha256:9e44c780471aa3d3"
  objective.ends-cost-nothing: "sha256:2f250f8fb562ca5f"
  objective.copy-back: "sha256:771cd0ac08bc6ab4"
  misconception.changes-the-growth: "sha256:a3cb5f013f21b18c"
---

## title

Obousměrné řazení vkládáním

## summary

Seřadí seznam celočíselných klíčů do výstupní oblasti o 2n + 1 buňkách, která začíná prvním klíčem uprostřed: binární hledání za stejnými klíči najde místo každého nového klíče v seřazeném bloku a blok se tam otevře posunem té strany od místa, která je kratší, takže roste oběma směry. Na konci se blok zkopíruje zpět.

## explanation

Srovnání je jeden dotaz hledání: mezi Σ⌊lg i⌋ a Σ(⌊lg i⌋ + 1) bez ohledu na pořadí. Výstupní oblast je pomocná: její zápisy se počítají jako buňky, jejichž klíč se mezi dvěma vloženími změní, zhruba polovina přesunů přímého vkládání; kopie zpět je n zápisů do pole. Stejné klíče si zachovají pořadí: řazení je stabilní.

Každý řádek `steps` je jedno vložení: klíč, jeho pozice v bloku před vložením (počet klíčů bloku, které nejsou větší), dotazy hledání, strana, která se otevřela, a počet klíčů, které tato strana posunula. Součty řádků jsou celkové počty.

## complexity

n v nejlepším případě, n² v průměrném i nejhorším; pomocná paměť n

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet srovnání, posunů a pomocných zápisů na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy.

## exercise.lose-the-key

Pokaz vložení na pravé straně tak, aby se klíč zapsal do bloku změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.shift-the-longer-side

Nech každé vložení otevřít delší stranu bloku místo kratší. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené vložení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.two-way-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.two-way-comparisons-are-probes

počet srovnání je součet dotazů půlicího hledání přes i pozic, které končí na pořadí každého klíče, přes všechna vložení

## property.two-way-shifts-take-the-shorter-side

každé vložení posune kratší stranu bloku (levou jen tehdy, je-li ostře kratší): posuny vlevo a vpravo jsou předpovězeny z pořadí klíčů

## property.two-way-aux-writes-are-changed-cells

pomocné zápisy jsou buňky, které se změní: první klíč, pak každý nový klíč a každý klíč, který posunul, tedy n plus všechny posuny

## property.two-way-writes-are-the-copy-back

zápisy do pole jsou kopie bloku zpět: n, nebo žádný pod dvěma klíči

## property.two-way-rows-consistent

jeden typovaný řádek na každý klíč kromě prvního, v pořadí, každý přehraný proti vstupu: klíč, jeho pozice podle pořadí, dotazy k ní, kratší strana a její posuny; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model obousměrného řazení vkládáním vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, posunů a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Přímé řazení vkládáním nechává seřazený úsek růst jen jedním směrem, takže malý klíč musí
odstrčit každý větší klíč. Obousměrné řazení vkládáním položí první klíč doprostřed výstupní
oblasti dvakrát větší než vstup a nechá úsek růst oběma směry: klíč si otevře místo posunem té
strany, která je kratší. Nové minimum nebo nové maximum pak nestojí žádný posun, a proto je obrácený
vstup, nejhorší případ přímého vkládání, jedním z jeho nejlepších případů. Je to nejprostší příklad
toho, jak za pomocnou paměť koupit méně přesunů, a úspory, která je konstantním násobkem, ne změnou
růstu.

## steps

1. Polož první klíč do prostřední buňky prázdného pásu o 2n + 1 buňkách; ten tvoří blok.
2. Vezmi další klíč a prohledej blok půlením tak, aby hledání skončilo za posledním klíčem, který není větší než nový klíč; stejné klíče tak zachovají pořadí vstupu.
3. Spočti klíče bloku vlevo a vpravo od tohoto místa; je-li levá strana ostře kratší, posuň ji o buňku doleva, jinak posuň pravou stranu o buňku doprava.
4. Zapiš nový klíč do otevřené buňky; blok narostl o jednu buňku na jednom ze svých konců.
5. Až jsou všechny klíče uvnitř, zkopíruj blok zpět do pole, n zápisů do pole.

## complexity-interpretation

Mez počítá srovnání, zápisy do pole a pomocné zápisy zvlášť. I-té vložení prohledává blok i klíčů,
takže udělá ⌊lg i⌋ nebo ⌊lg i⌋ + 1 dotazů bez ohledu na pořadí: 1 793 na 256 obrácených klíčích.
Zápisy do pole jsou jen kopie zpět, přesně n na každém vstupu. Pomocné zápisy jsou buňky, které se
změní: každý nový klíč a každý klíč, který jeho strana posunula, tedy n plus všechny posuny. Klíč
nikdy neposune víc než polovinu bloku, takže posunů je nejvýše zhruba n²/4, což je stále
kvadratické: vstup tvaru varhan na 64 klíčích posune 341 klíčů, zatímco seřazený a obrácený vstup
neposunou žádný a zapíšou n pomocných buněk.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/two-way-insertion-sort), zvol
**Step** a spusť referenční požadavek níže, pak čti každé vložení: klíč, jeho pozici v bloku,
dotazy, stranu, která se otevřela, a kolik klíčů posunula. Potom seznam obrať a spusť znovu: každý
klíč otevře prázdnou levou stranu a nic se neposune. Nakonec spusť `[5, 1, 9, 3, 4]`: čtyřka má na
každé straně dva klíče a remíza otevře pravou stranu.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky před každým vložením předpovědět jen z pořadí klíče v bloku, která strana se pohne a o
kolik klíčů; pak ať řádek zkontrolují. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále
vypadat správně: když každé vložení otevře delší stranu místo kratší, seznam je stále seřazený, a
přesto nezávislé orákulum odmítne počty posunů vlevo a vpravo, protože práce už neodpovídá pravidlu,
kvůli kterému metoda stojí za svou pomocnou paměť. Řekni nahlas, co soubor v Leanu dokazuje: že jeho
vlastní seznamový model vrací vzestupnou permutaci vstupu a že výstup modelu na každém referenčním
případu je očekávaný seznam; ne že toto Rhai počítá tento model. Rhai je ověřeno shodou s orákulem a
referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedé pásmo nad blokem už umístěných klíčů, jantarové pásmo
nad klíči, které otevřená strana posunula, a zelenou značku na pozici, kam klíč přišel. Nic není
řečeno jen barvou, protože popisek pod obrázkem uvádí číslo vložení, jeho klíč, pozici, dotazy a
která strana posunula kolik klíčů slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data,
takže čtečka obrazovky může řazení sledovat vložení po vložení. Posuvník Step se ovládá šipkami.

## objective.both-directions

Sleduj, jak se úsek šíří ze středu pomocného pásu oběma směry a každý klíč posouvá kratší stranu.

## objective.ends-cost-nothing

Napočítej n pomocných zápisů na vstupech Already sorted a Reversed, kde každý klíč dopadne na konec úseku bez jediného posunu.

## objective.copy-back

Napočítej přesně n zápisů do pole na každém vstupu, tedy kopii zpět z výstupní oblasti.

## misconception.changes-the-growth

Růst oběma směry změní řád růstu posunů; ve skutečnosti ušetří konstantní násobek a posuny zůstanou kvadratické.
