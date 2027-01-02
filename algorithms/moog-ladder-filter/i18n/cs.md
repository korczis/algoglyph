---
schema: algoglyph.i18n/v1
id: moog-ladder-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:f7a88a89fd56831b"
  summary: "sha256:d5c0b35fcb35b6cb"
  explanation: "sha256:3228a50ae87702cc"
  complexity: "sha256:70249f697b2c7c9c"
  exercise.delay-in-the-loop: "sha256:c13b7e02b49c5924"
  exercise.check-lies: "sha256:c8c673ecd595f51a"
  precondition.sound-into-the-ladder: "sha256:045d80b23cff588e"
  precondition.cutoffs-below-half-the-rate: "sha256:83f024b03abd1d2d"
  precondition.resonance-up-to-four: "sha256:08988a486b8344f7"
  property.pull-is-the-tangent: "sha256:b45c05c963200e8a"
  property.loop-without-a-delay: "sha256:fe59737db198b5a3"
  property.stages-one-after-another: "sha256:aadc06cea419d3ee"
  formal.scope: "sha256:989c2d7855a1e31a"
  param.cutoffs: "sha256:8d41845b95322a83"
  param.resonance: "sha256:4a450ea248714008"
  param.sample_rate: "sha256:ef63bdf555e43d96"
  param.samples: "sha256:28b578b9150312f6"
  motivation: "sha256:79e00ac6972cc85d"
  steps: "sha256:4dfc01cfd9c0c512"
  complexity-interpretation: "sha256:6384e70acc730899"
  experiment: "sha256:9c3b9e35b317d8b4"
  teaching: "sha256:e61d2e58b1c2734f"
  accessibility: "sha256:463ddac0237e6192"
  objective.why-a-peak: "sha256:e394427562343399"
  objective.solved-at-once: "sha256:dbdfb7a805c87943"
  objective.peak-and-bass: "sha256:18b65f89d51dd482"
  misconception.half-power-at-cutoff: "sha256:3dd23f2619981c7d"
  misconception.only-a-peak: "sha256:722c94c14766d658"
  misconception.steep-means-ringing: "sha256:e4cc36d27916b793"
---

## title

Moogův žebříkový filtr

## summary

Dolní propust syntezátoru Moog: čtyři stejné stupně za sebou, a co opustí poslední, to se odečte od toho, co vstupuje do prvního.

## explanation

Každý stupeň nechá svůj výstup běžet za vstupem, tím rychleji, čím vyšší je mezní frekvence. Jeden po druhém uberou tomu, co leží nad ní, 24 decibelů na oktávu. Na mezní frekvenci každý stupeň otočí tón o osminu kruhu, takže po čtyřech stojí na hlavě a jeho odečtení od vstupu ho přičte: `resonance` říká, kolik se vrací. Při 4 se tón na mezní frekvenci udrží sám. Stupně sčítají podle lichoběžníkového pravidla a smyčka se jednou za vzorek vyřeší pro to, co do žebříku vstupuje, `fed`, bez vloženého zpoždění. `cutoffs` drží jednu hodnotu pro celý zvuk nebo jednu pro každý vzorek. `steps` drží `pull`, což je tangens pí krát mezní frekvence děleno vzorkovací, pak `fed` a to, co opouští každý stupeň; poslední je `value`.

## complexity

O(n) pro n vzorků, s pamětí na čtyři čísla

## exercise.delay-in-the-loop

Vracej to, co žebřík opustilo o vzorek dřív, jako to dělaly první digitální kopie, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Filtr je rozladěný, a to tím víc, čím výš je mezní frekvence.

## exercise.check-lies

Vydávej to, co opustilo třetí stupeň, za čtvrtý a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.sound-into-the-ladder

samples je 1 až 4096 čísel v rozsahu ±1e6.

## precondition.cutoffs-below-half-the-rate

sample_rate je od 1 do 1e7 a cutoffs je jedno číslo od 0,001 do 0,499 z něj nebo jedno pro každý vzorek.

## precondition.resonance-up-to-four

resonance je číslo od 0 do 4.

## property.pull-is-the-tangent

pro každý vzorek je krok a jeho pull je tangens pí krát mezní frekvence děleno vzorkovací

## property.loop-without-a-delay

co vstupuje do žebříku a co opouští jeho poslední stupeň, je řešení pěti rovnic najednou

## property.stages-one-after-another

co opouští první tři stupně, je to, co dá řešení pěti rovnic najednou

## formal.scope

Lean dokazuje pro vlastní model celého běhu nad zlomky, který jde tělem smyčky příkaz za příkazem, a pro každý pull a rezonanci, které nejsou pod nulou, že do žebříku vstupuje vzorek bez rezonance krát to, co ho v témže okamžiku opouští; že se každý stupeň pohne o pull krát to, oč je jeho vstup napřed, půl podle minula a půl podle teď, i když se pull mezi vzorky mění; že výstupy běhu jsou jediné, které těmto rovnicím vyhoví; že vážený součet zvuků dá týž součet odpovědí; že ustálená konstanta opouští každý stupeň vydělená jedničkou a rezonancí; že když nic nevstupuje, trvá stálý tón bez zesílení i zeslabení právě tehdy, když je čtverec velikosti (1 + iw)⁴ + r nulový, a to je jen na mezní frekvenci a jen při rezonanci čtyři; a že každý referenční případ má uvedené výstupy. Nic nedokazuje, že zesílení je jedna lomeno odmocninou té velikosti, že lupnutí pod čtyřkou dozní, že pull je tangens mezní frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

zvuk, 1 až 4096 hodnot v rozsahu ±1e6

## param.sample_rate

vzorků za sekundu, 1 až 1e7

## param.cutoffs

mezní frekvence, od 0,001 do 0,499 vzorkovací: jedna hodnota, nebo jedna pro každý vzorek

## param.resonance

kolik z výstupu se odečítá od vstupu, 0 až 4; při 4 filtr zpívá sám

## motivation

Pila přímo z oscilátoru je ostrá a pořád stejná. Pošli ji filtrem, který se zavírá, jak tón doznívá, s vrcholem
jedoucím na zavírající se hraně, a je z ní basa nesčetných desek.

## steps

1. Převeď mezní frekvenci na `pull` a ten na díl vstupu, který stupeň pustí dál hned.
2. Zeptej se, co by žebřík v tomto vzorku dal, kdyby do něj nic nevstoupilo.
3. S tím vyřeš smyčku pro to, co do něj vstoupí: `fed`.
4. Projdi čtyři stupně; každý dá svůj díl vstupu a toho, co drží.
5. Dej každému stupni druhou polovinu kroku.

```math
g = \tan \frac{\pi f_c}{f_s}
```

Pull g je tangens úhlu mezní frekvence, tedy pí krát mezní frekvence děleno vzorkovací.

## complexity-interpretation

Deset součinů na vzorek, ať je rezonance jakákoli. Nová mezní frekvence stojí navíc tangens a dvě dělení, a proto
s ní nástroje často hýbou jen jednou za několik vzorků.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/moog-ladder-filter) a spusť požadavek níže,
lupnutí do žebříku s rezonancí 4. Po prvních několika vzorcích se `value` každé čtyři vzorky opakuje obrácené a nikdy
se nezmenší. Nastav `resonance` na 3 a dozní.

```json input
{"samples":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"sample_rate":48000,"cutoffs":[6000],"resonance":4}
```

## teaching

Postavte čtyři žáky do řady, každý s malým zpožděním napodobuje ruku toho před sebou a první dělá opak posledního.
Při jednom tempu se řada rozvlní sama. První rozbité cvičení vloží zpoždění do drátu; zeptejte se, kterým směrem se
vrchol pohne.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s tím, co vstoupilo a co opustilo každý stupeň, a obrázek má
pro každé z nich pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník kroků se ovládá šipkami.

## objective.why-a-peak

Vysvětlit, proč odečtení výstupu od vstupu udělá vrchol u mezní frekvence a nikde jinde.

## objective.solved-at-once

Říct, proč se celá smyčka musí řešit najednou a co by v ní udělalo zpoždění.

## objective.peak-and-bass

Vyčíst z rezonance, jak silný je vrchol a kolik se ztratí z basů.

## misconception.half-power-at-cutoff

Mezní frekvence není místo, kde je výkon poloviční; bez rezonance tam čtyři stupně dohromady ztratily dvanáct decibelů.

## misconception.only-a-peak

Rezonance nepřidá jen vrchol; ubere i basy, na pětinu, když filtr zpívá.

## misconception.steep-means-ringing

Čtyři stupně za sebou samy nezvoní, ať jsou jakkoli strmé; rozezvučí je až cesta zpátky.
