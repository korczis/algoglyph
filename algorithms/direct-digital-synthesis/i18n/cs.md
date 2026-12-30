---
schema: algoglyph.i18n/v1
id: direct-digital-synthesis
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:a5c96cf244796044"
  summary: "sha256:8b6bfb136f70a122"
  explanation: "sha256:74dbf5c63003b199"
  complexity: "sha256:b4bc078611927817"
  exercise.rounded-phase: "sha256:19029e6528f52bfa"
  exercise.check-lies: "sha256:cb6d3602d8921fa5"
  precondition.register-and-table-widths: "sha256:15e6be879fb5d8cd"
  precondition.word-below-half-the-range: "sha256:ec2b57cc1d58c8d9"
  property.phases-are-multiples-of-the-word: "sha256:6f1a0bbf230cf303"
  property.addresses-are-the-top-bits: "sha256:23ec6817900536eb"
  property.values-are-the-rounded-sine: "sha256:2cc5448a8f6f3816"
  property.register-period-is-the-first-return: "sha256:8c2513e4161ed848"
  property.frequency-follows-from-the-word: "sha256:4086d919d877e7a9"
  formal.scope: "sha256:70de383319303ac2"
  param.accumulator_bits: "sha256:e4028a2fdff29495"
  param.output_bits: "sha256:0ee3aa3c575d060f"
  param.sample_rate: "sha256:f96f4c9d0b0cd276"
  param.samples: "sha256:38877430f1bb70b4"
  param.table_bits: "sha256:20e5a445f6a05257"
  param.tuning_word: "sha256:70b02b9cadbb7a08"
  motivation: "sha256:1f07fb7cd436c48a"
  steps: "sha256:05bbb427713c06bf"
  complexity-interpretation: "sha256:831389c30544ce33"
  experiment: "sha256:47f2654e26a6d0a0"
  teaching: "sha256:b13efae6aee61a58"
  accessibility: "sha256:ad627a9737c740cb"
  objective.word-to-frequency: "sha256:a7df183fd481fbda"
  objective.no-drift: "sha256:5e99c9afdd767ec3"
  objective.bits-to-purity: "sha256:a8b329b3380a896a"
  misconception.table-tunes: "sha256:2722abaa4bc47339"
  misconception.error-is-noise: "sha256:3edd42d9c4119ec7"
  misconception.two-periods: "sha256:7998b4f456573d6b"
---

## title

Přímá digitální syntéza

## summary

Laditelná sinusovka jen z celých čísel: registr fáze roste při každém vzorku o stejné slovo a jednou za cyklus přeteče a jeho horní bity vyhledají sinus v tabulce.

## explanation

Registr má `accumulator_bits` bitů, takže `frequency` vlny je `tuning_word`·`sample_rate`/2^`accumulator_bits` a o jedničku větší slovo ji posune o `resolution`. Horních `table_bits` bitů je adresa do tabulky; zbytek se uřízne a právě to klade vedle vlny falešné tóny. Tabulka drží sinus zaokrouhlený na celá čísla o `output_bits` bitech. Registr je zpět na začátku po `period` vzorcích a nikdy neujíždí, protože se v něm nic nezaokrouhluje. `steps` drží fázi, adresu a hodnotu každého vzorku. Sinus se počítá zde z řady po přesné redukci rozsahu, jen čtyřmi aritmetickými operacemi, takže každý stroj dostane stejnou tabulku.

## complexity

O(1) na vzorek, jedno sčítání a jedno čtení z tabulky, a tabulka o 2^P položkách pro P adresních bitů

## exercise.rounded-phase

Nech registr držet jen to, co tabulka dokáže adresovat, jako by dolní bity nestálo za to ukládat, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Vlna stále vypadá jako sinus; její frekvence je špatně.

## exercise.check-lies

Stejně zkrácený registr a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.register-and-table-widths

accumulator_bits je celé číslo od 2 do 32, table_bits od 1 do 12 a nejvýše accumulator_bits a output_bits od 2 do 16.

## precondition.word-below-half-the-range

tuning_word je celé číslo od 1 do méně než poloviny rozsahu registru, samples od 1 do 512 a sample_rate číslo od 1 do 1e9.

## property.phases-are-multiples-of-the-word

na každý vzorek připadá jeden krok, v pořadí, a fáze vzorku n je n krát ladicí slovo, modulo rozsah registru

## property.addresses-are-the-top-bits

každá adresa je horních table_bits bitů své fáze

## property.values-are-the-rounded-sine

každá hodnota je sinus hostitele na dané adrese, zaokrouhlený na celý krok výstupu

## property.register-period-is-the-first-return

perioda je rozsah dělený svým největším společným dělitelem se slovem, první vzorek, při kterém se registr vrátí na začátek

## property.frequency-follows-from-the-word

rozlišení je vzorkovací frekvence dělená rozsahem a frekvence je slovo krát toto rozlišení

## formal.scope

Lean dokazuje pro vlastní model nad přirozenými čísly, že po libovolném počtu vzorků drží registr tento počet krát ladicí slovo modulo svůj rozsah, že je zpět na začátku po daném počtu vzorků právě tehdy, když ho uvedená perioda dělí, že fáze, kterou zastupuje adresa tabulky, je za fází registru o méně než jeden krok tabulky, a že každý referenční případ má uvedenou periodu a poslední fázi. Nic nedokazuje cokoli o tabulce sinů, jejím zaokrouhlení nebo spektru ani to, že skript v Rhai počítá tento model.

## param.accumulator_bits

šířka registru fáze

## param.table_bits

kolik horních bitů registru adresuje tabulku sinů, nejvýše všechny

## param.output_bits

šířka položky tabulky včetně znaménka

## param.tuning_word

o kolik registr roste při každém vzorku, pod polovinou jeho rozsahu

## param.sample_rate

vzorků za sekundu

## param.samples

kolik vzorků vytvořit

## motivation

Chceš-li přesunout rádiový kanál do středu pásma, potřebuješ sinus přesně správné frekvence, celé
hodiny a bez ujíždění, a musíš ji umět změnit hned, když posluchač otočí knoflíkem. Analogový
oscilátor nezvládá dobře ani jedno. Registr celých čísel zvládá obojí: frekvence je číslo přičítané
při každém vzorku, takže je přesná, na každém stroji stejná a nové číslo platí od dalšího vzorku bez
skoku ve vlně.

## steps

1. Dej registru `accumulator_bits` bitů, takže jeho rozsah je `2^accumulator_bits`, jeden celý cyklus.
2. Přečti `frequency` ze slova: jakou část rozsahu slovo přidá, takovou část vzorkovací frekvence dá.
3. Při každém vzorku vezmi horních `table_bits` bitů fáze jako adresu a přečti tam sinus.
4. Přičti k fázi `tuning_word` a přenos zahoď.
5. Registr je zpět na začátku po `period` vzorcích, což je rozsah dělený mocninami dvou, které s ním slovo sdílí.

```math
f = \frac{M f_s}{2^a}, \qquad \varphi_{n+1} = (\varphi_n + M) \bmod 2^a
```

Frekvence f je slovo M krát vzorkovací frekvence, děleno rozsahem registru o a bitech. S každým vzorkem
fáze φ vzroste o M a na konci rozsahu přeteče.

```math
P = \frac{2^a}{\gcd(2^a, M)}
```

Registr se opakuje po P vzorcích: je to jeho rozsah dělený největším dělitelem, který má společný se
slovem.

## complexity-interpretation

Vzorek stojí jedno sčítání a jedno čtení bez ohledu na frekvenci, takže syntezátor běží plnou
rychlostí rádia. Paměť se s každým adresním bitem zdvojnásobí, zatímco nejsilnější falešný tón klesne
o šest decibelů; proto skutečné návrhy ukládají čtvrtinu sinu a zbytek zrcadlí. Rozšíření registru
nestojí skoro nic a s každým bitem půlí krok frekvence.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/direct-digital-synthesis) a spusť
požadavek níže. Čti `phase` a `address` vedle sebe: fáze roste pokaždé o 3000, adresa o dvě nebo tři.
Pak nastav `tuning_word` na 3072, jehož dolních deset bitů je nulových, a uvidíš, že adresa roste při
každém vzorku přesně o 3.

```json input
{"accumulator_bits":16,"table_bits":6,"output_bits":8,"tuning_word":3000,"sample_rate":48000,"samples":32}
```

## teaching

Zeptej se studentů, jak může registr, který drží jen celá čísla, vytvořit frekvenci, která nedělí
vzorkovací: vlna se v každém cyklu vzorkuje na jiném místě a registr si pamatuje kde. Rozbité cvičení
zahodí bity, které tabulka nepoužije, což vypadá neškodně, protože se nikdy nedostanou na výstup;
frekvence se hned pokazí, protože právě z těchto bitů vznikají další cykly. Řekni nahlas, že soubor
v Leanu dokazuje přesnost registru a jeho periodu, ne čistotu sinusovky.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s fází, adresou a hodnotou, takže stoupání i
přetečení se čtou jako čísla. `frequency`, `resolution` a `period` jsou jednotlivé hodnoty, které
čtečka obrazovky přečte. Posuvník kroků prochází vzorky šipkami.

## objective.word-to-frequency

Přečíst frekvenci z ladicího slova a nejjemnější krok ze šířky registru.

## objective.no-drift

Vysvětlit, proč vlna nikdy neujíždí, i když je její frekvence zlomkem vzorkovací frekvence.

## objective.bits-to-purity

Dát do souvislosti adresní bity tabulky s nejsilnějším falešným tónem, šest decibelů na bit.

## misconception.table-tunes

Větší tabulka neladí jemněji; krok určuje šířka registru a tabulka jen čistotu.

## misconception.error-is-noise

Uříznutí bitů fáze nepřidá rovnoměrný šum; chyba se opakuje, takže se soustředí do několika falešných tónů.

## misconception.two-periods

Perioda registru není periodou vlny; vlna může procházet nulou kdekoli mezi dvěma vzorky a přesně se zopakuje až mnohem později.
