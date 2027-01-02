---
schema: algoglyph.i18n/v1
id: am-envelope-detector
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:52f28c19f3cf0437"
  summary: "sha256:90c1d4de919c51ac"
  explanation: "sha256:94cda6db07cee767"
  complexity: "sha256:b539c4fb01ee66af"
  exercise.in-phase-only: "sha256:8b0544e228b45a30"
  exercise.check-lies: "sha256:181a5b6917cbc683"
  precondition.iq-in-pairs: "sha256:e6d0c438c16cc041"
  precondition.average-in-samples: "sha256:4fc6b72e9d83739a"
  formal.scope: "sha256:d091dddc61b80688"
  motivation: "sha256:10b10bb5d4e436ab"
  steps: "sha256:a535cb2b95b25827"
  complexity-interpretation: "sha256:12345a2dec0b4dfc"
  experiment: "sha256:5064485d4e8d69df"
  teaching: "sha256:db970d5d8125ca6c"
  accessibility: "sha256:50242c3546ba9757"
  objective.length-is-the-message: "sha256:cad09504ab338b77"
  objective.carrier-is-the-volume: "sha256:8d95a1e4c954c107"
  objective.when-it-fails: "sha256:1db61b5f86e273d2"
  misconception.exact-tuning: "sha256:d7d54fccb7b13502"
  misconception.one-wire: "sha256:e6905344d01c1ba2"
  misconception.just-loud: "sha256:288fd5474998d2fe"
  property.envelopes-are-lengths: "sha256:4d697a40e904cc90"
  property.carriers-are-the-running-average: "sha256:e97f126400959c32"
  property.audio-is-in-carriers: "sha256:422975fca605d41e"
  property.depth-from-peak-and-valley: "sha256:fbebeb15f8d7f9e6"
  param.average: "sha256:764c8a19b0a35702"
  param.i: "sha256:2159ef2553891bed"
  param.q: "sha256:a972f5f7f45d8522"
---

## title

Obálková detekce AM

## summary

Zvuk amplitudově modulované stanice z jejích vzorků IQ: délka každého vzorku je obálka, její klouzavý průměr je nosná a to, co zbude, vydělené nosnou, je zpráva.

## explanation

Obálka je √(i² + q²). Otočením vzorku se nezmění, takže přijímač smí být naladěný kousek vedle nosné a nemusí znát její fázi. Nosná jde za obálkou při každém vzorku o 1/`average` rozdílu a začíná na první obálce větší než nula. `audio` je (obálka − nosná)/nosná: dvakrát silnější stanice zní stejně, protože nosná je sama sobě regulátorem hlasitosti. `depth` = (`peak` − `valley`)/(`peak` + `valley`) čte, jak hluboko je stanice modulovaná, pokud není přemodulovaná: za hloubkou 1 se obálka v nule překlopí zpět a zpráva je ztracená, ne jen zkreslená. `steps` drží obálku, nosnou a zvuk každého vzorku.

## complexity

O(1) na vzorek, čtyři násobení, jedna odmocnina a nejvýš jedno dělení, a jedno číslo uchované mezi vzorky

## exercise.in-phase-only

Vezmi za obálku velikost soufázové složky, jako by stačil usměrňovač na jednom vodiči, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Správně by to bylo jen u vzorku bez kvadraturní složky.

## exercise.check-lies

Stejný detektor na jednom vodiči a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.iq-in-pairs

i a q jsou stejně dlouhé a drží 1 až 512 čísel v mezích ±1e6.

## precondition.average-in-samples

average je celé číslo od 1 do 4096.

## property.envelopes-are-lengths

na každý vzorek připadá jeden krok, v pořadí, a jeho obálka je délka vzorku

## property.carriers-are-the-running-average

každá nosná je průměr dosavadních obálek, v němž pozdější váží víc, až na nepatrnou část sebe sama, a poslední z nich je nosná v odpovědi

## property.audio-is-in-carriers

zvuk je to, co má obálka nad nosnou, dělené nosnou, a nic tam, kde nosná není

## property.depth-from-peak-and-valley

peak a valley jsou největší a nejmenší obálka a hloubka je jejich rozdíl dělený jejich součtem

## formal.scope

Lean dokazuje pro vlastní model smyčky nad obálkami v přesných zlomcích, v němž se nulová nosná nejdřív nastaví na obálku jako ve skriptu: že obálky bez svých nosných dají v součtu průměr bez jedné krát cestu, kterou nosná urazila od první nenulové obálky; že nosná nikdy neopustí rozmezí obálek; že zvuk leží mezi minus jednou a průměrem bez jedné; že každá nosná smyčky je jeden vážený součet dosavadních obálek a každý zvuk to, co má jeho obálka nad touto nosnou, měřeno v nosných, nebo nic, když nosná není; že silnější stanice má o totéž silnější nosné a v každém vzorku stejný zvuk, i když je ticho; a že se dvě nosné větší než nula pod stejnými obálkami s každým vzorkem sblíží o pevný činitel. Dokazuje, že otočení vzorku nechá druhou mocninu jeho obálky, jak byla, že obálka modulované nosné je zpráva na své nosné, dokud ta není záporná, a její zrcadlový obraz, když záporná je, že se skutečnou nosnou je pak zvuk zprávou a s jinou se od ní liší o uvedenou hodnotu a že zpráva, která dosáhne obou svých krajů, má hloubku, s jakou byla odeslána, pokud ta nepřesáhne jedničku. Celočíselné vzorky mají nejvýše jeden seznam celočíselných obálek a každý referenční případ má uvedené obálky a přesnou poslední nosnou. Odmocnina se nepočítá: obálkou je každé nezáporné číslo se správnou druhou mocninou. Nic nedokazuje cokoli o zaokrouhlování, jak daleko se nosná se zprávou rozkývá, ani že skript v Rhai počítá tento model.

## param.i

soufázová složka každého vzorku, 1 až 512 hodnot v mezích ±1e6

## param.q

kvadraturní složka, jedna hodnota ke každé soufázové

## param.average

přes kolik vzorků se nosná průměruje; 1 jde za každým vzorkem a nenechá žádný zvuk

## motivation

Letadla dodnes mluví s věží v AM a jeden z důvodů je, jak snadno se přijímá: zpráva je síla nosné a nic
jiného. Přijímač nemusí znát fázi nosné a smí být naladěný vedle ní o víc, než kolik dělá Dopplerův
posun letadla. Vezme délku každého vzorku a hlas je tam.

## steps

1. Vezmi délku vzorku, obálku (`envelope`).
2. Pokud ještě žádná nosná není, začni ji na této obálce.
3. Posuň nosnou k obálce o `1/average` rozdílu.
4. Zvuk (`audio`) je zbylý rozdíl jako podíl nosné, nebo nic tam, kde nosná není.
5. Na konci přečti `depth` z největší a nejmenší obálky.

```math
e_n = \sqrt{i_n^2 + q_n^2}, \qquad c_n = c_{n-1} + \frac{e_n - c_{n-1}}{N}, \qquad a_n = \frac{e_n - c_n}{c_n}
```

Obálka e je délka vzorku. Nosná c se k ní posune o N-tinu rozdílu, kde N je `average`. Zvuk a říká, o
kolik je obálka nad nosnou, jako podíl nosné.

## complexity-interpretation

Čtyři násobení, odmocnina a jedno dělení na vzorek nestojí nic vedle filtru, který kanál z pásma vyřízl.
Od vzorku ke vzorku se drží jediné číslo, nosná, takže přijímač může sledovat mnoho kanálů najednou.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector) a spusť
požadavek níže. Čti `envelope` a `carrier` vedle sebe: obálka se kývá od 17 dolů k 1 a nosná jde pomalu
za ní. Pak vynásob každou hodnotu `i` a `q` deseti: obálky i nosné vzrostou desetkrát a `audio` zůstane,
jaké bylo.

```json input
{"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3],"average":4}
```

## teaching

Nech studenty hádat, co se zvukem udělá chyba ladění, než s ní na stránce pohnou; většina čeká pískání,
a nezmění se nic. Rozbité cvičení ukazuje, odkud by se pískání vzalo: detektor na samotném soufázovém
vodiči vidí i úhel. Pak zvyš hloubku nad 100 % a zeptej se, jestli by přijímač mohl škodu napravit.
Řekni nahlas, že soubor v Leanu dokazuje přesnou aritmetiku, ne tu zaokrouhlenou.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s obálkou, nosnou a zvukem, takže kývání se čte
jako čísla. `carrier`, `peak`, `valley` a `depth` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází vzorky šipkami.

## objective.length-is-the-message

Přečíst zprávu z délky vzorku IQ, ať má jakýkoli úhel.

## objective.carrier-is-the-volume

Vysvětlit, proč dělení nosnou udělá slabou a silnou stanici stejně hlasitou.

## objective.when-it-fails

Z hloubky modulace předpovědět, kdy obálka přestane být zprávou.

## misconception.exact-tuning

Přijímač nemusí být naladěný přesně; chyba ladění vzorky otáčí a jejich délky nechává, jak jsou.

## misconception.one-wire

Samotná soufázová složka není obálka; její velikost se mění i s úhlem, takže z chyby ladění se stane pískání.

## misconception.just-loud

Přemodulování není hlasitost, kterou by šlo později ztlumit; obálka se v nule překlopila a zprávu z ní už přečíst nejde.
