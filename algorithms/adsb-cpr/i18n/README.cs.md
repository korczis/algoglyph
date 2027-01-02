---
# Derived by `node scripts/i18n.mjs --write` from algorithms/adsb-cpr (i18n/*.md, algorithm.rhai, contract.json), algorithms/adsb-cpr/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: adsb-cpr
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Dekódování polohy ADS-B

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/adsb-cpr?file=algorithms%2Fadsb-cpr%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dvě hlášení polohy, která letadlo vyslalo, jedno sudé a jedno liché, zapsaná šestnáctkově: jejich zabezpečení, výška, zóny, ve kterých leží, a zeměpisná šířka a délka, které dávají dohromady.

## Proč na tom záleží

Každé dopravní letadlo hlásí svou polohu zhruba dvakrát za sekundu na 1090 MHz a poslouchat může kdokoli s levným
přijímačem. Ve zprávě je místo na 17 bitů šířky a 17 bitů délky, a to je málo na to, aby určily místo na Zemi na několik
metrů. Letadlo proto posílá jen to, kde je uvnitř zóny, a Zemi střídavě dělí dvěma trochu odlišnými způsoby. Dvě zprávy
pak dohromady řeknou to, co žádná z nich sama neřekne.

## Jak to funguje

Rámec má 88 bitů a CRC-24 (generátor 0x1FFF409), po jehož dělení nesmí nic zbýt. Hlášení udává své místo uvnitř zóny 17 bity šířky a 17 bity délky, ne to, která zóna to je: pro sudé hlášení je 60 zón šířky a pro liché 59, a zón délky tolik, kolik se jich na dané šířce vejde, pro liché hlášení o jednu méně. Kde obě místa leží blízko sebe, řekne obě zóny floor((n − 1)·a − n·b + ½), kde a a b jsou části zóny. `latitude_zones` a `longitude_zones` jsou zóny sudého a lichého hlášení. Výška je v krocích po 25 stopách, nebo po 100 stopách v Gillhamově kódu. Poloha patří lichému hlášení, když platí `newest_odd`, jinak sudému. Délky jdou od −180 včetně do 180 vyjma.

`steps` drží obě kola tohoto výpočtu, nejdřív šířku, protože ta říká, kolik je zón délky: počet zón sudého hlášení, obě části po 17 bitech, `index` (zaokrouhlený rozdíl), zónu každého hlášení a místo ve stupních, kde potom každé z nich leží.

### Krok za krokem

1. Zkontroluj oba rámce: 28 šestnáctkových číslic, zabezpečení v pořádku, jedna adresa, první hlášení sudé a druhé liché.
2. Vezmi 17 bitů šířky z obou a zaokrouhli rozdíl, 59krát sudá část minus 60krát lichá; tento `index` dá obě zóny šířky.
3. Přečti obě šířky a spočítej, kolik zón délky na nich je. Liší-li se ty počty, poloha není.
4. Udělej totéž s bity délky a s tímto počtem zón.
5. Odpověz místem nejnovějšího hlášení v jeho zóně.

## Předpoklady

- even i odd jsou 28 šestnáctkových číslic hlášení polohy za letu: formát 17, typ 9 až 18, zabezpečení v pořádku. Jeho šířka i délka mohou být libovolná čísla o 17 bitech, 0 až 131071.
- even je sudé hlášení a odd liché, obě od téhož letadla.
- Obě šířky leží mezi póly a mají stejný počet zón délky. Dvojice za pólem nebo na dvou stranách jedné z 58 šířek, kde se ten počet mění, nemá polohu a je odmítnuta.
- newest_odd je true, nebo false.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `even` | text | `"8D40621D58C382D690C8AC2863A7"` |  | hlášení polohy za letu (formát 17, typ 9 až 18) se sudou polohou |
| `newest_odd` | ano, nebo ne | `false` |  | liché hlášení přišlo jako poslední |
| `odd` | text | `"8D40621D58C386435CC412692AD6"` |  | hlášení téhož letadla s lichou polohou, nejvýš o 10 s starší nebo novější |

## Výstup

| Pole | Typ |
|---|---|
| `address` | text |
| `altitude_ft` | celé číslo |
| `latitude` | číslo |
| `latitude_zones` | seznam celých čísel |
| `longitude` | číslo |
| `longitude_zones` | seznam celých čísel |
| `steps` | seznam záznamů (even, even_at, even_zone, index, odd, odd_at, odd_zone, of, zones) |
| `zones_of_longitude` | celé číslo |

## Složitost

**O(1) na rámec: CRC přes 88 bitů a několik dělení**

Práce je pro každou dvojici stejná: dva zbytky po dělení z 88 bitů, dva zaokrouhlené rozdíly a jeden kosinus.
Přijímač, který slyší tisíc rámců za sekundu, tráví čas jejich hledáním v šumu, ne tady.

## Cíle učení

- Najít preambuli korelací a o každém bitu rozhodnout z jeho dvou půlmikrosekundových polovin.
- Zkontrolovat zabezpečení CRC-24 přes prvních 88 bitů a otočit zpátky jediný chybný bit, jehož místo určí syndrom, pokud patřil k těm nejistě přijatým.
- Spojit jedno sudé a jedno liché kompaktní hlášení polohy v zeměpisnou šířku a délku platnou pro celou Zemi.
- Říct, pro které dvojice poloha není, a proč dvojice hlášení, mezi nimiž letadlo uletělo příliš daleko, dá bez varování polohu špatnou.

## Časté omyly

- Jediné hlášení neříká, kde letadlo je; jeho 17 bitů udává místo uvnitř zóny a to má společné asi třicet šířek.
- Poloha není průměr obou hlášení; je to místo toho nejnovějšího a druhé jen řekne, o kterou zónu jde.
- Zabezpečení, které vyjde, nedělá polohu správnou; dvě nepoškozená hlášení příliš vzdálená od sebe se dekódují na místo vedle o stovky kilometrů.

## Cvičení

- **round-down** · Vynech polovinu, která se přičítá před dolní celou částí, takže se rozdíl uřízne místo zaokrouhlení. Spusť zveřejněnou dvojici: ze 7,92 je 7 a letadlo se přesune do jiné zóny. Přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **as-many-zones-for-the-odd** · Dej lichému hlášení tolik zón délky, kolik jich má sudé. Zóny vyjdou pořád správně, ale délka ne; řekni, proč chyba roste se vzdáleností od Greenwiche.
- **check-lies** · Zapomeň na 1000 stop pod zemí, od kterých se výška počítá, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/adsb-cpr) a spusť požadavek níže. Letadlo bylo na
50° severní šířky a 14° východní délky, když vyslalo první hlášení, a o 6,7 km severněji, když vyslalo druhé. To je moc:
index se zaokrouhlí na další celé číslo a odpověď je 44° severní šířky a 12,4° východní délky, asi 680 km odtud. Nic
v obou rámcích tu chybu neprozradí, a proto přijímač spojuje jen hlášení, mezi kterými uplynulo nejvýš 10 sekund.

```json input
{"even":"8DABC12358A1015556F49FE99ECB","odd":"8DABC12358A104D12EE0B61206A0","newest_odd":false}
```

## Co kontroluje nezávislé orákulum

- `address-and-height-of-the-reports`: odpověď obsahuje svých osm polí a žádné jiné, adresu, kterou jmenují obě hlášení, a výšku, kterou říká to nejnovější, nebo žádnou
- `nearest-zones-of-both-reports`: ze všech dvojic zón kladou ty uvedené obě místa nejblíž k sobě, v šířce i v délce, a index je zaokrouhlený rozdíl
- `longitude-zones-of-the-latitude`: zones_of_longitude je počet, který pro danou šířku udává tabulka, a druhý krok ho používá
- `place-of-the-newest-report`: každé hlášení leží ve své části své zóny, délka od −180 včetně do 180 vyjma, a odpovědí je místo toho nejnovějšího

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model v celých číslech, že zaokrouhlený rozdíl najde zóny obou hlášení, kdykoli obě místa leží blíž než polovina z 1/(n(n − 1)) otáčky od sebe, že žádné jiné zóny je tak blízko nepoloží, že dvě hlášení jednoho místa leží takto blízko vždy, pro 2 až 60 zón, a dvě hlášení letadla, které se pohnulo, tehdy, když se pohnulo o méně než uvedenou část otáčky, a že hlášení ve své zóně vrátí vyslané místo s přesností na polovinu kroku svých 17 bitů. Dokazuje, že to, co poškození přidá ke zbytku rámce, závisí jen na poškození, že jeden chybný bit v celém rámci se najde a dva se za jeden nikdy nepovažují a že Gillhamův kód má pro každou ze svých 1280 výšek jediný kód. Pro každý referenční případ dokazuje zabezpečení, adresu, výšku, zóny a místo jako části otáčky počítané od 0; že půl otáčky je −180 stupňů, v něm řečeno není. Kolik zón délky která šířka má, dostává Lean zadáno a nedokazuje to, takže o odmítnutí za pólem a na změně toho počtu není dokázáno nic. Nic nedokazuje, že letadlo mezi dvěma hlášeními uletělo dost málo, nic o stupních ani o zaokrouhlování v plovoucí řádové čárce, ani že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakresli kruh dvakrát, jednou rozdělený na šest dílů a jednou na pět. Jeden žák někam schová značku a řekne jen, jak
hluboko ve svém dílu leží, na obou kruzích. Třída najde oba díly. Pak nech značku mezi oběma nápovědami kousek popojít
a pak ještě o kousek, až třída najde špatný díl a nevšimne si toho.

## Přístupnost

IDE ukazuje průběh jako tabulku s jedním řádkem pro šířku a jedním pro délku: počet zón, obě části, index, obě zóny
a obě místa ve stupních. Obrázek opakuje zóny slovy a nalezenou zónu kromě barvy označuje i čára. Posuvník kroků se
ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"even":"8D40621D58C382D690C8AC2863A7","newest_odd":false,"odd":"8D40621D58C386435CC412692AD6"}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.adsb-cpr) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/adsb-cpr) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/adsb-cpr?file=algorithms%2Fadsb-cpr%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"even":"8D40621D58C382D690C8AC2863A7","newest_odd":false,"odd":"8D40621D58C386435CC412692AD6"}' \| just capabilities invoke algoglyph.adsb-cpr -` |
| HTTP | `POST /capabilities/algoglyph.adsb-cpr/invoke` (`just capabilities http`) |
| MCP | `algoglyph_adsb-cpr` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:34e51a6db1f795bb34b0619bccc001d0aaab7f8a07bcb32abdbcac654fbaa66f` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/adsb-cpr/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3731ef48bfd841ab79d93023371bee6b667d281b17cf907cf7a2aa9b13bae413` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
