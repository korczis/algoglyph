---
schema: algoglyph.i18n/v1
id: dynamic-range-compressor
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:9e2098ff236f7893"
  summary: "sha256:a8cffbaee86570ce"
  explanation: "sha256:b36a7dcf1c37e130"
  complexity: "sha256:1250beeec4776241"
  exercise.paces-swapped: "sha256:3e8c0c9fdd5f0cb7"
  exercise.check-lies: "sha256:62308368e33009b8"
  precondition.samples-of-a-sound: "sha256:df7f30ac7914bacb"
  precondition.curve-and-shares: "sha256:2c966463dd1e7aec"
  property.reduction-from-the-past: "sha256:91a7a9bc1c41a999"
  property.gain-of-the-reduction: "sha256:ab672899c63089bf"
  formal.scope: "sha256:018f3b069fdecd87"
  param.attack: "sha256:2ca7b2c1ef87922e"
  param.ratio: "sha256:5b4a8829de85cde7"
  param.release: "sha256:cd0d0617dd6ae387"
  param.samples: "sha256:70aa234760affeb7"
  param.threshold: "sha256:a945a00ae2fd3251"
  motivation: "sha256:430283e4129b1c59"
  steps: "sha256:d77f55c9b20361ad"
  complexity-interpretation: "sha256:34040a18d8900a59"
  experiment: "sha256:db64e7fd72d1bb31"
  teaching: "sha256:3da4a85c589551a2"
  accessibility: "sha256:e7ad15a1f670ff58"
  objective.read-the-curve: "sha256:10cda3913185cdbb"
  objective.attack-and-release: "sha256:5e4d2a6231410412"
  objective.time-to-share: "sha256:7c403099b8d6bc3c"
  misconception.makes-soft-louder: "sha256:8ae5c0750dccd545"
  misconception.attack-is-a-delay: "sha256:d7cc9dbed618dfc9"
  misconception.ratio-divides-the-level: "sha256:7d1a5619100cb247"
---

## title

Kompresor dynamiky

## summary

Hlasitá místa ztlumená podle pravidla, rychle, když zvuk roste, a pomalu, když slábne.

## explanation

U každého vzorku se přečte úroveň v decibelech. Do prahu `threshold` se neděje nic; nad ním projde z každých `ratio` decibelů jen jeden a zbytek je útlum, o který si úroveň říká. Platný útlum tam neskočí: podíl toho, kde byl, si nechá a zbytek vezme z toho, kde má být. Ten podíl je `attack`, dokud má útlum růst, a `release`, dokud smí klesat, každý od 0 (hned) těsně pod 1 (pomalu); době `t` vzorků odpovídá podíl `exp(-1 / t)`. Vzorek se pak vynásobí ziskem tohoto útlumu. `steps` drží pro každý vzorek jeho úroveň, žádaný útlum, platný útlum a hodnotu, která jde ven.

## complexity

O(n) pro n vzorků, v konstantní paměti

## exercise.paces-swapped

Prohoď attack a release, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Zisk teď rychle pouští a pomalu chytá.

## exercise.check-lies

Zvedni zisk tam, kde má klesnout, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-of-a-sound

samples je 1 až 4096 čísel v rozsahu ±1000.

## precondition.curve-and-shares

threshold je od -80 do 20, ratio od 1 do 100, attack a release od 0 do 0,99999.

## property.reduction-from-the-past

platný útlum je vážený součet všeho, o co se předtím žádalo

## property.gain-of-the-reduction

každá hodnota je její vzorek ztlumený platným útlumem

## formal.scope

Lean dokazuje pro vlastní model nad zlomky s úrovněmi v decibelech: o křivce, že úroveň do prahu se netlumí, že nad ním je o jeden poměr víc na vstupu o decibel víc a že hlasitější úroveň nedostane při poměru aspoň jedna tišší výsledek; o smyčce přes vzorky, že se platný útlum pohybuje ke svému cíli a nikdy za něj, není nikdy záporný ani větší než největší požadovaný, že při úrovni, která se nemění, se jeho vzdálenost od cíle s každým vzorkem zmenší na podíl zvolený u prvního vzorku, ten pro růst, nebo ten pro pokles, takže se s podíly pod jednou přiblíží ke křivce, jak blízko si kdo přeje, a že ze dvou signálů nemá ten s vyššími úrovněmi nikdy menší útlum. Pokud zesílení daného útlumu leží od 0 do 1, žádný vzorek nevyjde větší, než přišel, ani s opačným znaménkem. Každý referenční případ má uvedené útlumy. Tichý vzorek po hlasitém je ještě tlumený; co je dokázáno o tichých úrovních, platí pro křivku. Nic nedokazuje logaritmus a mocninu skriptu, vztah dob a podílů ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 4096 hodnot v rozsahu ±1000, kde 1 je 0 dB

## param.threshold

úroveň, nad kterou se zvuk tlumí, -80 až 20 dB

## param.ratio

kolik decibelů na vstupu dá nad prahem jeden na výstupu, 1 až 100

## param.attack

podíl útlumu ponechaný od vzorku ke vzorku, když roste, 0 až 0,99999

## param.release

podíl ponechaný, když klesá, 0 až 0,99999

## motivation

Šepot a výkřik se mohou lišit tisíckrát. Rádio v jedoucím autě má mezi hlukem silnice a mezí svého
reproduktoru místo snad na třicetinásobek. Něco musí oba konce přiblížit, a to tak, aby to nebylo slyšet.

## steps

1. Přečti úroveň vzorku v decibelech.
2. Vezmi její část nad prahem a zjisti, kolik z ní poměr nepropustí.
3. Posuň k tomu platný útlum, o podíl náběhu, má-li růst, jinak o podíl doběhu.
4. Vynásob vzorek ziskem platného útlumu.

```math
r = (L - T) \left( 1 - \frac{1}{R} \right), \qquad h_n = k\,h_{n-1} + (1 - k)\,r_n
```

Nad prahem T si úroveň L žádá útlum r, tedy část nad T bez toho, co poměr R propustí; pod T žádný.
Platný útlum h si nechá podíl k ze sebe, a to podíl náběhu, nebo doběhu, a zbytek vezme z r.

## complexity-interpretation

Jeden logaritmus, jedna mocnina a pár součinů na vzorek a jedno zapamatované číslo. Logaritmus a mocnina
jsou ta drahá část, a tak je skutečná zařízení čtou z tabulek.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/dynamic-range-compressor) a spusť
požadavek níže: dva tiché vzorky, čtyři hlasité o 20 dB výš a tři tiché. `asked` skočí na 15 dB a zpátky;
`held` jde 7,5, 11,25, 13,125, 14,0625 a pak s každým vzorkem o čtvrtinu klesne. Nastav oba podíly na 0 a
oba sloupce jsou stejné.

```json input
{"samples":[0.1,0.1,1,-1,1,-1,0.1,-0.1,0.1],"threshold":-20,"ratio":4,"attack":0.5,"release":0.75}
```

## teaching

Nejdřív nakreslete křivku, čáru zlomenou na prahu, a nechte třídu odečíst výstup pro deset úrovní. Teprve
pak přidejte čas. Zeptejte se, co je slyšet, když je náběh dlouhý, a co, když je doběh krátký.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s úrovní, žádaným a platným útlumem a hodnotou,
takže nic nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## objective.read-the-curve

Přečíst z prahu a poměru, co vyjde pro libovolnou úroveň.

## objective.attack-and-release

Říct, co náběh a doběh udělají se začátkem a koncem hlasitého místa.

## objective.time-to-share

Převést dobu v milisekundách na podíl ponechaný od vzorku ke vzorku.

## misconception.makes-soft-louder

Kompresor nezesiluje tiché zvuky; tlumí hlasité a pevný zisk za ním pak zvedne všechno.

## misconception.attack-is-a-delay

Doba náběhu není zpoždění, než začne působit; působí hned a do té doby urazí 63 % cesty.

## misconception.ratio-divides-the-level

Poměr čtyři nedělí čtyřmi úroveň, jen její část nad prahem, v decibelech.
