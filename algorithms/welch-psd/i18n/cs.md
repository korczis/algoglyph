---
schema: algoglyph.i18n/v1
id: welch-psd
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:b26450daf55d8ce8"
  summary: "sha256:1dcd58e31ef2c690"
  explanation: "sha256:f832056e825b3984"
  complexity: "sha256:735d2d789dcff870"
  exercise.one-side-only: "sha256:d3a0a6a258eef150"
  exercise.check-lies: "sha256:3631518390e63130"
  precondition.signal-of-a-segment: "sha256:7f7fafe3b3433482"
  precondition.segment-hop-and-window: "sha256:b55f0f4b8b6eeda6"
  property.density-of-the-autocorrelation: "sha256:144634cfc9113b42"
  property.power-of-the-segments: "sha256:0670df56d0a3c33e"
  formal.scope: "sha256:7c3271c4ed78de7c"
  param.hop: "sha256:24cb7da3bcf2257a"
  param.rate: "sha256:46c197f9c9c5fb8f"
  param.samples: "sha256:7bd15537e6c49ca7"
  param.segment: "sha256:9917907fc5acbdab"
  param.window: "sha256:0e5317bfeaf8bdb2"
  motivation: "sha256:f24852c1fa4ff231"
  steps: "sha256:7ccafc558dca5ed8"
  complexity-interpretation: "sha256:795b0f7ca2811a70"
  experiment: "sha256:a8d63250393d7150"
  teaching: "sha256:85cfbf34a75c409e"
  accessibility: "sha256:34384cbcca818db2"
  objective.longer-is-not-calmer: "sha256:8a65bf580a0382f6"
  objective.length-of-a-segment: "sha256:0429ecd9244fbc53"
  objective.what-overlap-wins: "sha256:b2fb3253e0e502ba"
  misconception.one-long-transform: "sha256:798f4821c00c7d1b"
  misconception.overlapping-is-independent: "sha256:72f85c20a520c7e7"
  misconception.density-is-power: "sha256:ac6e801b7feb7fa7"
---

## title

Welchova metoda

## summary

Jak je výkon zašuměného signálu rozložen po frekvencích, přečteno v klidu: mnoho krátkých spekter a jejich průměr.

## explanation

Signál se rozřeže na úseky po `segment` vzorcích, další začíná vždy o `hop` vzorků později, takže se smějí překrývat. Každý se zváží oknem, které ztlumí jeho konce, a převede se do frekvencí. Čtverce velikostí všech převodů se zprůměrují a vydělí hodnotou `rate` a energií okna; vyjde výkon na hertz. Každá frekvence kromě první a poslední stojí za sebe i za svůj zrcadlový obraz pod nulou, a počítá se dvakrát. Jedno spektrum samo skáče asi o tolik, jak je vysoké, ať je jakkoli dlouhé; průměr mnoha ne. `density` drží hodnoty od 0 do poloviny vzorkovací frekvence, `rate / segment` od sebe, a `power` jejich součet v jednotce signálu. `steps` drží pro každý úsek, kde začíná, jeho vlastní výkon a místo jeho nejsilnější frekvence.

## complexity

O(n log s) pro n vzorků v úsecích po s, při pevném překryvu

## exercise.one-side-only

Počítej každou frekvenci jednou, bez zrcadlového obrazu, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Část výkonu se ztratí.

## exercise.check-lies

Tvrď, že žádný výkon není, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.signal-of-a-segment

samples je 2 až 4096 čísel v rozsahu ±1e6, aspoň jeden úsek, a rate je od 0,001 do 1e10.

## precondition.segment-hop-and-window

segment je mocnina dvou od 2 do 256, hop celé číslo od jeho čtvrtiny po celý, window hann nebo rect.

## property.density-of-the-autocorrelation

hustota je kosinový součet autokorelace úseků, dělený vzorkovací frekvencí, energií okna a počtem úseků

## property.power-of-the-segments

každý úsek má výkon svých zvážených vzorků, jeho nejsilnější frekvence z něj drží nejvíc a power je jejich průměr

## formal.scope

Lean dokazuje pro vlastní model nad jakýmkoli tělesem, tedy i pro reálná čísla: že přerovnání vzorků a stupně motýlků, jak je má skript, dají na každé frekvenci prostý součet přes vzorky, a to pro každou délku úseku, která je mocninou dvou; že u reálných vzorků mají frekvence a její zrcadlový obraz stejnou velikost; že první polovina s oběma kraji, v níž se vše kromě krajů počítá dvakrát, proto nese celou energii; a že pro každý posun, každé okno a každý počet úseků je hustota sečtená přes frekvence průměrem energií úseků pod oknem, z nichž každá je vydělená energií okna. Úseky začínají vždy o posun dál a je jich tolik, kolik se vejde. Sinus a kosinus se nepočítají: předpokládá se, že otáčivé činitele mají délku jedna, že druhá mocnina každého je ten předchozí a že první dva jsou 1 a -1. Každý referenční případ, s úseky o dvou nebo čtyřech vzorcích, má uvedenou hustotu. Nic nedokazuje, že sinus a kosinus skriptu jsou až na zaokrouhlení takové činitele, jak moc průměr odhad uklidní, která frekvence se označí za nejsilnější, ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 2 až 4096 hodnot v rozsahu ±1e6, aspoň jeden úsek

## param.rate

počet vzorků za sekundu, 0,001 až 1e10

## param.segment

počet vzorků v úseku, mocnina dvou od 2 do 256

## param.hop

od začátku jednoho úseku k dalšímu, od čtvrtiny úseku po celý

## param.window

hann, které konce ztlumí, nebo rect, které ne

## motivation

Slabá stanice, opotřebené ložisko stroje, pomalé kývání mostu: všechno je to malý kopec ve spektru něčeho
zašuměného. Kopec je vidět, jen když zem kolem něj leží klidně. Průměr ji uklidní.

## steps

1. Rozřež signál na úseky, každý začíná o hop později než předchozí.
2. Každý úsek zvaž oknem a převeď do frekvencí.
3. Zprůměruj čtverce velikostí všech převodů.
4. Vyděl vzorkovací frekvencí a energií okna a započti zrcadlový obraz pod nulou.

```math
P_k = \frac{2}{f_s \sum_n w_n^2} \cdot \frac{1}{K} \sum_{j=1}^{K} \lvert X_k^{(j)} \rvert^2
```

Hustota na frekvenci k je průměr čtverců velikostí přes K úseků, dělený vzorkovací frekvencí a energií
okna w. Dvojka započítává zrcadlový obraz pod nulou, který nulová a poslední frekvence nemají.

## complexity-interpretation

Každý úsek stojí svou délku krát její logaritmus. Poloviční hop znamená dvakrát tolik úseků, a tedy i práce.
Celý signál není třeba držet; stačí jeden úsek po druhém.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/welch-psd) a spusť požadavek níže, tři úseky
po čtyřech vzorcích při 8 vzorcích za sekundu. Hustota je 0,458, 0,806 a 0,181 na 0, 2 a 4 hertzích. Místa jsou
2 hertze od sebe, takže součet krát 2 je výkon, 2,889. Nastav `window` na `rect` a výkon je ten, který mají
úseky samy.

```json input
{"samples":[1,1,3,1,0,-2,1,1],"rate":8,"segment":4,"hop":2,"window":"hann"}
```

## teaching

Ať každý žák hodí desetkrát kostkou a nakreslí, kolikrát která strana padla. Každý obrázek je jiný. Pak
zprůměrujte obrázky celé třídy. Tady by totéž udělalo i delší házení jednoho žáka; zeptejte se, proč u spektra ne.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na úsek s jeho začátkem, výkonem a místem nejsilnější frekvence,
a hustotu jako seznam, takže nic nezávisí na barvě. Posuvník kroků prochází úseky šipkami.

## objective.longer-is-not-calmer

Vysvětlit, proč delší převod spektrum neuklidní.

## objective.length-of-a-segment

Zvážit délku úseků mezi klidnou čarou a ostrými vrcholy.

## objective.what-overlap-wins

Říct, co překryv vrátí z toho, co okno vzalo.

## misconception.one-long-transform

Jeden převod celého signálu není nejlepší spektrum šumu; jeho hodnoty se rozcházejí o tolik, jak jsou vysoké.

## misconception.overlapping-is-independent

Překrývající se úseky nejsou nezávislé; dvojnásobek jich neuklidní dvakrát tolik.

## misconception.density-is-power

Hustota není výkon; výška tónu v ní s délkou úseku roste, výška šumu ne.
