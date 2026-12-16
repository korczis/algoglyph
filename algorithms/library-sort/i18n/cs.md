---
schema: algoglyph.i18n/v1
id: library-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:cbc7317c1d4e0353"
  summary: "sha256:92313353319cf3a7"
  explanation: "sha256:8e649f2da3838a79"
  complexity: "sha256:065bafa75d0cdf4f"
  exercise.count-the-sorted-case: "sha256:54556df3cc63b4d6"
  exercise.lose-the-key: "sha256:6aaf66347f3415eb"
  exercise.never-spread: "sha256:ab40eff3f1d71f73"
  exercise.check-lies: "sha256:7b4e472869e307ac"
  precondition.library-keys-are-integers-256: "sha256:8d2c59b5abffa0d1"
  property.sorted-is-ascending: "sha256:1401c4f286ce7fba"
  property.sorted-is-permutation: "sha256:63826150195f652e"
  property.agrees-with-reference-sort: "sha256:e54611d5a9d5dcda"
  property.library-rebalances-are-powers-of-two: "sha256:be800eca26e706de"
  property.library-writes-are-the-copy-back: "sha256:0113da64069a4c57"
  property.library-shelf-replayed: "sha256:4e42c3306a9e9ee2"
  property.library-rows-consistent: "sha256:b3aad968867cc439"
  formal.scope: "sha256:b01d32aa0aef6838"
  param.keys: "sha256:4abfadfd09042b83"
  motivation: "sha256:7ac927678ab0f69d"
  steps: "sha256:76ea74b560fa0771"
  complexity-interpretation: "sha256:9312d86ef2deb60d"
  experiment: "sha256:68640b82670b2170"
  teaching: "sha256:688639626f020358"
  accessibility: "sha256:9910f9f8eb262734"
  objective.watch-the-strip: "sha256:976760e2574b9526"
  objective.spread-on-doubling: "sha256:a46f30b271178dba"
  objective.n-array-writes: "sha256:2cc0cec08257c346"
  misconception.always-n-log-n: "sha256:1648abe0f242aab3"
---

## title

Knihovnické řazení

## summary

Seřadí seznam celočíselných klíčů vkládáním do police s mezerami, jako knihy v knihovně, kde se nechává volné místo: binární vyhledávání přes obsazené buňky najde místo každého klíče za stejnými klíči a vložení posouvá klíče jen k nejbližší mezeře. Po 1, 2, 4, … klíčích se police znovu rozprostře a za každým klíčem nechá mezeru.

## explanation

Police má 2n + 2 buněk. Klíče se vkládají v pořadí vstupu (publikovaný algoritmus vkládá v náhodném pořadí kvůli své mezi platné s vysokou pravděpodobností; tento je deterministický). Srovnání je jeden dotaz hledání; buňky police jsou pomocné zápisy, počítané jako buňky, jejichž klíč se mezi dvěma vloženími změní; zpětné kopírování je n zápisů do pole a rozprostření je ⌊lg(n − 1)⌋ + 1.

Každý řádek `steps` je jedno vložení: klíč, buňka, do níž dopadl, dotazy jeho hledání, klíče, které posunul k nejbližší mezeře, a zda se police těsně před ním rozprostřela. Součty řádků jsou celkové počty.

## complexity

n log n s vysokou pravděpodobností; pomocné místo (1 + ε) n

## exercise.count-the-sorted-case

Než to spustíš, odhadni počet rozprostření a zápisů do pole na osmi klíčích, které už jsou v pořadí; pak to spusť a přečti každý řádek stopy včetně dotazů a buněk.

## exercise.lose-the-key

Pokaz zpětné kopírování tak, aby se klíč zapsal do pole změněný, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.never-spread

Zařiď, aby se police nikdy nerozprostřela. Výstup je stále seřazený, protože vpravo vždy zbude mezera; spusť to a přečti, které vlastnosti nezávislé orákulum odmítne.

## exercise.check-lies

Totéž pokažené zpětné kopírování, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.library-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.library-rebalances-are-powers-of-two

rozprostření je ⌊lg(n − 1)⌋ + 1, jedno před klíči s pořadovým číslem 1, 2, 4, … (pod dva klíče žádné)

## property.library-writes-are-the-copy-back

zápisy do pole jsou n klíčů zkopírovaných zpět z police (pod dva klíče žádné)

## property.library-shelf-replayed

dotazy, buňka a posunuté klíče každého vložení a pomocné zápisy se rovnají přehrání police podle popsaných pravidel

## property.library-rows-consistent

jeden typovaný řádek na každý klíč, pokud jsou alespoň dva, v pořadí vstupu, s příznakem rozprostření na mocninách dvou, a police po něm čte vzestupně; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model knihovnického řazení (vkládání za stejné klíče, mezery police odmyšlené) vrací vzestupnou permutaci vstupu se stejným počtem výskytů každého klíče, a vyslovuje každý referenční případ jako výstup modelu; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho mezery, dotazy, rozprostření a počty zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Řazení vkládáním je pomalé, protože každé vložení posune každý větší klíč. Knihovník, který za
každou knihou nechá trochu místa, se tomu vyhne: nová kniha odsune sousedy jen k nejbližšímu
volnému místu. Knihovnické řazení (Bender, Farach-Colton a Mosteiro, 2004) je tato myšlenka
zpřesněná: drž seřazené klíče na polici s mezerami, místo každého klíče najdi binárním
vyhledáváním, posouvej jen k nejbližší mezeře a polici znovu rozprostři, kdykoli se počet klíčů
zdvojnásobí. Je to nejjasnější příklad, jak si koupit čas za místo, a meze, která platí jen s
vysokou pravděpodobností, protože publikovaná verze vkládá klíče v náhodném pořadí.

## steps

1. Připrav polici o 2n + 2 buňkách, všechny prázdné.
2. Před klíči s pořadovým číslem 1, 2, 4, 8, … (počítáno od 0) polici rozprostři: vezmi klíče na polici v pořadí a j-tý dej do buňky 2j + 1, takže za každým následuje mezera.
3. Místo nového klíče najdi půlicím hledáním přes používanou část police: dotaz na prostřední buňku, nebo na první obsazenou buňku za ní; ponech polovinu, která místo obsahuje, a to je za posledním klíčem, který není větší než nový.
4. Je-li ta buňka mezerou, dej klíč do ní. Jinak posuň klíče od ní až k nejbližší mezeře vpravo o buňku doprava, nebo, pokud žádná není, klíče až k nejbližší mezeře vlevo o buňku doleva, a dej klíč do uvolněné buňky.
5. Když jsou na polici všechny klíče, zkopíruj je zpět do pole v pořadí police.

## complexity-interpretation

Mez počítá dotazy, zápisy do pole a pomocné zápisy, tedy buňky police, jejichž klíč se změní. Do
pole zapisuje jen zpětné kopírování, takže zápisů do pole je na každém vstupu přesně n a
rozprostření přesně ⌊lg(n − 1)⌋ + 1. Dotazů je na klíč zhruba lg používané části police. Posuny
závisejí na tom, kde jsou mezery: na vstupu Already sorted dopadne každý klíč do mezery na pravém
konci a nic se neposouvá (384 pomocných zápisů na 256 klíčích), zatímco na vstupu Reversed jde
každý klíč na levý konec, kde mezery mezi rozprostřeními dojdou (22 101 pomocných zápisů na 256
klíčích). Publikovaná mez O(n log n) předpokládá náhodné pořadí vkládání; tento balíček vkládá v
pořadí vstupu, takže tu tato mez zaručena není.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/library-sort), zvol **Step** a spusť
referenční požadavek níže, pak čti každé vložení: klíč, buňku, do níž dopadl, jeho dotazy, klíče,
které posunul, a zda těsně před ním přišlo rozprostření. Potom seznam nejdřív seřaď a spusť znovu:
žádný klíč se neposune. Nakonec ho obrať a sleduj, jak se posuny hromadí na levém konci až do
dalšího rozprostření.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky předpovědět počet rozprostření a zápisů do pole pro libovolný seznam n klíčů, než ho
spustí: obojí plyne jen z n. Pak se zeptej, které vstupy nutí klíče k posunům, a nech je to ověřit
na Already sorted a Reversed. Pokažená cvičení jsou vybraná tak, aby výstup mohl stále vypadat
správně: bez rozprostření je seznam stále seřazený, protože vpravo vždy zbude mezera, a přesto
nezávislé orákulum odmítne počet rozprostření i přehranou polici. Řekni nahlas, co soubor v Leanu
dokazuje: že jeho vlastní seznamový model s odmyšlenými mezerami vrací vzestupnou permutaci vstupu
a že jeho výstup na každém referenčním případu je očekávaný seznam; ne že toto Rhai počítá tento
model, a nic o mezerách. Rhai je ověřeno shodou s orákulem a referenčními případy.

## accessibility

Obrázek kreslí jeden řádek na vložení: šedé pásmo pro celou polici, zelenou značku na buňce, do
níž klíč dopadl, jantarové pásmo nad klíči, které posunul, a tenkou modrou čáru nad řádkem, když
mu předcházelo rozprostření. Nic není řečeno jen barvou, protože popisek pod obrázkem uvádí číslo
vložení, zda mu předcházelo rozprostření, klíč, jeho buňku, dotazy a posunuté klíče slovy a čísly.
`steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat vložení
po vložení. Posuvník Step se ovládá šipkami.

## objective.watch-the-strip

Sleduj pomocný pruh: každý klíč se umístí binárním vyhledáváním a posune se jen k nejbližší mezeře.

## objective.spread-on-doubling

Sleduj, jak se police znovu rozprostře po 1, 2, 4, 8 a dalších mocninách dvou vložení, po jedné fázi v údaji Phase.

## objective.n-array-writes

Napočítej přesně n zápisů do pole na každém vstupu: každý posun je pomocný zápis a do pole zapisuje jen závěrečné kopírování.

## misconception.always-n-log-n

Knihovnické řazení je n log n na každém vstupu; publikovaná mez platí s vysokou pravděpodobností, ne deterministicky.
