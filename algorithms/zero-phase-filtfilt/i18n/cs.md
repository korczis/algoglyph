---
schema: algoglyph.i18n/v1
id: zero-phase-filtfilt
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:28247cb20eac425d"
  summary: "sha256:99e3d455afc45a10"
  explanation: "sha256:c7e67a9a4e0b52a8"
  complexity: "sha256:302562f565bd2b07"
  exercise.both-from-the-start: "sha256:f0fe55f40e5ff740"
  exercise.check-lies: "sha256:46e8c61a22d98b48"
  precondition.recording-to-filter: "sha256:61833aad5f3d0a90"
  precondition.sections-that-settle: "sha256:c677e49b29fe2a7b"
  property.same-pass-from-both-ends: "sha256:e455ddd7cfb2bd3c"
  property.first-pass-energy: "sha256:4e7446fdda0fc589"
  formal.scope: "sha256:d38a685ba9d8eb21"
  param.samples: "sha256:9cd14b0bd0c375e5"
  param.sections: "sha256:a55415224ecb3715"
  param.settled: "sha256:a3f82b00e28d5f88"
  motivation: "sha256:e588a90a5d475617"
  steps: "sha256:3b50d05efc468909"
  complexity-interpretation: "sha256:b285dca87e5d48a2"
  experiment: "sha256:444bfb990471e9a8"
  teaching: "sha256:f47eb160b606d12e"
  accessibility: "sha256:c45709d9b5eedce6"
  objective.delay-taken-back: "sha256:f23b0759d3e36d3e"
  objective.strength-squared: "sha256:49bc0663b73f28ca"
  objective.start-of-their-own: "sha256:400384cd163df629"
  misconception.not-one-pass: "sha256:9f126952dca5f86b"
  misconception.not-live: "sha256:c1746a55d20c9056"
  misconception.both-sides: "sha256:c01b12bfad82ab03"
---

## title

Filtrace tam a zpět s nulovou fází

## summary

Nahrávka filtrovaná jednou od začátku a jednou od konce, takže se v ní nic neopozdí.

## explanation

Každý filtr, který běží v čase, zpožďuje to, co propustí, některé výšky víc než jiné. Nahrávku lze filtrovat dvakrát: druhý průchod bere výsledek prvního od posledního vzorku k prvnímu a zpozdí ho o stejně na druhou stranu. Zbude jen síla, umocněná na druhou. Filtr je řada `sections` po pěti číslech, b0, b1, b2, a1 a a2: y = b0 x + b1 x' + b2 x'' - a1 y' - a2 y''. Cesta zpět jde každou sekcí obráceně: co se sčítalo, to se rozděluje, a co se rozdělovalo, to se sčítá. Nahrávka nezačíná z ticha. S `settled` se první hodnota odečte a vrátí se to, co filtr udělá z konstanty té velikosti: jako by tu první hodnota byla odjakživa. Totéž se udělá s poslední hodnotou před cestou zpět. `steps` drží oba průchody, `energy` je energie prvního.

## complexity

O(n · s) pro n vzorků a s sekcí

## exercise.both-from-the-start

Ať i druhý průchod běží od začátku, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zpoždění je teď dvojnásobné, ne zrušené.

## exercise.check-lies

Tvrď, že první průchod neměl žádnou energii, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.recording-to-filter

samples je 1 až 4096 čísel v rozsahu ±1e6 a settled je true nebo false.

## precondition.sections-that-settle

sections je 1 až 8 řádků po pěti číslech v rozsahu ±1000, a2 je v rozsahu ±0,99999 a velikost a1 je aspoň o 0,00001 menší než 1 + a2.

## property.same-pass-from-both-ends

forward je obyčejný filtr přes vzorky a value tentýž filtr přes forward od jeho konce

## property.first-pass-energy

energy je energie prvního průchodu a z ticha je to to, co mají vzorky společného s hodnotami

## formal.scope

Lean dokazuje pro vlastní model nad zlomky, každý signál a každou řadu sekcí, že z ticha dává každá sekce rekurzi, podle které je známa, že z ticha je cesta zpět celou řadou totéž co cesta tam signálem čteným od konce, že jeden signál má s druhým filtrovaným tam a zpět společného tolik co druhý s prvním, že signál má se svou filtrovanou podobou společné to, co má první průchod energie, nikdy pod nulou, že odečíst hodnotu a vrátit její díl podle zesílení je totéž jako sekce, z nichž každá drží svou první hodnotu odjakživa, že s tímto začátkem vyjde konstanta v každém vzorku jako ona sama krát čtverec zesílení a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že událost zůstane na svém místě nebo si nechá znaménko, které frekvence projdou a jak silně, že se sekce ustálí, že jsou správně konce nahrávky, která není konstantní, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

nahrávka, 1 až 4096 hodnot v rozsahu ±1e6

## param.sections

1 až 8 sekcí po pěti číslech, b0, b1, b2, a1, a2; každá se musí ustálit

## param.settled

zda se první a poslední hodnota berou, jako by tu byly odjakživa

## motivation

Kdy srdce udeřilo, kdy se začala třást zem? Filtr křivku vyčistí a posune. Pusť ho po nahrávce zpátky a posun je
pryč.

## steps

1. Od každého vzorku odečti první hodnotu.
2. Pošli vzorky všemi sekcemi od prvního k poslednímu.
3. Vrať první hodnotu krát zesílení celé řady.
4. Udělej totéž od posledního vzorku k prvnímu, s poslední hodnotou výsledku a s každou sekcí obrácenou.

```math
y_n = b_0 x_n + b_1 x_{n-1} + b_2 x_{n-2} - a_1 y_{n-1} - a_2 y_{n-2}
```

Jedna sekce dá poslední tři vstupy a poslední dva výstupy, každý krát jedno z jejích pěti čísel.

## complexity-interpretation

Dvakrát tolik práce jako jedna filtrace a místo pro celou nahrávku. Na tom, jak dlouhé zpoždění se ruší,
nezáleží.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/zero-phase-filtfilt) a spusť požadavek níže,
jedno lupnutí o síle 8 uprostřed. První průchod nechá za lupnutím 4, 2, 1 a půl a před ním nic. Po obou je něco na
obou stranách. Nastav `settled` na false a porovnej poslední vzorky.

```json input
{"samples":[0,0,0,8,0,0,0],"sections":[[0.5,0,0,-0.5,0]],"settled":true}
```

## teaching

Nakresli na proužek papíru lupnutí a rozmaž ho prstem doprava. Proužek otoč a rozmaž ho doprava znovu. Skvrna je
teď širší a její střed je tam, kde bylo lupnutí.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou po jednom průchodu a po obou, takže nic nezávisí
na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.delay-taken-back

Vysvětlit, jak druhý průchod od konce ruší zpoždění prvního.

## objective.strength-squared

Říct, co dva průchody udělají se silou tónu na hraně.

## objective.start-of-their-own

Říct, proč konce nahrávky potřebují vlastní začátek.

## misconception.not-one-pass

Dva průchody nenechají sílu takovou, jakou ji má jeden; umocní ji na druhou, takže hrana leží níž.

## misconception.not-live

Živě to nejde, protože druhý průchod začíná posledním vzorkem.

## misconception.both-sides

Žádné zpoždění neznamená žádnou stopu před událostí; hrana se rozmaže na obě strany.
