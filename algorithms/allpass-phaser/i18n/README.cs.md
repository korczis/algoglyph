---
# Derived by `node scripts/i18n.mjs --write` from algorithms/allpass-phaser (i18n/*.md, algorithm.rhai, contract.json), algorithms/allpass-phaser/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: allpass-phaser
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Phaser z fázovacích článků

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/allpass-phaser?file=algorithms%2Fallpass-phaser%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zvuk vedle své kopie, která je fázově pootočená, ale nikdy zeslabená.

## Proč na tom záleží

Chceš-li ze zvuku vyjmout jednu výšku, můžeš pro ni postavit filtr. Phaser to dělá oklikou: zvuk nechá celý,
pootočí kopii a nechá je navzájem zrušit. Pootočením se hýbe snadno, a tak se hýbe i zářez.

## Jak to funguje

Každý vzorek projde `stages` fázovacími články za sebou. Článek drží jednu hodnotu: `gain` krát ta hodnota se přičte k tomu, co přichází, a vznikne nová; ven jde stará hodnota minus `gain` krát nová. Každá výška si uchová sílu a jeden článek ji pootočí nejvýš o půl otáčky. `mix` krát to, co opouští poslední článek, se přičte ke vzorku. Kde řetěz udělal půl otáčky nebo jednu a půl, tam se obojí zruší a zůstane zářez: jeden na každé dva články. Gain jezdí v každé periodě `period` po trojúhelníku z `low` na `high` a zpátky a zářezy s ním, v nestejných rozestupech. `steps` drží pro každý vzorek gain, výstup řetězu a hodnotu, která jde ven; `kept` je to, co každý článek drží na konci.

### Krok za krokem

1. Najdi na trojúhelníku gain této chvíle.
2. V každém článku přičti gain krát starou hodnotu k tomu, co přichází; to je nová hodnota.
3. Dál pošli starou hodnotu minus gain krát novou.
4. Vydej vzorek a mix krát to, co opouští poslední článek.

```math
u_n = v_n + g_n u_{n-1}, \qquad w_n = u_{n-1} - g_n u_n
```

V jednom článku je nová hodnota u to, co přichází, v, plus gain této chvíle krát stará hodnota. Dál jde
w, tedy stará hodnota minus gain krát nová.

```math
y_n = x_n + m\,c_n
```

Ven jde vzorek plus mix m krát c, které opouští poslední článek.

## Předpoklady

- samples je 1 až 4096 čísel v rozsahu ±1e6.
- stages je celé číslo od 1 do 12 a mix od -1 do 1.
- low a high jsou od -0,95 do 0,95, low není nad high a period je celé číslo od 2 do 1000000.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `high` | číslo | `0.5` | od -0.95, do 0.95 | gain uprostřed periody, od low do 0,95 |
| `low` | číslo | `0` | od -0.95, do 0.95 | gain na začátku periody, -0,95 až 0,95 |
| `mix` | číslo | `1` | od -1, do 1 | kolik z řetězu se přičte ke zvuku, -1 až 1 |
| `period` | celé číslo | `4` | od 2, do 1000000 | počet vzorků jedné cesty tam a zpět, 2 až 1000000 |
| `samples` | seznam čísel | `[8, 0, 0, 0, 0, 0]` | nejvýše 4096 položek | zvuk, 1 až 4096 hodnot v rozsahu ±1e6 |
| `stages` | celé číslo | `2` | od 1, do 12 | počet fázovacích článků za sebou, 1 až 12; dva dají jeden zářez |

## Výstup

| Pole | Typ |
|---|---|
| `kept` | seznam čísel |
| `steps` | seznam záznamů (chain, gain, n, value) |

## Složitost

**O(n · s) pro n vzorků a s článků, v paměti na s hodnot**

Dva součiny na článek a vzorek. Zpožďovací linka tu není, takže paměť je jedna hodnota na článek a nezávisí na
tom, jak nízko zářezy sahají.

## Cíle učení

- Vysvětlit, jak se mohou dva zvuky v plné síle zrušit.
- Říct z počtu článků, kolik je zářezů.
- Říct, kam se zářezy pohnou, když gain roste.

## Časté omyly

- Samotný řetěz se sílou tónu nic nedělá; zářezy má až součet.
- Jeden článek není jeden zářez; na jeden jsou třeba dva.
- Zářezy nejsou v pravidelných rozestupech jako u flangeru.

## Cvičení

- **bare-delays** · Vynech druhé použití gain, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje. Články teď tóny zeslabují a zesilují a zářezy už nejsou hluboké.
- **check-lies** · Tvrď, že články nic nedrží, a přepiš check() tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/allpass-phaser) a spusť požadavek níže,
jedno lupnutí o síle 8 dvěma články, zatímco gain jde z 0 na polovinu a zpátky. Hodnoty jsou 8, -1,875, 4,875,
4,6875, 2,25 a 0,234375. Nastav `high` na 0 a zbude jen 8 a o dva vzorky později další 8.

```json input
{"samples":[8,0,0,0,0,0],"stages":2,"low":0,"high":0.5,"period":4,"mix":1}
```

## Co kontroluje nezávislé orákulum

- `sound-plus-turned-copy`: každá hodnota je vzorek a mix krát to, co ze zvuku udělá řetěz, článek po článku
- `gain-on-the-triangle`: gain sleduje trojúhelník z low na high a zpátky
- `kept-in-every-stage`: kept je to, co každý článek drží po posledním vzorku

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad zlomky, že u každého vzorku a pro jakýkoli počet článků je energie, která do řetězu přišla, minus energie, která odešla, rovna jedné minus čtverec gain, krát to, co články získaly, že řetěz se stálým gain proto žádnému signálu nic neubere ani nepřidá, že celý phaser i s pohyblivým gain je vzorek a mix krát to, co ze signálu udělají články jeden po druhém, že pohyblivý gain zůstane mezi low a high a že každý referenční případ má uvedené hodnoty. Nic nedokazuje, že se energie zachová i za pohybu gain, což neplatí, kde stojí zářezy, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakreslete tón jako šipku a ať třída druhou šipku otáčí po čtvrt otáčce. Uvidí, jak součet roste, mizí a zase
roste. Pak se zeptejte, kolik článků je třeba, aby zmizel dvakrát.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s gain, výstupem řetězu a tím, co jde ven, takže nic
nezávisí na barvě. Posuvník kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"high":0.5,"low":0,"mix":1,"period":4,"samples":[8,0,0,0,0,0],"stages":2}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.allpass-phaser) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/allpass-phaser) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/allpass-phaser?file=algorithms%2Fallpass-phaser%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"high":0.5,"low":0,"mix":1,"period":4,"samples":[8,0,0,0,0,0],"stages":2}' \| just capabilities invoke algoglyph.allpass-phaser -` |
| HTTP | `POST /capabilities/algoglyph.allpass-phaser/invoke` (`just capabilities http`) |
| MCP | `algoglyph_allpass-phaser` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 2, `sha256:064d9d4bb61ffa8f907428fe03cc332f819347f84b08be26ad96fa3fcd47be5d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/allpass-phaser/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:0c5ee91ec8ead0666a0669b6c8d1ae88a0d5ef11b852f5a5b01dbd26e20eadca` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
