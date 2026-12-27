---
# Derived by `node scripts/i18n.mjs --write` from algorithms/lfsr-keystream (i18n/*.md, algorithm.rhai, contract.json), algorithms/lfsr-keystream/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: lfsr-keystream
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Posuvný registr s lineární zpětnou vazbou

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream?file=algorithms%2Flfsr-keystream%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Registr o w bitech se v každém kroku posune doprava. Bit, který vpravo odejde, je bit proudu klíče, a bit, který vlevo vstoupí, je XOR vybraných buněk, jejichž čísla jsou exponenty polynomu zpětné vazby. XOR proudu klíče se zprávou ji zašifruje a stejný XOR ji zase dešifruje.

## Proč na tom záleží

Několik buněk a několik hradel XOR vytvoří posloupnost, která vypadá náhodně a opakuje se až po velmi
dlouhé době. Rádiové systémy takovými registry rozprostírají a skramblují signál a měřicí přístroje je
používají jako zdroj bitů. Registr je i varováním: používal se jako šifra a je to šifra slabá, protože
všechno, co dělá, je lineární.

## Jak to funguje

`keystream` má jeden bit na každý bit zprávy, od nejvýznamnějšího, a `cipher` jsou zašifrované bajty. `period` počítá kroky, než se vrátí počáteční stav: 2^w − 1, je-li polynom primitivní, jinak méně. Dlouhá perioda neznamená utajení: proud klíče je lineární, takže 2w jeho bitů prozradí odbočky.

### Krok za krokem

1. Naplň registr počátečním stavem, který není nulový.
2. Vezmi bit, který vpravo odchází: je to další bit proudu klíče.
3. Spočítej XOR vybraných buněk, jak vypadaly před posunem.
4. Posuň registr doprava a nech tento XOR vstoupit vlevo.
5. Každý bit proudu klíče spoj operací XOR s bitem zprávy.

Odbočka w je buňka, která odchází, takže každý krok lze vrátit zpět. Stavy proto běží v kruhu a
počáteční stav se vrátit musí.

## Předpoklady

- width je celé číslo od 3 do 16, odbočky jsou různá celá čísla od 1 do šířky a šířka je mezi nimi, state je celé číslo od 1 do 2^width - 1.
- message je seznam nejvýše 256 bajtů, každý je celé číslo od 0 do 255.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `message` | seznam celých čísel | `[107, 101, 121]` | nejvýše 256 položek | bajty zprávy, každý od 0 do 255 |
| `state` | celé číslo | `103` | od 1, do 65535 | počáteční stav, menší než 2^šířka; nula by se nikdy nezměnila |
| `taps` | seznam celých čísel | `[8, 6, 5, 4]` | nejvýše 16 položek | exponenty polynomu zpětné vazby: různá čísla od 1 do šířky, šířka je mezi nimi |
| `width` | celé číslo | `8` | od 3, do 16 |  |

## Výstup

| Pole | Typ |
|---|---|
| `cipher` | seznam celých čísel |
| `keystream` | seznam celých čísel |
| `period` | celé číslo |

## Složitost

**O(1) na bit proudu klíče; perioda 2^w − 1 pro primitivní polynom zpětné vazby**

Každý bit proudu klíče stojí jeden posun a o jeden XOR méně, než je odboček, ať je stav jakýkoli.
Změřit periodu stojí tolik kroků, kolik perioda má, až 2^w − 1, takže jedna buňka navíc práci zhruba
zdvojnásobí. Kontrola tak daleko nechodí: umocňuje matici jednoho kroku, která na libovolnou
vzdálenost dosáhne asi po w umocněních na druhou.

## Cíle učení

- V každém kroku posuň registr jednou: odcházející bit je proud klíče a vstupující bit XOR odboček.
- Zprávu zašifruj operací XOR s proudem klíče a stejně ji i dešifruj.
- Sleduj, jak primitivní polynom zpětné vazby projde každý nenulový stav právě jednou, s periodou 2^w − 1.

## Časté omyly

- Dlouhá perioda není utajení; proud klíče je lineární, a proto předvídatelný z 2w svých bitů.
- Plnou periodu dají libovolné odbočky; dá ji jen primitivní polynom zpětné vazby.

## Cvičení

- **forget-one-fold** · Vynech jedno ze čtyř složení, takže se některé odbočky do bitu zpětné vazby nedostanou, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · Totéž chybějící složení, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream), zvol **Step** a spusť
referenční požadavek níže: perioda je 255, tedy všechny nenulové stavy 8 bitů. Pak nastav `width` na 4,
`state` na 1 a `taps` na 4 a 2: stav se vrátí po 6 krocích místo 15, protože tento polynom není
primitivní.

```json input
{"width":8,"taps":[8,6,5,4],"state":103,"message":[107,101,121]}
```

## Co kontroluje nezávislé orákulum

- `lfsr-keystream-matches-cells`: proud klíče je to, co opouští pole buněk posouvaných jedna po druhé
- `lfsr-cipher-decrypts`: XOR šifrového textu s proudem klíče je zpráva
- `lfsr-period-is-first-return`: perioda je první krok, po kterém buňky znovu drží počáteční stav
- `lfsr-period-bound`: perioda je nejvýše 2^w - 1, tedy počet nenulových stavů

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že perioda, kterou kontrola přijme, je nejmenší možná, a to pro libovolnou krokovou funkci, a že dvojí šifrování vrátí zprávu; proud klíče a nejmenší periodu každého referenčního případu vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## Poznámky pro výuku

Nech žáky projít na papíře registr se 4 buňkami a odbočkami 4 a 3 a zapsat všech 15 stavů, pak
s odbočkami 4 a 2 a najít tři oddělené cykly. Potom se zeptej, jestli je perioda 65 535 zárukou dobré
šifry. Jeden z testů zjistí odbočky z 2w bitů proudu klíče, a tím je odpovězeno. Lean dokazuje, že
perioda přijatá kontrolou je nejmenší; které odbočky dávají nejdelší periodu, to jen počítá pro
referenční případy.

## Přístupnost

Proud klíče je ve výsledku seznam bitů a perioda číslo, takže nic nezávisí na obrázku. Na obrázku jsou
registr, zpráva, proud klíče i šifrový text řádky číslic a řádek textu pod nimi jmenuje bit, který
odešel. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"message":[107,101,121],"state":103,"taps":[8,6,5,4],"width":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.lfsr-keystream) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/lfsr-keystream) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/lfsr-keystream?file=algorithms%2Flfsr-keystream%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"message":[107,101,121],"state":103,"taps":[8,6,5,4],"width":8}' \| just capabilities invoke algoglyph.lfsr-keystream -` |
| HTTP | `POST /capabilities/algoglyph.lfsr-keystream/invoke` (`just capabilities http`) |
| MCP | `algoglyph_lfsr-keystream` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:6acecbee8dcedeb77e9ef7e08ad1bcb64f11c93e5c580bdca4209af45664a564` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/lfsr-keystream/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:60df9e70aeaf31a8dc734edc0cd89235d50faaa8a4686c8754e999a3699d09df` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
