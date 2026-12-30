---
schema: algoglyph.i18n/v1
id: lfsr-keystream
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  property.lfsr-keystream-matches-cells: "sha256:d6f02e8c61e98670"
  property.lfsr-cipher-decrypts: "sha256:08c9f45ab7f7e75b"
  property.lfsr-period-is-first-return: "sha256:b05aec47d1a0527c"
  property.lfsr-period-bound: "sha256:6a5e190201c17479"
  param.message: "sha256:24da32f199ed39a7"
  param.state: "sha256:3a3517f22441e4bf"
  param.taps: "sha256:348fa8aed9636e89"
  title: "sha256:432b87382690e707"
  summary: "sha256:c91798d94ff7cceb"
  explanation: "sha256:8926c4612fc49fde"
  complexity: "sha256:077bddd9c006d1c1"
  exercise.forget-one-fold: "sha256:f65d361b0df94193"
  exercise.check-lies: "sha256:56ea594cf96fb45d"
  precondition.lfsr-register-valid: "sha256:f76646c555a33064"
  precondition.lfsr-message-bytes: "sha256:b00dadf92d2ac731"
  formal.scope: "sha256:2034958729e3842f"
  motivation: "sha256:471434c6c449d43b"
  steps: "sha256:28b51dce2f76251c"
  complexity-interpretation: "sha256:bc602669623a82ff"
  experiment: "sha256:a2a99e423de4a3bc"
  teaching: "sha256:f22e16e22421eeaa"
  accessibility: "sha256:a5235b9be4fb0171"
  objective.shift: "sha256:1f343eaf5507fa15"
  objective.encrypt: "sha256:9be64ca6e7e959cc"
  objective.primitive: "sha256:4b8bd62dd09c4a37"
  misconception.secrecy: "sha256:3ae2543b44f0b099"
  misconception.any-taps: "sha256:a24c8e2274e4cc66"
---

## title

Posuvný registr s lineární zpětnou vazbou

## summary

Registr o w bitech se v každém kroku posune doprava. Bit, který vpravo odejde, je bit proudu klíče, a bit, který vlevo vstoupí, je XOR vybraných buněk, jejichž čísla jsou exponenty polynomu zpětné vazby. XOR proudu klíče se zprávou ji zašifruje a stejný XOR ji zase dešifruje.

## explanation

`keystream` má jeden bit na každý bit zprávy, od nejvýznamnějšího, a `cipher` jsou zašifrované bajty. `period` počítá kroky, než se vrátí počáteční stav: 2^w − 1, je-li polynom primitivní, jinak méně. Dlouhá perioda neznamená utajení: proud klíče je lineární, takže 2w jeho bitů prozradí odbočky.

## complexity

O(1) na bit proudu klíče; perioda 2^w − 1 pro primitivní polynom zpětné vazby

## exercise.forget-one-fold

Vynech jedno ze čtyř složení, takže se některé odbočky do bitu zpětné vazby nedostanou, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

Totéž chybějící složení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## precondition.lfsr-register-valid

width je celé číslo od 3 do 16, odbočky jsou různá celá čísla od 1 do šířky a šířka je mezi nimi, state je celé číslo od 1 do 2^width - 1.

## precondition.lfsr-message-bytes

message je seznam nejvýše 256 bajtů, každý je celé číslo od 0 do 255.

## property.lfsr-keystream-matches-cells

proud klíče je to, co opouští pole buněk posouvaných jedna po druhé

## property.lfsr-cipher-decrypts

XOR šifrového textu s proudem klíče je zpráva

## property.lfsr-period-is-first-return

perioda je první krok, po kterém buňky znovu drží počáteční stav

## property.lfsr-period-bound

perioda je nejvýše 2^w - 1, tedy počet nenulových stavů

## formal.scope

Lean dokazuje, že perioda, kterou kontrola přijme, je nejmenší možná, a to pro libovolnou krokovou funkci, a že dvojí šifrování vrátí zprávu; proud klíče a nejmenší periodu každého referenčního případu vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## motivation

Několik buněk a několik hradel XOR vytvoří posloupnost, která vypadá náhodně a opakuje se až po velmi
dlouhé době. Rádiové systémy takovými registry rozprostírají a skramblují signál a měřicí přístroje je
používají jako zdroj bitů. Registr je i varováním: používal se jako šifra a je to šifra slabá, protože
všechno, co dělá, je lineární.

## steps

1. Naplň registr počátečním stavem, který není nulový.
2. Vezmi bit, který vpravo odchází: je to další bit proudu klíče.
3. Spočítej XOR vybraných buněk, jak vypadaly před posunem.
4. Posuň registr doprava a nech tento XOR vstoupit vlevo.
5. Každý bit proudu klíče spoj operací XOR s bitem zprávy.

Odbočka w je buňka, která odchází, takže každý krok lze vrátit zpět. Stavy proto běží v kruhu a
počáteční stav se vrátit musí.

## complexity-interpretation

Každý bit proudu klíče stojí jeden posun a o jeden XOR méně, než je odboček, ať je stav jakýkoli.
Změřit periodu stojí tolik kroků, kolik perioda má, až 2^w − 1, takže jedna buňka navíc práci zhruba
zdvojnásobí. Kontrola tak daleko nechodí: umocňuje matici jednoho kroku, která na libovolnou
vzdálenost dosáhne asi po w umocněních na druhou.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream), zvol **Step** a spusť
referenční požadavek níže: perioda je 255, tedy všechny nenulové stavy 8 bitů. Pak nastav `width` na 4,
`state` na 1 a `taps` na 4 a 2: stav se vrátí po 6 krocích místo 15, protože tento polynom není
primitivní.

```json input
{"width":8,"taps":[8,6,5,4],"state":103,"message":[107,101,121]}
```

## teaching

Nech žáky projít na papíře registr se 4 buňkami a odbočkami 4 a 3 a zapsat všech 15 stavů, pak
s odbočkami 4 a 2 a najít tři oddělené cykly. Potom se zeptej, jestli je perioda 65 535 zárukou dobré
šifry. Jeden z testů zjistí odbočky z 2w bitů proudu klíče, a tím je odpovězeno. Lean dokazuje, že
perioda přijatá kontrolou je nejmenší; které odbočky dávají nejdelší periodu, to jen počítá pro
referenční případy.

## accessibility

Proud klíče je ve výsledku seznam bitů a perioda číslo, takže nic nezávisí na obrázku. Na obrázku jsou
registr, zpráva, proud klíče i šifrový text řádky číslic a řádek textu pod nimi jmenuje bit, který
odešel. Posuvník Step se ovládá šipkami.

## objective.shift

V každém kroku posuň registr jednou: odcházející bit je proud klíče a vstupující bit XOR odboček.

## objective.encrypt

Zprávu zašifruj operací XOR s proudem klíče a stejně ji i dešifruj.

## objective.primitive

Sleduj, jak primitivní polynom zpětné vazby projde každý nenulový stav právě jednou, s periodou 2^w − 1.

## misconception.secrecy

Dlouhá perioda není utajení; proud klíče je lineární, a proto předvídatelný z 2w svých bitů.

## misconception.any-taps

Plnou periodu dají libovolné odbočky; dá ji jen primitivní polynom zpětné vazby.

## param.taps

exponenty polynomu zpětné vazby: různá čísla od 1 do šířky, šířka je mezi nimi

## param.state

počáteční stav, menší než 2^šířka; nula by se nikdy nezměnila

## param.message

bajty zprávy, každý od 0 do 255
