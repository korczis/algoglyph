---
schema: algoglyph.i18n/v1
id: rds-block-sync
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:0ae75c2b8d81c089"
  summary: "sha256:d8022e7ead989af4"
  explanation: "sha256:f1bdab7dc34de625"
  complexity: "sha256:278e92a92b7fb6c6"
  exercise.starts-at-one-block: "sha256:ee09f68762cfd06e"
  exercise.check-lies: "sha256:a2409b0905160725"
  precondition.stream-of-bits: "sha256:5efc102f7cf647cb"
  precondition.repair-up-to-five: "sha256:44f6ee1c39c3c9da"
  property.starts-at-the-first-pair: "sha256:97538065c7f3edcb"
  property.a-block-every-26-bits: "sha256:35f5d72b872e29f9"
  property.only-short-bursts-repaired: "sha256:4b365d36c741cfad"
  property.station-name-and-losses: "sha256:fce80480933433f3"
  formal.scope: "sha256:bcfc892df90f346a"
  param.bits: "sha256:17601397c1a2bd25"
  param.repair: "sha256:e181edb99305f277"
  motivation: "sha256:13a623491a17f856"
  steps: "sha256:8fdcf7f79cbeb7a5"
  complexity-interpretation: "sha256:73b68063cd3036c6"
  experiment: "sha256:de117a1e7b62b032"
  teaching: "sha256:3b4bc34bf7dac241"
  accessibility: "sha256:e8ac0ed742108787"
  objective.check-bits-as-a-mark: "sha256:d62601e13a379baf"
  objective.what-a-syndrome-hides: "sha256:f874380510f21702"
  objective.weigh-the-repair: "sha256:6e6421d85c7bff1b"
  misconception.word-sent-beside: "sha256:e4af2cf2aed0edd5"
  misconception.right-syndrome-right-block: "sha256:4279325185d4b2d8"
  misconception.repair-more: "sha256:c34ffdcf6f5c0401"
---

## title

Synchronizace bloků RDS

## summary

Kde v proudu bitů začínají bloky systému RDS a co v nich stanice říká.

## explanation

Stanice posílá své jméno v blocích po 26 bitech: 16 datových a 10, které je kontrolují, s přičteným jedním ze slov A, B, C, C2 nebo D, které říká, kolikátý blok ze skupiny čtyř to je. Blok bez chyb po dělení generátorem nechá právě to slovo, svůj syndrom (`syndrome`). Hledání se tedy posouvá bit po bitu, dokud jedno místo a místo o 26 bitů dál neukážou dvě slova, která jdou po sobě; to je `start`, nebo −1. Odtud je každých 26 bitů blok, jehož slovo je známé předem: C nebo C2 určí bit bloku B před ním, nebo syndrom, je-li tento B ztracený. Blok s jiným syndromem má chyby: shluk do `repair` bitů, který by takový syndrom nechal, se vrátí zpátky a každý jiný znamená, že je blok ztracený a jeho data −1. `station` je kód v prvním bloku A, který prošel, nebo −1; `name` osm písmen, která skupiny typu 0 nesou po dvou, s _ za ta, která ještě chybí; `lost` počet bloků, které se vzdaly. `steps` drží pro každý blok jeho místo, očekávané slovo, nalezený syndrom, data a co se s ním stalo.

## complexity

O(n) dělení 26 bitů pro proud n bitů a u bloku s chybami jedno navíc za každý z nejvýše 367 shluků

## exercise.starts-at-one-block

Vezmi první místo, kde vypadá správně jediný blok, a neptej se na jeho následníka, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. V dlouhém proudu šumu vypadá náhodou správně jedno místo ze dvou set; tady stojí před první skupinou zatoulaný blok B.

## exercise.check-lies

Oprava rozbitá tak, že vrací shluk o místo vedle, a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.stream-of-bits

bits je text o 26 až 4096 znacích, každý 0 nebo 1.

## precondition.repair-up-to-five

repair je celé číslo od 0 do 5.

## property.starts-at-the-first-pair

start je první místo, od kterého jdou po sobě dva bloky bez chyb, nebo -1

## property.a-block-every-26-bits

na každý celý blok od začátku připadá jeden krok, po řadě, se syndromem bitů, které přišly

## property.only-short-bursts-repaired

blok je v pořádku bez chyb, opravený tam, kde jeho syndrom vysvětlí jeden shluk do repair bitů, a jinak ztracený

## property.station-name-and-losses

station, name a lost jsou přečtené z bloků, které prošly

## formal.scope

Lean dokazuje pro vlastní model přijímače nad bloky po 26 bitech s šestnácti kroky dělení jako ve skriptu, že žádný shluk do 10 bitů nenechá syndrom nulový, že zkoušené shluky jsou právě chyby, které leží v tolika místech, a žádné dva do 5 bitů nenechají tentýž syndrom, že při známém slově vyjdou data tak, jak byla vyslána, právě když není chyba žádná nebo se všechny vejdou do opravy, že začátek je první dvojice, že běh přes celé skupiny za bity bez dvojice začne u první skupiny a dá každý blok, všechna data i stanici, když první dva bloky přišly bez chyb a chyby každého dalšího se vejdou do opravy, která jediná chyba změní třetí blok jednoho druhu v druhý a že každý referenční případ má uvedená místa, syndromy, druhy, data, stanici, ztráty a jméno. Nic nedokazuje, že první dvojice je v šumu správný začátek, jak se jméno skládá mimo tyto případy, ani to, že skript v Rhai počítá tento model.

## param.bits

proud, 26 až 4096 znaků 0 nebo 1

## param.repair

nejdelší shluk chyb, který se vrátí zpátky, v bitech; 0 neopravuje nic

## motivation

Otoč ladicím knoflíkem v autě a objeví se jméno stanice. Přišlo jako šepot vedle hudby, 1187 bitů za
sekundu, bez pauzy a bez značky, kde začíná slovo. V tunelu může být špatně polovina bitů. Kód, který ho
nese, řeší obojí najednou: týchž deset bitů, které najdou chyby, řekne i to, kde blok začíná a který to je.

## steps

1. Vezmi 26 bitů od každého místa a vyděl je; zbytek je `syndrome`.
2. Hledej místo, kde je to jedno z pěti slov a o 26 bitů dál slovo, které po něm následuje: `start`.
3. Odtud ber blok po bloku a věz, které slovo čekat.
4. Kde přijde jiný syndrom, najdi jeden shluk do `repair` bitů, který ho vysvětlí, a ty bity obrať zpátky.
5. Přečti `station` z bloku A a ze skupin typu 0 po dvou písmenech `name`.

```math
s(x) = w(x) \bmod g(x), \qquad g(x) = x^{10} + x^8 + x^7 + x^5 + x^4 + x^3 + 1
```

Těch 26 bitů jsou koeficienty mnohočlenu w a syndrom s je to, co zbude po dělení generátorem g, v
aritmetice, kde jedna a jedna je nula.

## complexity-interpretation

Hledání dělí jednou za každý bit, na sekundu příjmu asi tisíc malých dělení. Oprava zkouší každý shluk,
nejvýš 367; přijímač je má v tabulce a syndrom v ní vyhledá, protože žádné dva nejsou stejné.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/rds-block-sync) a spusť požadavek níže,
blok A a blok B. Syndromy jsou 252 a 408, slova pro A a B, a stanice je 9002, obvykle psaná 232A. Obrať
poslední bit textu a spusť znovu: `start` je -1, protože teď za sebou nejdou žádné dva bloky bez chyby.

```json input
{"bits":"0010001100101010001000000100000100000010000111101011","repair":2}
```

## teaching

Udělej jedno dělení na papíře s mnohočlenem třetího stupně, pak přičti vzorek chyb a vyděl znovu: zbytek
se změní jen o zbytek těch chyb. To je celá myšlenka a soubor v Leanu ji dokazuje pro každý blok. První
rozbité cvičení věří jedinému zásahu; zeptej se, jak často by ho šum oklamal. Řekni nahlas, že důkaz
o shlucích neříká nic o chybách rozházených.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na blok s místem, písmenem, syndromem, daty a osudem, takže
nic nezávisí na barvě. `station`, `name` a `lost` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází bloky šipkami.

## objective.check-bits-as-a-mark

Vysvětlit, jak mohou kontrolní bity označit začátek bloku, když v proudu žádná jiná značka není.

## objective.what-a-syndrome-hides

Určit, které vzorky chyb může syndrom znamenat a které skryje.

## objective.weigh-the-repair

Zvážit opravu, která zachrání bloky, proti špatným datům, která pustí.

## misconception.word-sent-beside

Slovo se neposílá vedle bloku; je přičtené do kontrolních bitů a nestojí nic.

## misconception.right-syndrome-right-block

Blok se správným syndromem není jistě správný; jeden z 1024 náhodných bloků ho má náhodou.

## misconception.repair-more

Opravovat víc není vždy lepší; oprava hádá nejpravděpodobnější shluk a při mnoha chybách hádá často špatně.
