---
schema: algoglyph.i18n/v1
id: bilinear-transform
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:beda1a31ec75157f"
  summary: "sha256:9737c3e1e2361a83"
  explanation: "sha256:40f0a212d3715251"
  complexity: "sha256:ea7e709a2e522da1"
  exercise.one-sign-turned: "sha256:8136bf5582613851"
  exercise.check-lies: "sha256:2d0dad25c3c077e5"
  precondition.analog-fraction: "sha256:4e921f368d0e3bf6"
  precondition.pull-of-the-match: "sha256:8db89a4e029a0844"
  property.coefficients-counted-out: "sha256:e347d5a37db3616d"
  property.sounds-like-the-analog-one: "sha256:e821193256c26164"
  property.powers-taken-in-turn: "sha256:b55a27e761b5ab99"
  formal.scope: "sha256:f4dc2db5450f4007"
  param.above: "sha256:81fa92aa05775701"
  param.below: "sha256:7b99f748f0404027"
  param.pull: "sha256:602b5265b30ee7d0"
  motivation: "sha256:5cf3a1177260c4b4"
  steps: "sha256:2c10053a7d07ad68"
  complexity-interpretation: "sha256:f5a4668f03607382"
  experiment: "sha256:e4839c4173cf65a1"
  teaching: "sha256:eb18a065cc8aee8d"
  accessibility: "sha256:c7bb3e8a0c657bfa"
  objective.trapezia: "sha256:2def5af0c976b6fa"
  objective.still-settles: "sha256:2e945b01ca02e2dc"
  objective.choose-the-pull: "sha256:ee6c39732f514439"
  misconception.moves-not-errs: "sha256:4a7d76cfc84b81b1"
  misconception.one-match: "sha256:99929842ac6da6e2"
  misconception.higher-rate: "sha256:816ebb3395758af6"
---

## title

Bilineární transformace

## summary

Filtr z cívek a kondenzátorů převedený na filtr z čísel, přesný na jedné zvolené frekvenci.

## explanation

Analogový filtr je jeden polynom v `s` nad druhým: `above` nad `below`, konstanta první. Počítač žádné `s` nemá; má zpoždění o jeden vzorek, tady zvané q. Spojuje je lichoběžníkové pravidlo: s je (1 - q) lomeno (1 + q), celé děleno `pull`. `pull` je tangens pí krát frekvence lomeno vzorkovací frekvencí, a co analogový filtr dělá v `s` o velikosti 1, dělá pak digitální na této frekvenci. Zlomky se odstraní postupem od nejvyšší mocniny dolů: co už je hotové, se vynásobí 1 - q, a další koeficient se přidá s tolika činiteli `pull` (1 + q), kolik mocnin je hotovo. `steps` drží oba polynomy po každé mocnině, vždy po jednom místě; `top` a `low` jsou ty poslední dělené prvním koeficientem `low`: y = top[0] x + top[1] x' + ... - low[1] y' - ...

## complexity

O(m²) pro filtr řádu m

## exercise.one-sign-turned

Vezmi 1 + q i pro mocniny s pod čarou, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Pod čarou nezbudou žádné póly kromě těch na polovině vzorkovací frekvence.

## exercise.check-lies

Tvrď, že se žádná mocnina nebrala, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.analog-fraction

below je 2 až 9 čísel od 0 do 1e6, poslední aspoň 1e-6, a above 1 až stejný počet čísel v rozsahu ±1e6.

## precondition.pull-of-the-match

pull je od 0,001 do 1000.

## property.coefficients-counted-out

oba polynomy jsou to, co dává binomická věta, děleno prvním koeficientem low

## property.sounds-like-the-analog-one

na každé zkoušené frekvenci dělá digitální filtr to, co analogový na frekvenci, která k ní patří

## property.powers-taken-in-turn

průběh drží oba polynomy po každé mocnině, nejvyšší první, vždy po jednom místě

## formal.scope

Lean dokazuje pro vlastní model smyčky skriptu nad libovolným uspořádaným tělesem, že po každé vzaté mocnině jsou oba polynomy dosud vzatou částí s dosazeným s, zbavenou zlomků jedním společným činitelem, přičemž příliš krátký polynom nad čarou doplní nulami sama smyčka; že pro kladné pull a koeficienty pod čarou, které nejsou záporné ani všechny nulové, je číslo, kterým se dělí, kladné; že v každém q komplexní roviny kromě -1 mají oba vrácené polynomy hodnoty analogových polynomů v s, které k q patří, krát jedno společné nenulové číslo, takže pro reálné q je jejich podíl stejný; že tón, jehož poloviční úhel má tangens t, leží na jednotkové kružnici a patří k analogovému tónu t děleno pull; že když každý pól analogového filtru leží nalevo od osy a poslední koeficient pod čarou je kladný, leží každý pól digitálního filtru uvnitř jednotkové kružnice; že oba vrácené seznamy jsou stejně dlouhé jako polynom pod čarou; a že každý referenční případ má uvedené koeficienty. Nic nedokazuje, že pull je tangens úhlu žádané frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.above

polynom nad čarou, 1 až 9 koeficientů v rozsahu ±1e6, konstanta první; ne delší než below

## param.below

polynom pod čarou, 2 až 9 koeficientů od 0 do 1e6, konstanta první, poslední nad 0

## param.pull

tan(pí · frekvence / vzorkovací frekvence) pro frekvenci, na kterou padne s o velikosti 1, 0,001 až 1000

## motivation

Nejlepší filtry se našly dávno předtím, než byly počítače, které by je počítaly. Tohle je most: pravidlo, které
z nákresu cívek a kondenzátorů udělá hrst čísel a zachová to, proč byl filtr dobrý.

## steps

1. Zvol frekvenci, která musí zůstat na místě, a vezmi tangens jejího úhlu, pull.
2. Začni koeficienty nejvyšší mocniny, nad čarou i pod ní.
3. Co je hotové, vynásob 1 - q a přidej další koeficient s o jedním činitelem pull (1 + q) víc než předtím.
4. Až jsou všechny mocniny pryč, vyděl vše prvním koeficientem pod čarou.

```math
T_0 = a_N, \qquad T_j = (1 - q)\,T_{j-1} + a_{N-j}\,\bigl( k\,(1 + q) \bigr)^j
```

Začni koeficientem nejvyšší mocniny N. V každém kroku vynásob hotové výrazem jedna minus q a přičti
další koeficient krát tolik činitelů pull k a jedna plus q, kolikátý je to krok.

## complexity-interpretation

Práce se udělá jednou, když se filtr vyrábí. Jeho běh stojí dva součiny na každou mocninu a vzorek a na poloze
hrany nezávisí.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/bilinear-transform) a spusť požadavek níže,
jeden odpor a jeden kondenzátor sladěné na čtvrtině vzorkovací frekvence. Vyjde polovina tohoto vzorku a polovina
minulého a nic se nevrací: nejjednodušší filtr, jaký je. Nastav `pull` na 0,5 a vrací se třetina minulé hodnoty.

```json input
{"above":[1],"below":[1,1],"pull":1}
```

## teaching

Ať třída krátkou řadu čísel sečte ručně po lichoběžnících a pak totéž zapíše jako pravidlo s předchozím součtem.
To pravidlo je převedené jedna lomeno s.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na koeficient s mocninou, místem a oběma hodnotami, takže nic
nezávisí na barvě. Posuvník kroků prochází koeficienty šipkami.

## objective.trapezia

Říct, co se stane z integrálu, když se sčítá po lichoběžnících.

## objective.still-settles

Vysvětlit, proč se filtr, který se ustálí, ustálí i po převodu.

## objective.choose-the-pull

Zvolit pull tak, aby jedna frekvence zůstala, kde byla.

## misconception.moves-not-errs

Převod nepřidává chybu v síle; posouvá frekvence a každá si svou sílu nechá.

## misconception.one-match

Sladit jde jen jednu frekvenci, ne celou křivku.

## misconception.higher-rate

Vyšší vzorkovací frekvence stlačení neodstraní; posune ho výš, stranou.
