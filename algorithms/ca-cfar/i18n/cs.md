---
schema: algoglyph.i18n/v1
id: ca-cfar
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:29aa56466bed1966"
  summary: "sha256:f8ffc6b779d451aa"
  explanation: "sha256:b748cddf083b09b7"
  complexity: "sha256:d8057f4e7b49f686"
  exercise.no-guard: "sha256:8ea1b2ccba8df841"
  exercise.check-lies: "sha256:493baf7bc5204cd5"
  precondition.powers-in-cells: "sha256:c7c84203a853771a"
  precondition.guard-leaves-neighbours: "sha256:2e953cfd3ec4f07f"
  precondition.rate-of-false-alarms: "sha256:6815994087e776ba"
  property.threshold-from-the-neighbours: "sha256:29312ef3ee29a0e8"
  property.hits-above-the-threshold: "sha256:130f011db88e5f5c"
  formal.scope: "sha256:4b4de41f6d72f1cc"
  param.false_alarm: "sha256:d13073fece79b6f4"
  param.guard: "sha256:706109edbe343fd1"
  param.powers: "sha256:c870072ca71cac2e"
  param.train: "sha256:17a61e240c6f0028"
  motivation: "sha256:83f73e893cc58ef2"
  steps: "sha256:06f039a0a0371f5a"
  complexity-interpretation: "sha256:8e89c6ac70d9efa6"
  experiment: "sha256:33d43d57a3f902b9"
  teaching: "sha256:fa237f7ddd8668f6"
  accessibility: "sha256:5c2c35aec52fda2f"
  objective.a-multiple: "sha256:8d3e47507a3d8d7b"
  objective.what-the-guard-is-for: "sha256:405e66dd27582d11"
  objective.how-many-neighbours: "sha256:9ec3c96793555358"
  misconception.not-zero: "sha256:8a2a71ef7b4be408"
  misconception.targets-found: "sha256:bfdb148c16bed7e0"
  misconception.more-neighbours: "sha256:6939109974cc2627"
---

## title

Detekce CFAR s průměrem okolí

## summary

Najde, co vyčnívá ze šumu neznámé a proměnlivé síly, s předem zvoleným podílem planých poplachů.

## explanation

Každý výkon se porovná se svými sousedy. `guard` buněk po obou stranách se vynechá, protože cíl do nich přesahuje; `train` buněk za nimi se zprůměruje a dá šum toho místa. Průměr se vynásobí činitelem a je z něj práh. V šumu s exponenciálně rozděleným výkonem propustí činitel `m · (rate ^ (-1 / m) - 1)` pro `m` sousedů klidnou buňku s pravděpodobností `false_alarm`, ať je šum jakkoli silný. U kraje je sousedů méně a činitel se bere pro tolik, kolik jich je. `steps` drží pro každou buňku průměr `noise`, počet `cells` v něm, práh `threshold` a zda je buňka zásah (`hit`); `hits` zásahy vypisuje.

## complexity

O(n · t) pro n buněk s t sousedy po každé straně; O(n) s průběžnými součty

## exercise.no-guard

Nech sousedy začínat hned vedle buňky, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Okraj samotného cíle se teď počítá za šum.

## exercise.check-lies

Tvrď, že se nic nenašlo, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.powers-in-cells

powers je 2 až 4096 čísel od 0 do 1e12.

## precondition.guard-leaves-neighbours

guard je celé číslo od 0 do 64 a výkonů je aspoň 2 · guard + 2, train je celé číslo od 1 do 32.

## precondition.rate-of-false-alarms

false_alarm je od 1e-9 do 0,5.

## property.threshold-from-the-neighbours

každý práh je činitel pro žádaný podíl krát průměr buněk za ochranným pásmem

## property.hits-above-the-threshold

zásahy jsou právě buňky, jejichž výkon je nad prahem, popořadě

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, že vynásobení všech výkonů jedním číslem vynásobí jím i každý práh, že pro kladné číslo jsou pak zásahy tytéž buňky, že práh buňky nezávisí na jejím vlastním výkonu, že její sousedé jsou právě buňky v uvedených vzdálenostech, že tam, kde činitel splňuje zákon o podílu, je buňka zásahem právě tehdy, když to řekne zkouška ze samotného podílu, že případ má jediný seznam prahů a jediný seznam zásahů a že každý referenční případ má činitele splňující zákon o podílu a uvedené prahy a zásahy. Nic nedokazuje samotný zákon o podílu, který je tvrzením o pravděpodobnosti šumu, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.powers

výkon v každé buňce, 2 až 4096 hodnot od 0 do 1e12, ne v decibelech

## param.guard

vynechané buňky po každé straně, 0 až 64; výkonů musí být aspoň dvakrát tolik a dva navíc

## param.train

průměrované buňky po každé straně za ochranným pásmem, 1 až 32

## param.false_alarm

podíl klidných buněk, který smí projít, 1e-9 až 0,5

## motivation

Kdo číhá na signály, slyší většinou šum a nikdy neví předem, jak bude silný. Pevný práh potřebuje někoho, kdo
ho pořád nastavuje. Tenhle se nastaví sám, na každé frekvenci a v každé chvíli, podle toho, co je slyšet hned vedle.

## steps

1. U buňky vynech ochranné buňky po obou stranách.
2. Zprůměruj výkony sousedů za nimi.
3. Vynásob činitelem pro jejich počet a žádaný podíl planých poplachů.
4. Buňka je zásah, když je její výkon výš.

## complexity-interpretation

Skript sčítá sousedy každé buňky znovu, což pokaždé stojí jejich počet, ale nenechá hromadit zaokrouhlení.
S průběžným součtem všech výkonů je každý průměr rozdíl a počet sousedů nestojí nic.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/ca-cfar) a spusť požadavek níže. Pátá buňka
má 40 nad prahem 6,69 a je jediný zásah. Buňka s 3 vedle ní zásah není. Nastav `guard` na 0: cíl se pořád
najde, ale šum kolem jeho sousedů teď vychází na 11 a víc.

```json input
{"powers":[1,2,1,1,40,3,1,2,1,1],"guard":1,"train":2,"false_alarm":0.05}
```

## teaching

Dejte třídě vytištěnou řadu čísel s jedním velkým a dvě takové řady z míst s různým šumem. Ať najdou jednu
úroveň, která odhalí obě. Žádná není; pak se zeptejte, čím ji nahradit.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na buňku se šumem, počtem sousedů, prahem a tím, zda je to zásah,
takže nic nezávisí na barvě. Posuvník kroků prochází buňky šipkami.

## objective.a-multiple

Vysvětlit, proč je práh násobkem šumu, a ne pevnou úrovní.

## objective.what-the-guard-is-for

Říct, k čemu jsou ochranné buňky.

## objective.how-many-neighbours

Posoudit, jak počet sousedů vyměňuje klidný práh za ostrý zrak.

## misconception.not-zero

Stálý podíl planých poplachů není nulový; je zvolený a zásahy ho dodrží.

## misconception.targets-found

Podíl nalezených cílů stálý není; klesá s jejich silou.

## misconception.more-neighbours

Víc sousedů nepomůže vždy; kde se šum mění, vypovídají o jiném místě.
