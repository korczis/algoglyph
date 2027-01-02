---
schema: algoglyph.i18n/v1
id: adsb-cpr
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:82f6fe9a279633ad"
  summary: "sha256:d5ca0ba4796cee50"
  explanation: "sha256:14f8f713a5794906"
  complexity: "sha256:f73f70fcbe67be9f"
  exercise.round-down: "sha256:f90ed0e12b3575d8"
  exercise.as-many-zones-for-the-odd: "sha256:c732b44f5e433ba0"
  exercise.check-lies: "sha256:f1dfc5ecce741b4c"
  precondition.two-whole-position-reports: "sha256:59de744b35938a28"
  precondition.one-aircraft-even-then-odd: "sha256:52bc857052c3c51f"
  precondition.one-count-of-longitude-zones: "sha256:95d0d438af0f34ca"
  precondition.newest-odd-yes-or-no: "sha256:bf5766dd89020642"
  property.address-and-height-of-the-reports: "sha256:dbc064a5f1ebb473"
  property.nearest-zones-of-both-reports: "sha256:1a71723435aa69a0"
  property.longitude-zones-of-the-latitude: "sha256:b582400b6a8edef5"
  property.place-of-the-newest-report: "sha256:82887c62a71aa71e"
  formal.scope: "sha256:c3b78228f167d3ba"
  param.even: "sha256:60d2e48fd13e53cb"
  param.odd: "sha256:143cfb38f209c2a7"
  param.newest_odd: "sha256:83388c69effe2ec6"
  motivation: "sha256:3ea2eb25fea60610"
  steps: "sha256:4e37af2c9e38eab8"
  complexity-interpretation: "sha256:a203c9570ee5f0f6"
  experiment: "sha256:0ed7bf23d73b01e1"
  teaching: "sha256:bd02c63da8954e50"
  accessibility: "sha256:a89330d905201d74"
  objective.find-the-preamble: "sha256:4ca56ea01fcb4eb1"
  objective.check-the-parity: "sha256:bd0720fe987f6027"
  objective.combine-two-reports: "sha256:e3c959e40214fa37"
  objective.when-there-is-no-position: "sha256:43575f22583c5f16"
  misconception.one-report-is-enough: "sha256:454c60b26fe5b577"
  misconception.average-of-two: "sha256:4888c0a97939d953"
  misconception.parity-makes-it-right: "sha256:ac0dd96ec5221879"
---

## title

Dekódování polohy ADS-B

## summary

Dvě hlášení polohy, která letadlo vyslalo, jedno sudé a jedno liché, zapsaná šestnáctkově: jejich zabezpečení, výška, zóny, ve kterých leží, a zeměpisná šířka a délka, které dávají dohromady.

## explanation

Rámec má 88 bitů a CRC-24 (generátor 0x1FFF409), po jehož dělení nesmí nic zbýt. Hlášení udává své místo uvnitř zóny 17 bity šířky a 17 bity délky, ne to, která zóna to je: pro sudé hlášení je 60 zón šířky a pro liché 59, a zón délky tolik, kolik se jich na dané šířce vejde, pro liché hlášení o jednu méně. Kde obě místa leží blízko sebe, řekne obě zóny floor((n − 1)·a − n·b + ½), kde a a b jsou části zóny. `latitude_zones` a `longitude_zones` jsou zóny sudého a lichého hlášení. Výška je v krocích po 25 stopách, nebo po 100 stopách v Gillhamově kódu. Poloha patří lichému hlášení, když platí `newest_odd`, jinak sudému. Délky jdou od −180 včetně do 180 vyjma.

`steps` drží obě kola tohoto výpočtu, nejdřív šířku, protože ta říká, kolik je zón délky: počet zón sudého hlášení, obě části po 17 bitech, `index` (zaokrouhlený rozdíl), zónu každého hlášení a místo ve stupních, kde potom každé z nich leží.

## complexity

O(1) na rámec: CRC přes 88 bitů a několik dělení

## exercise.round-down

Vynech polovinu, která se přičítá před dolní celou částí, takže se rozdíl uřízne místo zaokrouhlení. Spusť zveřejněnou dvojici: ze 7,92 je 7 a letadlo se přesune do jiné zóny. Přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.as-many-zones-for-the-odd

Dej lichému hlášení tolik zón délky, kolik jich má sudé. Zóny vyjdou pořád správně, ale délka ne; řekni, proč chyba roste se vzdáleností od Greenwiche.

## exercise.check-lies

Zapomeň na 1000 stop pod zemí, od kterých se výška počítá, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.two-whole-position-reports

even i odd jsou 28 šestnáctkových číslic hlášení polohy za letu: formát 17, typ 9 až 18, zabezpečení v pořádku. Jeho šířka i délka mohou být libovolná čísla o 17 bitech, 0 až 131071.

## precondition.one-aircraft-even-then-odd

even je sudé hlášení a odd liché, obě od téhož letadla.

## precondition.one-count-of-longitude-zones

Obě šířky leží mezi póly a mají stejný počet zón délky. Dvojice za pólem nebo na dvou stranách jedné z 58 šířek, kde se ten počet mění, nemá polohu a je odmítnuta.

## precondition.newest-odd-yes-or-no

newest_odd je true, nebo false.

## property.address-and-height-of-the-reports

odpověď obsahuje svých osm polí a žádné jiné, adresu, kterou jmenují obě hlášení, a výšku, kterou říká to nejnovější, nebo žádnou

## property.nearest-zones-of-both-reports

ze všech dvojic zón kladou ty uvedené obě místa nejblíž k sobě, v šířce i v délce, a index je zaokrouhlený rozdíl

## property.longitude-zones-of-the-latitude

zones_of_longitude je počet, který pro danou šířku udává tabulka, a druhý krok ho používá

## property.place-of-the-newest-report

každé hlášení leží ve své části své zóny, délka od −180 včetně do 180 vyjma, a odpovědí je místo toho nejnovějšího

## formal.scope

Lean dokazuje pro vlastní model v celých číslech, že zaokrouhlený rozdíl najde zóny obou hlášení, kdykoli obě místa leží blíž než polovina z 1/(n(n − 1)) otáčky od sebe, že žádné jiné zóny je tak blízko nepoloží, že dvě hlášení jednoho místa leží takto blízko vždy, pro 2 až 60 zón, a dvě hlášení letadla, které se pohnulo, tehdy, když se pohnulo o méně než uvedenou část otáčky, a že hlášení ve své zóně vrátí vyslané místo s přesností na polovinu kroku svých 17 bitů. Dokazuje, že to, co poškození přidá ke zbytku rámce, závisí jen na poškození, že jeden chybný bit v celém rámci se najde a dva se za jeden nikdy nepovažují a že Gillhamův kód má pro každou ze svých 1280 výšek jediný kód. Pro každý referenční případ dokazuje zabezpečení, adresu, výšku, zóny a místo jako části otáčky počítané od 0; že půl otáčky je −180 stupňů, v něm řečeno není. Kolik zón délky která šířka má, dostává Lean zadáno a nedokazuje to, takže o odmítnutí za pólem a na změně toho počtu není dokázáno nic. Nic nedokazuje, že letadlo mezi dvěma hlášeními uletělo dost málo, nic o stupních ani o zaokrouhlování v plovoucí řádové čárce, ani že skript v Rhai počítá tento model.

## param.even

hlášení polohy za letu (formát 17, typ 9 až 18) se sudou polohou

## param.odd

hlášení téhož letadla s lichou polohou, nejvýš o 10 s starší nebo novější

## param.newest_odd

liché hlášení přišlo jako poslední

## motivation

Každé dopravní letadlo hlásí svou polohu zhruba dvakrát za sekundu na 1090 MHz a poslouchat může kdokoli s levným
přijímačem. Ve zprávě je místo na 17 bitů šířky a 17 bitů délky, a to je málo na to, aby určily místo na Zemi na několik
metrů. Letadlo proto posílá jen to, kde je uvnitř zóny, a Zemi střídavě dělí dvěma trochu odlišnými způsoby. Dvě zprávy
pak dohromady řeknou to, co žádná z nich sama neřekne.

## steps

1. Zkontroluj oba rámce: 28 šestnáctkových číslic, zabezpečení v pořádku, jedna adresa, první hlášení sudé a druhé liché.
2. Vezmi 17 bitů šířky z obou a zaokrouhli rozdíl, 59krát sudá část minus 60krát lichá; tento `index` dá obě zóny šířky.
3. Přečti obě šířky a spočítej, kolik zón délky na nich je. Liší-li se ty počty, poloha není.
4. Udělej totéž s bity délky a s tímto počtem zón.
5. Odpověz místem nejnovějšího hlášení v jeho zóně.

## complexity-interpretation

Práce je pro každou dvojici stejná: dva zbytky po dělení z 88 bitů, dva zaokrouhlené rozdíly a jeden kosinus.
Přijímač, který slyší tisíc rámců za sekundu, tráví čas jejich hledáním v šumu, ne tady.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/adsb-cpr) a spusť požadavek níže. Letadlo bylo na
50° severní šířky a 14° východní délky, když vyslalo první hlášení, a o 6,7 km severněji, když vyslalo druhé. To je moc:
index se zaokrouhlí na další celé číslo a odpověď je 44° severní šířky a 12,4° východní délky, asi 680 km odtud. Nic
v obou rámcích tu chybu neprozradí, a proto přijímač spojuje jen hlášení, mezi kterými uplynulo nejvýš 10 sekund.

```json input
{"even":"8DABC12358A1015556F49FE99ECB","odd":"8DABC12358A104D12EE0B61206A0","newest_odd":false}
```

## teaching

Nakresli kruh dvakrát, jednou rozdělený na šest dílů a jednou na pět. Jeden žák někam schová značku a řekne jen, jak
hluboko ve svém dílu leží, na obou kruzích. Třída najde oba díly. Pak nech značku mezi oběma nápovědami kousek popojít
a pak ještě o kousek, až třída najde špatný díl a nevšimne si toho.

## accessibility

IDE ukazuje průběh jako tabulku s jedním řádkem pro šířku a jedním pro délku: počet zón, obě části, index, obě zóny
a obě místa ve stupních. Obrázek opakuje zóny slovy a nalezenou zónu kromě barvy označuje i čára. Posuvník kroků se
ovládá šipkami.

## objective.find-the-preamble

Najít preambuli korelací a o každém bitu rozhodnout z jeho dvou půlmikrosekundových polovin.

## objective.check-the-parity

Zkontrolovat zabezpečení CRC-24 přes prvních 88 bitů a otočit zpátky jediný chybný bit, jehož místo určí syndrom, pokud patřil k těm nejistě přijatým.

## objective.combine-two-reports

Spojit jedno sudé a jedno liché kompaktní hlášení polohy v zeměpisnou šířku a délku platnou pro celou Zemi.

## objective.when-there-is-no-position

Říct, pro které dvojice poloha není, a proč dvojice hlášení, mezi nimiž letadlo uletělo příliš daleko, dá bez varování polohu špatnou.

## misconception.one-report-is-enough

Jediné hlášení neříká, kde letadlo je; jeho 17 bitů udává místo uvnitř zóny a to má společné asi třicet šířek.

## misconception.average-of-two

Poloha není průměr obou hlášení; je to místo toho nejnovějšího a druhé jen řekne, o kterou zónu jde.

## misconception.parity-makes-it-right

Zabezpečení, které vyjde, nedělá polohu správnou; dvě nepoškozená hlášení příliš vzdálená od sebe se dekódují na místo vedle o stovky kilometrů.
