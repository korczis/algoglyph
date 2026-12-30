---
# Derived by `node scripts/i18n.mjs --write` from algorithms/crc-division (i18n/*.md, algorithm.rhai, contract.json), algorithms/crc-division/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: crc-division
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# CRC jako dělení polynomů

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/crc-division?file=algorithms%2Fcrc-division%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Zprávu čti jako polynom nad GF(2), připoj w nulových bitů a děl generátorem x^w + `poly`: kde je vedoucí bit 1, přičte se generátor operací XOR, kde je 0, dělení jde dál. Zbylých w bitů je zbytek a z něj vzniká kontrolní hodnota.

## Proč na tom záleží

Šum na vedení převrací bity a příjemce potřebuje krátké číslo, které se skoro jistě změní, když se
změní zpráva. Prostý součet bajtů přehlédne dvě chyby, které se vyruší. Cyklický kontrolní součet
místo toho dělí: zbytek takového dělení nesou ethernetové rámce, soubory ZIP i obrázky PNG. Stojí
jeden posun a nejvýše jeden XOR na bit, a proto se nejdřív stavěl v hardwaru.

## Jak to funguje

`quotient` je vedoucí bit každého kroku, jeden na bit zprávy, a `remainder` je to, co po dělení zbude. Počáteční stav registru `init` se operací XOR přičte k prvním w bitům dělence. Model se zrcadlením bere každý bajt od nejméně významného bitu a zbytek obrátí; pak se přičte `final_xor` a vznikne `check`. `xors` počítá jednotlivé bity, w + 1 na každý krok s vedoucím bitem 1.

### Krok za krokem

1. Zapiš zprávu jako bity a připoj w nul. Model se zrcadlením bere každý bajt od nejméně významného bitu.
2. K prvním w bitům přičti operací XOR počáteční stav registru.
3. Podívej se na vedoucí bit. Je-li 1, přičti pod něj generátor, čímž se ten bit vynuluje; je-li 0, nedělej nic.
4. Posuň se o bit dál a opakuj, jednou pro každý bit zprávy.
5. Posledních w bitů je zbytek. Pokud model zrcadlí, obrať je, a pak přičti závěrečnou konstantu.

Kroků je tolik, kolik má zpráva bitů, takže dělení vždy skončí.

## Předpoklady

- message je seznam nejvýše 256 bajtů, každý je celé číslo od 0 do 255.
- width je celé číslo od 3 do 32 a poly, init a final_xor jsou celá čísla menší než 2^width, přičemž poly je aspoň 1.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `final_xor` | celé číslo | `0` | od 0, do 4294967295 | konstanta, která se k výsledku přičte operací XOR, menší než 2^w |
| `init` | celé číslo | `0` | od 0, do 4294967295 | počáteční stav registru, menší než 2^w |
| `message` | seznam celých čísel | `[49, 50, 51, 52, … 9 položek]` | nejvýše 256 položek | bajty zprávy, každý od 0 do 255 |
| `poly` | celé číslo | `7` | od 1, do 4294967295 | generátor bez vedoucího členu x^w, menší než 2^w |
| `reflect` | ano, nebo ne | `false` |  | ber každý bajt od nejméně významného bitu a zbytek obrať |
| `width` | celé číslo | `8` | od 3, do 32 |  |

## Výstup

| Pole | Typ |
|---|---|
| `check` | celé číslo |
| `quotient` | seznam celých čísel |
| `remainder` | celé číslo |
| `steps` | celé číslo |
| `xors` | celé číslo |

## Složitost

**O(n w) bitových operací pro n bitů zprávy a w-bitový generátor**

Mez počítá jednotlivé bity: n kroků a w + 1 operací XOR v každém kroku s vedoucím bitem 1. Na náhodných
datech je takových kroků zhruba polovina, takže obvyklý počet je blízko polovině nejhoršího. Procesor
zvládne celý krok několika instrukcemi, protože se okno vejde do jednoho slova, a tabulková metoda,
kterou používá orákulum, bere rovnou celý bajt.

## Cíle učení

- Vyděl bity zprávy doplněné o w nulových bitů generátorem x^w plus polynom modelu nad GF(2).
- Kde je vedoucí bit 1, přičti generátor operací XOR, a kde je 0, jdi dál.
- Ověř zveřejněné kontrolní hodnoty CRC-8, CRC-16/CCITT-FALSE, CRC-24/OpenPGP a CRC-32 na textu 123456789.

## Časté omyly

- CRC chrání před úmyslnou změnou; je lineární, takže kdokoli může zprávu změnit a kontrolní hodnotu dopočítat.
- Shodná kontrolní hodnota dokazuje, že zpráva dorazila neporušená; každá chyba dělitelná generátorem zůstane neodhalená.

## Cvičení

- **forget-the-start** · Vynech z dělence počáteční stav registru, pak to spusť a přečti, které vlastnosti nezávislé orákulum jmenuje. S nulovým počátkem by si toho nikdo nevšiml.
- **check-lies** · Totéž vynechání, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ho přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/crc-division), zvol **Step** a spusť
referenční požadavek níže: bajty textu 123456789 dají pod CRC-8 hodnotu 244, tedy 0xF4, což je
zveřejněná kontrolní hodnota. Pak změň jeden bajt a sleduj, jak se kontrolní hodnota změní.

```json input
{"message":[49,50,51,52,53,54,55,56,57],"width":8,"poly":7,"init":0,"reflect":false,"final_xor":0}
```

## Co kontroluje nezávislé orákulum

- `crc-matches-table-method`: kontrolní hodnota je ta, kterou dá tabulka 256 zbytků po celých bajtech
- `crc-quotient-multiplies-back`: podíl krát generátor plus zbytek je dělenec a zbytek je menší než 2^w
- `crc-check-from-remainder`: kontrolní hodnota je zbytek, obrácený, pokud model zrcadlí, a sečtený s final_xor operací XOR
- `crc-work-counted`: jeden krok na bit zprávy a w + 1 bitových operací XOR na každý bit podílu, který je 1

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že podíl krát generátor plus zbytek je dělenec, že takový podíl a zbytek jsou jediné a že chyba zůstane neodhalená právě tehdy, když po ní nezbývá žádný zbytek, a každý referenční případ vyslovuje jako větu; nic nedokazuje, že algorithm.rhai počítá tento model.

## Poznámky pro výuku

Nejdřív vyděl ručně jediný bajt 1: sedm nul projde a poslední bit nechá generátor bez vedoucího členu,
tedy 7. Pak se zeptej, které chyby vidět nejsou. Lean pro svůj model dokazuje odpověď: právě ty, po
kterých samotných nezbývá žádný zbytek. První pokažené cvičení zapomene počáteční stav registru, tedy
omyl, který se u modelu s nulovým počátkem nikdy neprojeví.

## Přístupnost

Podíl je ve výsledku seznam bitů, jeden na krok, a vedle něj stojí počty kroků a operací XOR, takže
dělení lze sledovat i bez obrázku. Řádky obrázku jsou text: dělenec, generátor pod bitem, který nuluje,
a na konci zbytek. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"final_xor":0,"init":0,"message":[49,50,51,52,53,54,55,56,57],"poly":7,"reflect":false,"width":8}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.crc-division) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/crc-division) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/crc-division?file=algorithms%2Fcrc-division%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"final_xor":0,"init":0,"message":[49,50,51,52,53,54,55,56,57],"poly":7,"reflect":false,"width":8}' \| just capabilities invoke algoglyph.crc-division -` |
| HTTP | `POST /capabilities/algoglyph.crc-division/invoke` (`just capabilities http`) |
| MCP | `algoglyph_crc-division` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:a2074c5563e8df9c013e5f3c85d96f2b521f1555754ab4d9811483c50bca989a` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/crc-division/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:47c3a88f18232370a258956f6ed80c5b29eeeb773da5b8498a2cf1271c42b6ec` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
