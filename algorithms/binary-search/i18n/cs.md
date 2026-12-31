---
schema: algoglyph.i18n/v1
id: binary-search
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:275036f95e31fce6"
  summary: "sha256:301d47119b388b3b"
  explanation: "sha256:cfea206a48d2adfb"
  complexity: "sha256:07135b5e7a035ffb"
  exercise.skip-a-key: "sha256:b1c82782d184bfd7"
  exercise.check-lies: "sha256:aa3c1cdc5fc2a395"
  precondition.keys-are-integers: "sha256:3614ee94bdacc9c9"
  precondition.sorted-ascending: "sha256:f21220e65d42b0bc"
  property.found-index-holds-key: "sha256:191983fb2aaeae50"
  property.miss-is-real: "sha256:76ca8268e9af0fa3"
  property.agrees-with-linear-scan: "sha256:b62abf4000ee8e09"
  property.probes-within-bound: "sha256:3906bc4ce92cf732"
  property.trace-replays: "sha256:a379603fc78a154d"
  formal.scope: "sha256:c92000e95cbda427"
  param.key: "sha256:581df8e4d95f3dc3"
  param.keys: "sha256:4e231f13d6efc7fc"
  motivation: "sha256:9a49ee52d2d02aab"
  steps: "sha256:cfba4bcdebc973ee"
  complexity-interpretation: "sha256:b0dc4cd4f51bedb7"
  experiment: "sha256:b5fb2eada201b45a"
  teaching: "sha256:0cbce0a8327a48ac"
  accessibility: "sha256:0af2ab250129e71b"
  objective.keep-interval: "sha256:6cc29abbf423443c"
  objective.probe-bound: "sha256:6db4df0bb3acaa7b"
  objective.implicit-tree: "sha256:08b888a7a3c22547"
  misconception.round-up: "sha256:8ba1885e8df49eb4"
  misconception.miss-is-cheap: "sha256:1b14952878bfe7df"
  misconception.any-order: "sha256:69620ac43bdf209e"
---

## title

Binární vyhledávání

## summary

Najde klíč ve vzestupně seřazeném seznamu tak, že udržuje interval, ve kterém klíč musí ležet, a
nahlíží doprostřed něj: klíč je buď právě tam, nebo může být jen v levé polovině, nebo jen v pravé.

## explanation

Každý řádek `steps` je jeden dotaz: interval `lo..hi`, prostředek `mid`, klíč, který tam leží, a
směr, kterým hledání pokračovalo. Každý dotaz interval rozpůlí, takže hledání stojí nejvýše
⌊lg n⌋ + 1 dotazů, ať klíč najde, nebo ne (`bound`); při nálezu může skončit dříve. Dotazy všech
možných hledání dohromady vykreslují implicitní vyvážený binární vyhledávací strom nad seznamem.

## complexity

nejvýše ⌊lg n⌋ + 1 dotazů

## motivation

Vyhledání je nejčastější věc, kterou program dělá s daty, jež uchovává. Lineární průchod čte jeden
klíč po druhém, dokud nenarazí na hledaný: milion klíčů může stát milion čtení. Jakmile jsou klíče
seřazené, jediné porovnání s prostředním klíčem vyloučí polovinu z nich a na milion klíčů stačí
dvacet porovnání. Binární vyhledávání je nejmenší algoritmus, v němž práci odvádí invariant, a ne
náhoda. Stejná úvaha o půlení se vrací ve vyhledávacích stromech, v metodě půlení intervalu při
hledání kořenů rovnic i v příkazu `git bisect`.

## steps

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

## complexity-interpretation

Mez počítá dotazy, ne sekundy: každý dotaz zbytek nejméně rozpůlí, takže pro n klíčů jich je
nejvýše ⌊lg n⌋ + 1. Pro 15 klíčů jsou to 4, pro 4096 klíčů 13 a zdvojnásobení seznamu stojí o jeden
dotaz víc. Neúspěšné hledání vždy projde celou cestu od kořene implicitního stromu k listu; úspěšné
může skončit cestou.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/binary-search?lang=cs),
zvolte **Krok** a spusťte níže uvedený referenční požadavek. Posouvejte jezdcem a sledujte, jak se
interval kolem klíče uzavírá. Potom nastavte `key` na hodnotu, která v seznamu není (třeba 30), a
spočítejte dotazy: neúspěšné hledání vyčerpá celou mez. Nakonec seznam prodlužte na víc než 15 klíčů
a ověřte, že počet dotazů vzroste o jeden pokaždé, když se délka zdvojnásobí.

```json input
{"keys":[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47],"key":31}
```

## teaching

Nechte studenty před každým spuštěním odhadnout počet dotazů a zeptejte se, proč se prostředek
zaokrouhluje dolů a proč prozkoumaný prvek z intervalu vypadne: obě rozbitá cvičení odpovídají
protipříkladem, který nezávislé orákulum pojmenuje. Zdůrazněte předpoklad: na neseřazeném seznamu
algoritmus odpověď vrátí také, jen ta odpověď nic neznamená. Lean dokazuje model algoritmu; samotný
skript ověřují testy proti lineárnímu průchodu a ten rozdíl stojí za to vyslovit nahlas. Model
hledá v polootevřeném intervalu od `lo` po `hi`, které už do něj nepatří, kdežto skript a vzorec
používají uzavřený interval, do kterého `hi` patří.

## accessibility

Mapa dotazů kreslí klíče jako sloupce a hledaný klíč jako přerušovanou čáru, pod nimi pak jeden
řádek za každý dotaz: pruh nad intervalem, který je ještě ve hře, a tečku na prostředku, do kterého
se dotaz podíval, zelenou, když tam klíč leží. Nic se nesděluje jen barvou. Obrázek nese textový
popis (kolik klíčů, který klíč, kolik dotazů je zobrazeno), každá tečka jmenuje svůj dotaz,
interval, prostředek, hodnotu a směr a popisek pod obrázkem říká totéž o dotazu, na kterém stojí
jezdec. Pole `steps` ve výsledku nese tytéž řádky jako data, takže čtečka obrazovky může hledání
sledovat dotaz po dotazu. Jezdcem kroků lze pohybovat šipkami.

## objective.keep-interval

Udržovat interval, který musí obsahovat klíč, a půlit jej dotazem na jeho prostředek.

## objective.probe-bound

Pochopit, proč stačí nejvýše ⌊lg n⌋ + 1 dotazů, ať je klíč nalezen, nebo ne.

## objective.implicit-tree

Číst mapu dotazů jako implicitní vyvážený binární vyhledávací strom.

## misconception.round-up

Prostředek se zaokrouhlí nahoru nebo interval ponechá prozkoumaný prvek; obojí buď přeskočí klíč,
nebo nikdy neskončí.

## misconception.miss-is-cheap

Neúspěšné hledání stojí méně dotazů než úspěšné; ve skutečnosti stojí celých ⌊lg n⌋ + 1 dotazů na
cestě, která na klíč nikdy nenarazí.

## misconception.any-order

Na pořadí klíčů nezáleží; úvaha, že polovinu lze zahodit, přitom vyžaduje vzestupné pořadí.

## exercise.skip-a-key

Rozbijte hledání tak, aby přeskočilo pravého souseda prozkoumaného prvku, pak tohoto souseda
vyhledejte a přečtěte si, který invariant nezávislé orákulum označí.

## exercise.check-lies

Totéž rozbité hledání, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, hledání přesto odmítne.

## precondition.keys-are-integers

keys je seznam nejvýše 4096 celých čísel a key je celé číslo.

## precondition.sorted-ascending

Klíče jsou seřazené vzestupně; jen tehdy je zahozená polovina prokazatelně prázdná.

## property.found-index-holds-key

na nalezeném indexu leží klíč

## property.miss-is-real

neúspěch znamená, že klíč v seznamu není, a jeho index je -1

## property.agrees-with-linear-scan

nalezeno, nebo nenalezeno přesně tak, jak říká lineární průchod

## property.probes-within-bound

nejvýše ⌊lg n⌋ + 1 dotazů a jejich počet se rovná délce stopy

## property.trace-replays

stopa je platné binární vyhledávání: každý dotaz míří doprostřed intervalu, který zbyl po
předchozím

## formal.scope

Lean pro svůj vlastní model dokazuje, že výpočet skončí, že na nalezeném indexu leží klíč, že
neúspěch na vzestupném vstupu je skutečný a že platí mez počtu dotazů; nic nedokazuje, že
algorithm.rhai počítá právě tento model.

## param.key

hledaný klíč

## param.keys

klíče ve vzestupném pořadí
