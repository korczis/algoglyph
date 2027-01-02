---
# Derived by `node scripts/i18n.mjs --write` from algorithms/wiener-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/wiener-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: wiener-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Wienerův filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/wiener-filter?file=algorithms%2Fwiener-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Váhy, jejichž odpovědi jsou žádanému signálu nejblíž, spočítané naráz z toho, co mají oba signály společného.

## Proč na tom záleží

Filtr nakreslený od ruky propustí pásmo a zbytek zastaví. Jak široké má být a kolik z pochybného kmitočtu nechat,
je pak věc vkusu. Tento filtr má míru, kvadratickou chybu, a nejlepší váhy pro ni se dají spočítat z ukázky toho,
co je slyšet a co se žádá.

## Jak to funguje

Filtr váží posledních `taps` vzorků a sčítá je. Ze všech vah bere ty s nejmenší kvadratickou chybou přes celou nahrávku, před níž a po níž je ticho. K jejich nalezení stačí dva krátké seznamy: `own`, jak se vzorky podobají samy sobě o tolik míst dřív, a `cross`, jak se žádaný signál podobá vzorkům o tolik míst dřív. U nejlepších vah nemá chyba nic společného s žádným vzorkem, který filtr drží; kdyby měla, dala by se ta část ještě odebrat. To dá na každou váhu jednu rovnici. Jejich tabulka má podél každé úhlopříčky totéž číslo, takže je Levinsonova rekurze řeší po jedné váze: z nejlepšího filtru s několika vahami udělá nejlepší s jednou navíc. Každý krok drží obě hodnoty, které do seznamů přidal, všechny dosavadní váhy `weights` a `left`, kvadratickou chybu, která zbývá; poslední váhy stojí ještě jednou ve `weights`. Vzorky na tolik vah příliš předvídatelné se odmítnou, protože rovnice se pak skoro neliší.

### Krok za krokem

1. Změř pro každý počet míst, jak se vzorky podobají samy sobě a jak se jim podobá žádaný signál.
2. První váha je to, co mají oba společného, děleno výkonem vzorků.
3. Pro další váhu najdi nejlepší způsob, jak z ostatních vzorků předpovědět nejstarší.
4. Zjisti, co má nové místo ještě společného s chybou, a oprav o to všechny váhy, podél toho způsobu.
5. Opakuj od bodu 3, dokud není vah dost.

```math
w_0 = \frac{\sum_n d_n x_n}{\sum_n x_n^2}
```

První váha je součet žádaného signálu d krát vzorky dělený součtem čtverců vzorků.

## Předpoklady

- samples a wanted jsou stejně dlouhé, 1 až 2048 čísel v rozsahu ±1000, a vzorky nejsou ticho.
- taps je celé číslo od 1 do 32.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `samples` | seznam čísel | `[1, 2, -1, 0, 1, 1]` | nejvýše 2048 položek | signál, který se má filtrovat, 1 až 2048 hodnot v rozsahu ±1000 |
| `taps` | celé číslo | `2` | od 1, do 32 | kolik posledních vzorků se váží, 1 až 32 |
| `wanted` | seznam čísel | `[2, 5, 0, -1, 2, 3]` | nejvýše 2048 položek | co má vyjít, stejný počet hodnot, v rozsahu ±1000 |

## Výstup

| Pole | Typ |
|---|---|
| `steps` | seznam záznamů (cross, left, n, own, weights) |
| `weights` | seznam čísel |

## Složitost

**O(n · t + t²) pro n vzorků a t vah**

Skoro všechen čas zabere měření obou seznamů, dva součiny na každý vzorek a váhu. Rovnice pak stojí zhruba tolik
součinů, kolik je dvojnásobek čtverce počtu vah, a to při několika desítkách není nic.

## Cíle učení

- Vysvětlit, proč chyba nejlepších vah nemá nic společného s žádným vzorkem, který filtr drží.
- Napsat rovnice pro dvě váhy z korelací dvou krátkých signálů.
- Říct, co přinese počkat na pár vzorků navíc a proč to samotné váhy nenahradí.

## Časté omyly

- Nejlepší filtr není ten, který žádaný signál propustí celý; kde je šum stejně silný jako signál, je nejlepší polovina.
- Chyba, která nemá se vzorky nic společného, není malá chyba; je to chyba, kterou žádné váhy nezmenší.
- Váhy jsou nejlepší pro signály podobné tomu, ze kterého byly spočítány; když se signál změní, už ne.

## Cvičení

- **no-look-at-the-neighbours** · Spočítej každou novou váhu, jako by vzorky mezi sebou neměly nic společného, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. První váha je správně, druhá ne.
- **check-lies** · Přidej novou váhu, starší nech, jak byly, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/wiener-filter) a spusť požadavek níže.
S jednou váhou zbude z žádaného signálu 6,875, se dvěma jen 0,873. Každá žádaná hodnota je asi dvojnásobek vzorku
plus vzorek před ním a váhy jsou 2,02 a 0,87. Dej třetí žádanou hodnotu na 1 nebo 2 a sleduj, jak se pohnou
obě váhy, i když se změnila jediná hodnota.

```json input
{"samples":[1,2,-1,0,1,1],"wanted":[2,5,0,-1,2,3],"taps":2}
```

## Co kontroluje nezávislé orákulum

- `measured-in-common`: own a cross jsou to, co mají vzorky společného samy se sebou a s žádaným signálem
- `error-has-nothing-in-common`: v žádném kroku nemá chyba nic společného s žádným vzorkem, u kterého váhy stojí
- `left-is-the-squared-error`: left je kvadratická chyba vah, když projdou vzorky, a žádná váha navíc ji nezvětší

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model celého výpočtu nad zlomky, včetně Levinsonovy rekurze, že dokud žádný výkon není 0, splňují váhy po každém kole všechny dosavadní rovnice; že váhy, které je splňují, nechají chyby, které nemají nic společného s žádným drženým vzorkem; že žádné jiné váhy pak nemají menší čtverec chyby a žádné ani stejně malý; že vrácený čtverec chyby je přesně ten jejich; a že váhy uvedené referenčním případem jsou proto váhy modelu. Nic nedokazuje, kdy se výkon přiblíží k 0, jak si filtr povede na signálu, ze kterého nebyl spočítán, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Začněte jednou vahou. Nakreslete nad ní kvadratickou chybu: misku. Nejníž je tam, kde je sklon nulový, a sklon je
to, co má chyba společného se vzorky. Dvě váhy dají misku se dvěma směry a tutéž větu dvakrát.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na váhu s oběma změřenými hodnotami, všemi dosavadními vahami a
zbylou chybou, takže nic nezávisí na barvě. Posuvník kroků přidává váhy po jedné šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"samples":[1,2,-1,0,1,1],"taps":2,"wanted":[2,5,0,-1,2,3]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.wiener-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/wiener-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/wiener-filter?file=algorithms%2Fwiener-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"samples":[1,2,-1,0,1,1],"taps":2,"wanted":[2,5,0,-1,2,3]}' \| just capabilities invoke algoglyph.wiener-filter -` |
| HTTP | `POST /capabilities/algoglyph.wiener-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_wiener-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:e43678b4c25268c5d50e5cc0efa7eb97aed74cf8f376f6e0e50a7daacd74225d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/wiener-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:c8b1624b58e0a1b65f561dc518e10d4f7f296b318559155c99acea35fddcd36c` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
