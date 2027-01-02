---
schema: algoglyph.i18n/v1
id: pcg-random
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:4e3b6a8744e0398a"
  summary: "sha256:2bb2ba9d85fcb573"
  explanation: "sha256:fd67d9276357c70c"
  complexity: "sha256:80985abd22fa168f"
  exercise.forget-the-turn: "sha256:e7760eb80e852aeb"
  exercise.plain-remainder: "sha256:e834b1e44b6a7f76"
  exercise.even-increment: "sha256:abca7d5ba32482b0"
  exercise.check-lies: "sha256:e93505e08b8f6252"
  precondition.pcg-request-in-range: "sha256:a1aa3d0fdf9cd3c0"
  property.words-by-closed-form: "sha256:ae6751b3379a5704"
  property.fair-threshold: "sha256:afdf0596effdf0c6"
  property.end-state-by-closed-form: "sha256:b5ca597bb9099b52"
  property.word-trace-replays: "sha256:204e4e0f7271ce40"
  formal.scope: "sha256:36b51df51b0d2e85"
  param.seed: "sha256:a3920d9e42115aaa"
  param.stream: "sha256:98f6877908913d5b"
  param.skip: "sha256:875b0c56a8d20d3c"
  param.bound: "sha256:5604a97f4d6f201c"
  param.count: "sha256:11accf1802dd475b"
  motivation: "sha256:55d31283e5d87710"
  steps: "sha256:9108e70755247e5a"
  complexity-interpretation: "sha256:d99015cae699cd64"
  experiment: "sha256:6f6d5654649a138e"
  teaching: "sha256:a4f08898c5042340"
  accessibility: "sha256:50d9d387dfa063a8"
  objective.step-and-read: "sha256:9b8e4bf12086bee6"
  objective.fair-bound: "sha256:b2bf0d0f7f24781c"
  objective.jump: "sha256:f40bd7dd577ce9f9"
  misconception.fit-for-secrets: "sha256:524a6820d84d3634"
  misconception.independent-streams: "sha256:d0d209f4b6c3259f"
  misconception.fair-remainder: "sha256:6d7a47bcbbb501d7"
---

## title

Generátor náhodných čísel PCG

## summary

PCG32 (O'Neill, PCG-XSH-RR 64/32): 64bitový stav lineárního kongruenčního generátoru, jehož výstup projde permutací. Stav postupuje jedním násobením a jedním sčítáním modulo 2^64. Slovo se čte ze stavu před krokem: horní bity se přeloží dolů, vezme se 32 bitů a pět nejvyšších bitů říká, o kolik se otočí doprava.

## explanation

Jsou tu všechny čtyři funkce referenční implementace: `seed` a `stream` generátor spustí, `skip` přeskočí tolik slov opakovaným umocňováním na druhou a `bound` jiný než 0 dává čísla menší než on, bez zkreslení, které má prostý zbytek po dělení: slova pod prahem se zahodí.

Celá čísla v jazyce Rhai mají znaménko a při přetečení se výpočet zastaví, proto je stav ve dvou polovinách po 32 bitech a součiny se skládají z částí po 16 bitech. Trasa popisuje nejvýš prvních 24 slov.

## complexity

jedno 64bitové násobení a sčítání, několik posunů a jedna rotace na slovo; přeskočit n slov stojí asi log2 n zdvojení

## exercise.forget-the-turn

Vrať přeložené bity bez otočení. Přečti, na kterém slově trasy je to poprvé vidět a které dvě vlastnosti jmenuje nezávislé orákulum.

## exercise.plain-remainder

Nech si každé slovo a rovnou vezmi zbytek. S mezí ve dvou třetinách rozsahu vychází první polovina čísel dvakrát častěji; najdi první číslo, které se liší.

## exercise.even-increment

Vynech poslední bit přírůstku, takže bude sudý. Stav se dál hýbe, ale už není zaručené, že projde všechny hodnoty, než se zopakuje, a slova jsou jiná.

## exercise.check-lies

Otočení opět chybí a check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## precondition.pcg-request-in-range

seed, stream a skip jsou celá čísla od 0 do 2^53 - 1, bound od 0 do 2^32 - 1, kde 0 znamená celá 32bitová slova, a count od 1 do 1024.

## property.words-by-closed-form

každé číslo je to, které pro jeho pořadí dává uzavřený vzorec, nalezené bez slov před ním

## property.fair-threshold

zahozená jsou slova menší než 2^32 modulo bound, takže na každé číslo pod mezí jich zbude stejně, a jsou spočítaná

## property.end-state-by-closed-form

stav na konci je ten, který po přeskočených a přečtených slovech dává uzavřený vzorec, takže z něj může volající pokračovat

## property.word-trace-replays

první slova trasy ukazují stav, překlad, otočení a výsledek, které dává uzavřený vzorec

## formal.scope

Lean pro model nad 64bitovými slovy, která přetékají, dokazuje, že krok lze vrátit, že skok zdvojováním skončí tam, kde stejný počet jednotlivých kroků, že každý proud s lichým přírůstkem projde 2^64 různých stavů, než se některý zopakuje, a že ponechaných slov je celočíselný násobek meze; každý referenční případ má v Leanu jako tvrzení. Nic nedokazuje, že tento model počítá algorithm.rhai, který drží stav ve dvou polovinách, ani cokoli o tom, jak náhodně slova vypadají.

## param.seed

kde ve svém proudu začne

## param.stream

která z posloupností

## param.skip

kolik slov nejdřív přeskočit

## param.bound

čísla od 0 do meze bez jedné; 0 dává celá 32bitová slova

## param.count

kolik čísel

## motivation

Kresba, zamíchání nebo simulace často potřebuje čísla, která vypadají náhodně, a stejně často musí
zítra i na jiném počítači vyjít stejně. To umí generátor: ze semínka spočítá posloupnost, ve které by
nikdo pravidlo nehledal. Nejjednodušší generátor, jedno násobení a sčítání, má spodní bity, které se
po několika krocích opakují. PCG krok zachovává a slabinu skryje za cenu několika operací navíc.

## steps

1. Z čísla proudu udělej přírůstek: jeho dvojnásobek plus jedna, takže je vždy lichý.
2. Nastav počáteční stav: krok z nuly, přičíst semínko, další krok.
3. Přeskoč požadovaná slova: krok stále zdvojuj a použij ta zdvojení, ze kterých se dané číslo skládá.
4. Přečti ze stavu slovo: jeho horní bity přelož přes ostatní, vezmi 32 bitů a otoč je doprava o číslo v pěti nejvyšších bitech.
5. Posuň stav: vynásob, přičti přírůstek, nech 64 bitů.
6. Je-li zadaná mez, slovo pod prahem `2^32 mod bound` zahoď; jinak je číslem jeho zbytek po dělení mezí.
7. Pokračuj krokem 4, dokud není čísel dost.

```math
c = 2k + 1, \qquad s \leftarrow (a\,s + c) \bmod 2^{64}
```

Přírůstek c vychází z čísla proudu k a je vždy lichý. Krok vynásobí stav s konstantou a, přičte c a
nechá 64 bitů.

## complexity-interpretation

Slovo stojí pokaždé stejně, ať je před ním cokoli: jedno 64bitové násobení, jedno sčítání, několik
posunů a rotace. Kvůli mezi se v průměru zahodí méně než polovina slov, a je-li mez mocninou dvou, žádné.
Skok stojí asi tolik zdvojení, kolik má počet přeskočených slov dvojkových číslic, tady nejvýš 53,
takže začít o miliardu slov dál je stejně rychlé jako jich pár desítek přečíst.

## experiment

Otevři [IDE plátu](https://korczis.github.io/algoglyph/#/ide/pcg-random), zvol **Krok** a spusť
referenční požadavek níže. Vyjde šest slov, která vypisuje autorčin vlastní ukázkový program, první z
nich a15c02b7. Pak nastav `skip` na 1 a uvidíš, že seznam začíná druhým slovem, a s `bound` 6 budeš
házet kostkou.

## teaching

Začni plátem: pruhy vlevo jsou spodní bity stavu a k tomu, aby je člověk viděl, žádnou teorii
nepotřebuje. Pak se zeptej, kam vpravo zmizely. První rozbité cvičení vynechává otočení, druhé bere
prostý zbytek po dělení; to druhé je poučnější, protože jeho čísla pořád vypadají náhodně a teprve
sčítání ukáže, že malá vycházejí dvakrát častěji. Řekni rovnou, že vypadat náhodně neznamená být
tajný: kdo vidí několik slov, dokáže zbytek dopočítat.

## accessibility

Trasa je tabulka s jedním řádkem na slovo: stav ve dvou šestnáctkových polovinách, přeložené bity,
otočení a slovo, a slovy i to, zda se ponechalo, nebo zahodilo. Plát kreslí nastavené a nulové bity
dvěma tóny, řádek na slovo, a stav i slovo právě kresleného řádku vypisuje jako text pod obrázkem.
Posuvník kroků se ovládá šipkami.

## objective.step-and-read

Posouvat 64bitový stav jedním násobením a jedním sčítáním a číst z něj slovo, které skryje slabinu jeho spodních bitů.

## objective.fair-bound

Říct, proč prostý zbytek po dělení zvýhodňuje malá čísla a jak zahození některých slov vyrovná šance všem.

## objective.jump

Přeskočit libovolný počet slov zdvojováním kroku místo braní po jednom.

## misconception.fit-for-secrets

Generátor, který projde statistickými testy, se hodí na klíče a hesla; tenhle se dá z výstupu předpovědět a nic tajného z něj vzejít nesmí.

## misconception.independent-streams

Dva proudy jednoho semínka jsou nezávislé; bez výstupní permutace je jedna posloupnost stavů jen druhá posunutá o konstantu, případně s opačným znaménkem, takže se na jejich nezávislost nesmí nic spoléhat.

## misconception.fair-remainder

Zbytek po dělení mezí je spravedlivý; pokud mez nedělí 2^32, dostanou nejmenší čísla o jedno slovo víc než ostatní.
