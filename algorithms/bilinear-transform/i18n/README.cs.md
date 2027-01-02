---
# Derived by `node scripts/i18n.mjs --write` from algorithms/bilinear-transform (i18n/*.md, algorithm.rhai, contract.json), algorithms/bilinear-transform/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: bilinear-transform
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Bilineární transformace

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/bilinear-transform?file=algorithms%2Fbilinear-transform%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Filtr z cívek a kondenzátorů převedený na filtr z čísel, přesný na jedné zvolené frekvenci.

## Proč na tom záleží

Nejlepší filtry se našly dávno předtím, než byly počítače, které by je počítaly. Tohle je most: pravidlo, které
z nákresu cívek a kondenzátorů udělá hrst čísel a zachová to, proč byl filtr dobrý.

## Jak to funguje

Analogový filtr je jeden polynom v `s` nad druhým: `above` nad `below`, konstanta první. Počítač žádné `s` nemá; má zpoždění o jeden vzorek, tady zvané q. Spojuje je lichoběžníkové pravidlo: s je (1 - q) lomeno (1 + q), celé děleno `pull`. `pull` je tangens pí krát frekvence lomeno vzorkovací frekvencí, a co analogový filtr dělá v `s` o velikosti 1, dělá pak digitální na této frekvenci. Zlomky se odstraní postupem od nejvyšší mocniny dolů: co už je hotové, se vynásobí 1 - q, a další koeficient se přidá s tolika činiteli `pull` (1 + q), kolik mocnin je hotovo. `steps` drží oba polynomy po každé mocnině, vždy po jednom místě; `top` a `low` jsou ty poslední dělené prvním koeficientem `low`: y = top[0] x + top[1] x' + ... - low[1] y' - ...

### Krok za krokem

1. Zvol frekvenci, která musí zůstat na místě, a vezmi tangens jejího úhlu, pull.
2. Začni koeficienty nejvyšší mocniny, nad čarou i pod ní.
3. Co je hotové, vynásob 1 - q a přidej další koeficient s o jedním činitelem pull (1 + q) víc než předtím.
4. Až jsou všechny mocniny pryč, vyděl vše prvním koeficientem pod čarou.

```math
T_0 = a_N, \qquad T_j = (1 - q)\,T_{j-1} + a_{N-j}\,\bigl( k\,(1 + q) \bigr)^j
```

Začni koeficientem nejvyšší mocniny N. V každém kroku vynásob hotové výrazem jedna minus q a přičti
další koeficient krát tolik činitelů pull k a jedna plus q, kolikátý je to krok.

## Předpoklady

- below je 2 až 9 čísel od 0 do 1e6, poslední aspoň 1e-6, a above 1 až stejný počet čísel v rozsahu ±1e6.
- pull je od 0,001 do 1000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `above` | seznam čísel | `[1]` | nejvýše 9 položek | polynom nad čarou, 1 až 9 koeficientů v rozsahu ±1e6, konstanta první; ne delší než below |
| `below` | seznam čísel | `[1, 1.4, 1]` | nejvýše 9 položek | polynom pod čarou, 2 až 9 koeficientů od 0 do 1e6, konstanta první, poslední nad 0 |
| `pull` | číslo | `0.5` | od 0.001, do 1000 | tan(pí · frekvence / vzorkovací frekvence) pro frekvenci, na kterou padne s o velikosti 1, 0,001 až 1000 |

## Výstup

| Pole | Typ |
|---|---|
| `low` | seznam čísel |
| `steps` | seznam záznamů (low, place, power, top) |
| `top` | seznam čísel |

## Složitost

**O(m²) pro filtr řádu m**

Práce se udělá jednou, když se filtr vyrábí. Jeho běh stojí dva součiny na každou mocninu a vzorek a na poloze
hrany nezávisí.

## Cíle učení

- Říct, co se stane z integrálu, když se sčítá po lichoběžnících.
- Vysvětlit, proč se filtr, který se ustálí, ustálí i po převodu.
- Zvolit pull tak, aby jedna frekvence zůstala, kde byla.

## Časté omyly

- Převod nepřidává chybu v síle; posouvá frekvence a každá si svou sílu nechá.
- Sladit jde jen jednu frekvenci, ne celou křivku.
- Vyšší vzorkovací frekvence stlačení neodstraní; posune ho výš, stranou.

## Cvičení

- **one-sign-turned** · Vezmi 1 + q i pro mocniny s pod čarou, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje. Pod čarou nezbudou žádné póly kromě těch na polovině vzorkovací frekvence.
- **check-lies** · Tvrď, že se žádná mocnina nebrala, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/bilinear-transform) a spusť požadavek níže,
jeden odpor a jeden kondenzátor sladěné na čtvrtině vzorkovací frekvence. Vyjde polovina tohoto vzorku a polovina
minulého a nic se nevrací: nejjednodušší filtr, jaký je. Nastav `pull` na 0,5 a vrací se třetina minulé hodnoty.

```json input
{"above":[1],"below":[1,1],"pull":1}
```

## Co kontroluje nezávislé orákulum

- `coefficients-counted-out`: oba polynomy jsou to, co dává binomická věta, děleno prvním koeficientem low
- `sounds-like-the-analog-one`: na každé zkoušené frekvenci dělá digitální filtr to, co analogový na frekvenci, která k ní patří
- `powers-taken-in-turn`: průběh drží oba polynomy po každé mocnině, nejvyšší první, vždy po jednom místě

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model smyčky skriptu nad libovolným uspořádaným tělesem, že po každé vzaté mocnině jsou oba polynomy dosud vzatou částí s dosazeným s, zbavenou zlomků jedním společným činitelem, přičemž příliš krátký polynom nad čarou doplní nulami sama smyčka; že pro kladné pull a koeficienty pod čarou, které nejsou záporné ani všechny nulové, je číslo, kterým se dělí, kladné; že v každém q komplexní roviny kromě -1 mají oba vrácené polynomy hodnoty analogových polynomů v s, které k q patří, krát jedno společné nenulové číslo, takže pro reálné q je jejich podíl stejný; že tón, jehož poloviční úhel má tangens t, leží na jednotkové kružnici a patří k analogovému tónu t děleno pull; že když každý pól analogového filtru leží nalevo od osy a poslední koeficient pod čarou je kladný, leží každý pól digitálního filtru uvnitř jednotkové kružnice; že oba vrácené seznamy jsou stejně dlouhé jako polynom pod čarou; a že každý referenční případ má uvedené koeficienty. Nic nedokazuje, že pull je tangens úhlu žádané frekvence, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Ať třída krátkou řadu čísel sečte ručně po lichoběžnících a pak totéž zapíše jako pravidlo s předchozím součtem.
To pravidlo je převedené jedna lomeno s.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na koeficient s mocninou, místem a oběma hodnotami, takže nic
nezávisí na barvě. Posuvník kroků prochází koeficienty šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"above":[1],"below":[1,1.4,1],"pull":0.5}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.bilinear-transform) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/bilinear-transform) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/bilinear-transform?file=algorithms%2Fbilinear-transform%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"above":[1],"below":[1,1.4,1],"pull":0.5}' \| just capabilities invoke algoglyph.bilinear-transform -` |
| HTTP | `POST /capabilities/algoglyph.bilinear-transform/invoke` (`just capabilities http`) |
| MCP | `algoglyph_bilinear-transform` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:36a9e074f1584ee86e363f54c0c41768f37b8e8f670b72121853cf9208eab90d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/bilinear-transform/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c224612dd68edadebda48493da1ff3a21f9a0fd8601ea9b9a294f90624945250` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
