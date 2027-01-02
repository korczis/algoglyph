---
schema: algoglyph.i18n/v1
id: civil-days
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: "sha256:e505265209f41d34"
  summary: "sha256:8d34c0e2de2a5a0b"
  explanation: "sha256:fe77883171a0d939"
  complexity: "sha256:e41b4befc23ad3b6"
  exercise.day-of-year-off-by-one: "sha256:9b538ed075231ef9"
  exercise.truncated-era: "sha256:20b064147aa5029e"
  exercise.check-lies: "sha256:b28348653ed214d8"
  precondition.civil-date-in-range: "sha256:cc0430b9ad169537"
  precondition.civil-date-exists: "sha256:a402f920a8afd7dc"
  property.days-by-year-counting: "sha256:7e1ec60b88ca0406"
  property.date-back-by-search: "sha256:f85c67040897b5ce"
  property.weekday-by-zeller: "sha256:b78bcf6040479f28"
  property.calendar-facts: "sha256:6fa57d65fe5ef1eb"
  property.steps-replay: "sha256:abcff5609cfa1341"
  formal.scope: "sha256:f08a31f2621aed4a"
  param.day: "sha256:d9cd076939e5c7ac"
  param.year: "sha256:6a7b5910544c44ed"
  motivation: "sha256:5f6a4a3ae8237eea"
  steps: "sha256:44e6e752c8149dd2"
  complexity-interpretation: "sha256:54dee6d54e56e454"
  experiment: "sha256:0b8bf29eecb9f3a3"
  teaching: "sha256:74eb7ec259d31d45"
  accessibility: "sha256:709604eb8220525b"
  objective.march-year: "sha256:d446a0c59d98d575"
  objective.eras: "sha256:9f509f2638a54628"
  objective.inverse: "sha256:7ef3bd901a807877"
  misconception.every-fourth-year: "sha256:3ff036177a1b4dae"
  misconception.truncation: "sha256:20b23d21a16ba841"
  misconception.year-zero: "sha256:e85cac72a82a84fa"
---

## title

Dny z kalendářního data a zpět

## summary

Počet dní mezi 1970-01-01 a datem proleptického gregoriánského kalendáře, jen celočíselnou aritmetikou, a datum zpět z tohoto čísla dne (Hinnant, days_from_civil a civil_from_days). Rok se posune tak, aby začínal 1. března, takže přestupný den je posledním dnem svého roku; čas se dělí na éry po 400 letech, každá má přesně 146 097 dní. Každý krok zůstává uvnitř jedné éry: rok éry, den toho roku počítaný od března, den éry.

## explanation

Dva řádky `steps` jsou dva směry: `to-days` rozloží datum, `to-date` převede číslo dne zpět na datum, které je opět vstupem.

## complexity

O(1); pevný počet celočíselných sčítání, násobení a dělení v každém směru

## exercise.day-of-year-off-by-one

Počítej den březnového roku od 1 místo od 0, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Každé datum se posune o den později.

## exercise.truncated-era

Děl 400 vlastním useknutým dělením Rhai, bez opravy pro záporný rok, a převeď datum před rokem 0. Která vlastnost to odmítne?

## exercise.check-lies

Den roku je opět o jeden posunutý a check() je přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.civil-date-in-range

year, month a day jsou celá čísla: rok v mezích ±10^6, měsíc od 1 do 12, den od 1 do 31.

## precondition.civil-date-exists

Den ve svém měsíci existuje: 30 dní v dubnu, červnu, září a listopadu, 29 v únoru přestupného roku, jinak 28 v únoru.

## property.days-by-year-counting

číslo dne je součet celých let od roku 0 a celých měsíců, bez 719528 dní před rokem 1970

## property.date-back-by-search

datum, na které stopa převede číslo dne zpět, je vstup, a hledání podle počtu let najde totéž datum

## property.weekday-by-zeller

den v týdnu podle ISO (pondělí 1) je Zellerova kongruence pro dané datum

## property.calendar-facts

leap se řídí gregoriánským pravidlem a day_of_year jsou měsíce před datem plus den

## property.steps-replay

řádky to-days a to-date se dají přehrát dělením se zaokrouhlením dolů, každá hodnota z té předchozí

## formal.scope

Lean pro svůj model nad celými čísly s dělením zaokrouhleným dolů dokazuje, že civilFromDays obrací daysFromCivil pro každé platné datum každého roku a že daysFromCivil obrací civilFromDays pro každý celočíselný den, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai, který dělí s useknutím a éru opravuje, počítá tento model.

## param.year

proleptický gregoriánský rok; rok 0 je 1 př. n. l.

## param.day

den v měsíci; v tom měsíci musí existovat

## motivation

Termín zapsaný jako datum se musí stát číslem, než ho lze porovnat, přičíst k němu nebo podepsat,
a podepsané rozhodnutí přehrané na jiném stroji musí najít tentýž den. Počítat dny od 1970-01-01
rok po roku je pro vzdálené datum pomalé a na přelomu století snadno chybné; kalendář se přesně
opakuje každých 400 let, takže několik celočíselných dělení najde libovolný den bez cyklu a bez
tabulky let. Na tomto převodu běží přísné okamžiky UTC projektu Grand Finale.

## steps

1. Posuň rok tak, aby začínal 1. března: leden a únor patří k roku předchozímu, takže přestupný den je posledním dnem svého roku.
2. Najdi éru, posunutý rok dělený 400 a zaokrouhlený dolů, a rok éry, 0 až 399.
3. Najdi den březnového roku z pevného posunu měsíce plus den, minus jedna.
4. Najdi den éry: 365 dní za rok, přestupný den každé 4 roky, žádný každých 100.
5. Číslo dne jsou dny všech předchozích ér plus den éry; odečtou se dny od 0000-03-01 do 1970-01-01.
6. Zpět: rozděl číslo dne na éry, ze dne éry odeber přestupné dny éry a vyděl 365, tím dostaneš rok; měsíc pak přečti ze dne roku inverzní přímkou.

```math
t = \left\lfloor \frac{153m + 2}{5} \right\rfloor + d - 1, \qquad u = 365y + \left\lfloor \frac{y}{4} \right\rfloor - \left\lfloor \frac{y}{100} \right\rfloor + t, \qquad N = 146097g + u - 719468
```

S měsícem m počítaným od března jako 0 a dnem d je t den březnového roku. S rokem éry y je u den éry a s
érou g je N číslo dne.

```math
m = \left\lfloor \frac{5t + 2}{153} \right\rfloor
```

Na cestě zpět dá táž přímka, obrácená, měsíc ze dne březnového roku.

## complexity-interpretation

Oba směry stojí pevnou hrstku sčítání, násobení a dělení, ať je rok jakýkoli: žádný cyklus neběží
přes roky ani měsíce. Cena, kterou čtenář vidí, je počet kroků ve stopě, dva, jeden na každý směr.
Mez roku, milion oběma směry, jen drží každý mezivýsledek hluboko uvnitř 64 bitů.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/civil-days), zvol **Krok** a spusť
referenční požadavek níže, 29. února 2000: den 11016, úterý, a cesta zpět dá totéž datum. Pak zkus
1. března 1900, den po 28. únoru ve stoletém roce, a 24. listopadu roku -4713, den 0 juliánského
data, před rokem 0.

```json input
{"year":2000,"month":2,"day":29}
```

## teaching

Zeptej se žáků, proč má rok začínat v březnu ještě před jakýmkoli počítáním: nepravidelný měsíc
pak přijde poslední a každý jiný měsíc začíná na pevném posunu. První pokažené cvičení počítá den
březnového roku od 1: každé datum padne o den později a nezávislý součet podle let a měsíců to
jmenuje. Druhé dělí 400 s useknutím a rozbije jen data před rokem 0, proto stojí za to zkoušet
záporný rok. Lean dokazuje obě cesty tam a zpět pro model nad celými čísly; skript kontrolují testy
proti Date z JavaScriptu a orákulum.

## accessibility

Stopa jsou dva řádky čísel, jeden na každý směr, a každý jmenuje své části: éru, rok éry, den
březnového roku a den éry. Nic není řečeno jen barvou. Plocha ukazuje éru jako 400 sloupců,
přestupný rok vyšší než ostatní, a březnový rok jako dvanáct sloupců, s vyznačeným rokem a dnem
data; každý krok navíc píše tutéž část jako řádek textu pod obrázkem. Posuvník Krok se ovládá
šipkami.

## objective.march-year

Posuň rok tak, aby začínal 1. března, takže přestupný den je posledním dnem svého roku a každý měsíc před ním má pevný posun.

## objective.eras

Rozděl čas na éry po 400 letech, každá má přesně 146097 dní, a pracuj jen s rokem a dnem uvnitř jedné éry.

## objective.inverse

Převeď číslo dne zpět na datum týmiž částmi v opačném pořadí a uvidíš, že oba směry jsou na každém platném datu navzájem inverzní.

## misconception.every-fourth-year

Rok dělitelný 4 je přestupný; 1900 a 2100 nejsou, ze století jen ta dělitelná 400.

## misconception.truncation

Celočíselné dělení zaokrouhluje dolů; Rhai a C usekávají k nule, takže záporný rok potřebuje před dělením opravit éru.

## misconception.year-zero

Rok 0 neexistuje; v proleptickém gregoriánském kalendáři je to 1 př. n. l., a to přestupný rok.
