---
# Derived by `node scripts/i18n.mjs --write` from algorithms/am-envelope-detector (i18n/*.md, algorithm.rhai, contract.json), algorithms/am-envelope-detector/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: am-envelope-detector
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Obálková detekce AM

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector?file=algorithms%2Fam-envelope-detector%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zvuk amplitudově modulované stanice z jejích vzorků IQ: délka každého vzorku je obálka, její klouzavý průměr je nosná a to, co zbude, vydělené nosnou, je zpráva.

## Proč na tom záleží

Letadla dodnes mluví s věží v AM a jeden z důvodů je, jak snadno se přijímá: zpráva je síla nosné a nic
jiného. Přijímač nemusí znát fázi nosné a smí být naladěný vedle ní o víc, než kolik dělá Dopplerův
posun letadla. Vezme délku každého vzorku a hlas je tam.

## Jak to funguje

Obálka je √(i² + q²). Otočením vzorku se nezmění, takže přijímač smí být naladěný kousek vedle nosné a nemusí znát její fázi. Nosná jde za obálkou při každém vzorku o 1/`average` rozdílu a začíná na první obálce větší než nula. `audio` je (obálka − nosná)/nosná: dvakrát silnější stanice zní stejně, protože nosná je sama sobě regulátorem hlasitosti. `depth` = (`peak` − `valley`)/(`peak` + `valley`) čte, jak hluboko je stanice modulovaná, pokud není přemodulovaná: za hloubkou 1 se obálka v nule překlopí zpět a zpráva je ztracená, ne jen zkreslená. `steps` drží obálku, nosnou a zvuk každého vzorku.

### Krok za krokem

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

## Předpoklady

- i a q jsou stejně dlouhé a drží 1 až 512 čísel v mezích ±1e6.
- average je celé číslo od 1 do 4096.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `average` | celé číslo | `4` | od 1, do 4096 | přes kolik vzorků se nosná průměruje; 1 jde za každým vzorkem a nenechá žádný zvuk |
| `i` | seznam čísel | `[4, 6, 8, 6, … 9 položek]` | nejvýše 512 položek | soufázová složka každého vzorku, 1 až 512 hodnot v mezích ±1e6 |
| `q` | seznam čísel | `[3, 8, 15, 8, … 9 položek]` | nejvýše 512 položek | kvadraturní složka, jedna hodnota ke každé soufázové |

## Výstup

| Pole | Typ |
|---|---|
| `carrier` | číslo |
| `depth` | číslo |
| `peak` | číslo |
| `steps` | seznam záznamů (audio, carrier, envelope, n) |
| `valley` | číslo |

## Složitost

**O(1) na vzorek, čtyři násobení, jedna odmocnina a nejvýš jedno dělení, a jedno číslo uchované mezi vzorky**

Čtyři násobení, odmocnina a jedno dělení na vzorek nestojí nic vedle filtru, který kanál z pásma vyřízl.
Od vzorku ke vzorku se drží jediné číslo, nosná, takže přijímač může sledovat mnoho kanálů najednou.

## Cíle učení

- Přečíst zprávu z délky vzorku IQ, ať má jakýkoli úhel.
- Vysvětlit, proč dělení nosnou udělá slabou a silnou stanici stejně hlasitou.
- Z hloubky modulace předpovědět, kdy obálka přestane být zprávou.

## Časté omyly

- Přijímač nemusí být naladěný přesně; chyba ladění vzorky otáčí a jejich délky nechává, jak jsou.
- Samotná soufázová složka není obálka; její velikost se mění i s úhlem, takže z chyby ladění se stane pískání.
- Přemodulování není hlasitost, kterou by šlo později ztlumit; obálka se v nule překlopila a zprávu z ní už přečíst nejde.

## Cvičení

- **in-phase-only** · Vezmi za obálku velikost soufázové složky, jako by stačil usměrňovač na jednom vodiči, pak to spusť a přečti, kterou vlastnost nezávislé orákulum jmenuje. Správně by to bylo jen u vzorku bez kvadraturní složky.
- **check-lies** · Stejný detektor na jednom vodiči a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector) a spusť
požadavek níže. Čti `envelope` a `carrier` vedle sebe: obálka se kývá od 17 dolů k 1 a nosná jde pomalu
za ní. Pak vynásob každou hodnotu `i` a `q` deseti: obálky i nosné vzrostou desetkrát a `audio` zůstane,
jaké bylo.

```json input
{"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3],"average":4}
```

## Co kontroluje nezávislé orákulum

- `envelopes-are-lengths`: na každý vzorek připadá jeden krok, v pořadí, a jeho obálka je délka vzorku
- `carriers-are-the-running-average`: každá nosná je průměr dosavadních obálek, v němž pozdější váží víc, až na nepatrnou část sebe sama, a poslední z nich je nosná v odpovědi
- `audio-is-in-carriers`: zvuk je to, co má obálka nad nosnou, dělené nosnou, a nic tam, kde nosná není
- `depth-from-peak-and-valley`: peak a valley jsou největší a nejmenší obálka a hloubka je jejich rozdíl dělený jejich součtem

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model smyčky nad obálkami v přesných zlomcích, v němž se nulová nosná nejdřív nastaví na obálku jako ve skriptu: že obálky bez svých nosných dají v součtu průměr bez jedné krát cestu, kterou nosná urazila od první nenulové obálky; že nosná nikdy neopustí rozmezí obálek; že zvuk leží mezi minus jednou a průměrem bez jedné; že každá nosná smyčky je jeden vážený součet dosavadních obálek a každý zvuk to, co má jeho obálka nad touto nosnou, měřeno v nosných, nebo nic, když nosná není; že silnější stanice má o totéž silnější nosné a v každém vzorku stejný zvuk, i když je ticho; a že se dvě nosné větší než nula pod stejnými obálkami s každým vzorkem sblíží o pevný činitel. Dokazuje, že otočení vzorku nechá druhou mocninu jeho obálky, jak byla, že obálka modulované nosné je zpráva na své nosné, dokud ta není záporná, a její zrcadlový obraz, když záporná je, že se skutečnou nosnou je pak zvuk zprávou a s jinou se od ní liší o uvedenou hodnotu a že zpráva, která dosáhne obou svých krajů, má hloubku, s jakou byla odeslána, pokud ta nepřesáhne jedničku. Celočíselné vzorky mají nejvýše jeden seznam celočíselných obálek a každý referenční případ má uvedené obálky a přesnou poslední nosnou. Odmocnina se nepočítá: obálkou je každé nezáporné číslo se správnou druhou mocninou. Nic nedokazuje cokoli o zaokrouhlování, jak daleko se nosná se zprávou rozkývá, ani že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nech studenty hádat, co se zvukem udělá chyba ladění, než s ní na stránce pohnou; většina čeká pískání,
a nezmění se nic. Rozbité cvičení ukazuje, odkud by se pískání vzalo: detektor na samotném soufázovém
vodiči vidí i úhel. Pak zvyš hloubku nad 100 % a zeptej se, jestli by přijímač mohl škodu napravit.
Řekni nahlas, že soubor v Leanu dokazuje přesnou aritmetiku, ne tu zaokrouhlenou.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s obálkou, nosnou a zvukem, takže kývání se čte
jako čísla. `carrier`, `peak`, `valley` a `depth` jsou jednotlivé hodnoty, které čtečka obrazovky
přečte. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"average":4,"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.am-envelope-detector) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/am-envelope-detector) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/am-envelope-detector?file=algorithms%2Fam-envelope-detector%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"average":4,"i":[4,6,8,6,4,2,0,2,4],"q":[3,8,15,8,3,0,1,0,3]}' \| just capabilities invoke algoglyph.am-envelope-detector -` |
| HTTP | `POST /capabilities/algoglyph.am-envelope-detector/invoke` (`just capabilities http`) |
| MCP | `algoglyph_am-envelope-detector` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:5ffaf18a5b13a3131a5cb90ebc5b86d04da83d90d884ae0c703161af2c069cc2` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/am-envelope-detector/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:b2f35c31904b4aebef0f711de33d76b095788f0f78d6c27e5e1bc04de34694e2` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
