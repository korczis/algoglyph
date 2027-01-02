---
# Derived by `node scripts/i18n.mjs --write` from algorithms/pcg-random (i18n/*.md, algorithm.rhai, contract.json), algorithms/pcg-random/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: pcg-random
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Generátor náhodných čísel PCG

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/pcg-random?file=algorithms%2Fpcg-random%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

PCG32 (O'Neill, PCG-XSH-RR 64/32): 64bitový stav lineárního kongruenčního generátoru, jehož výstup projde permutací. Stav postupuje jedním násobením a jedním sčítáním modulo 2^64. Slovo se čte ze stavu před krokem: horní bity se přeloží dolů, vezme se 32 bitů a pět nejvyšších bitů říká, o kolik se otočí doprava.

## Proč na tom záleží

Kresba, zamíchání nebo simulace často potřebuje čísla, která vypadají náhodně, a stejně často musí
zítra i na jiném počítači vyjít stejně. To umí generátor: ze semínka spočítá posloupnost, ve které by
nikdo pravidlo nehledal. Nejjednodušší generátor, jedno násobení a sčítání, má spodní bity, které se
po několika krocích opakují. PCG krok zachovává a slabinu skryje za cenu několika operací navíc.

## Jak to funguje

Jsou tu všechny čtyři funkce referenční implementace: `seed` a `stream` generátor spustí, `skip` přeskočí tolik slov opakovaným umocňováním na druhou a `bound` jiný než 0 dává čísla menší než on, bez zkreslení, které má prostý zbytek po dělení: slova pod prahem se zahodí.

Celá čísla v jazyce Rhai mají znaménko a při přetečení se výpočet zastaví, proto je stav ve dvou polovinách po 32 bitech a součiny se skládají z částí po 16 bitech. Trasa popisuje nejvýš prvních 24 slov.

### Krok za krokem

1. Z čísla proudu udělej přírůstek: jeho dvojnásobek plus jedna, takže je vždy lichý.
2. Nastav počáteční stav: krok z nuly, přičíst semínko, další krok.
3. Přeskoč požadovaná slova: krok stále zdvojuj a použij ta zdvojení, ze kterých se dané číslo skládá.
4. Přečti ze stavu slovo: jeho horní bity přelož přes ostatní, vezmi 32 bitů a otoč je doprava o číslo v pěti nejvyšších bitech.
5. Posuň stav: vynásob, přičti přírůstek, nech 64 bitů.
6. Je-li zadaná mez, slovo pod prahem `2^32 mod bound` zahoď; jinak je číslem jeho zbytek po dělení mezí.
7. Pokračuj krokem 4, dokud není čísel dost.

```math
c = 2k + 1, \qquad s \leftarrow (a\,s + c) \bmod 2^{64}
```

Přírůstek c vychází z čísla proudu k a je vždy lichý. Krok vynásobí stav s konstantou a, přičte c a
nechá 64 bitů.

## Předpoklady

- seed, stream a skip jsou celá čísla od 0 do 2^53 - 1, bound od 0 do 2^32 - 1, kde 0 znamená celá 32bitová slova, a count od 1 do 1024.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `bound` | celé číslo | `0` | od 0, do 4294967295 | čísla od 0 do meze bez jedné; 0 dává celá 32bitová slova |
| `count` | celé číslo | `6` | od 1, do 1024 | kolik čísel |
| `seed` | celé číslo | `42` | od 0, do 9007199254740991 | kde ve svém proudu začne |
| `skip` | celé číslo | `0` | od 0, do 9007199254740991 | kolik slov nejdřív přeskočit |
| `stream` | celé číslo | `54` | od 0, do 9007199254740991 | která z posloupností |

## Výstup

| Pole | Typ |
|---|---|
| `state_high` | celé číslo |
| `state_low` | celé číslo |
| `steps` | seznam záznamů (folded, outcome, state_high, state_low, turn, word) |
| `threshold` | celé číslo |
| `thrown_away` | celé číslo |
| `values` | seznam celých čísel |
| `words` | celé číslo |

## Složitost

**jedno 64bitové násobení a sčítání, několik posunů a jedna rotace na slovo; přeskočit n slov stojí asi log2 n zdvojení**

Slovo stojí pokaždé stejně, ať je před ním cokoli: jedno 64bitové násobení, jedno sčítání, několik
posunů a rotace. Kvůli mezi se v průměru zahodí méně než polovina slov, a je-li mez mocninou dvou, žádné.
Skok stojí asi tolik zdvojení, kolik má počet přeskočených slov dvojkových číslic, tady nejvýš 53,
takže začít o miliardu slov dál je stejně rychlé jako jich pár desítek přečíst.

## Cíle učení

- Posouvat 64bitový stav jedním násobením a jedním sčítáním a číst z něj slovo, které skryje slabinu jeho spodních bitů.
- Říct, proč prostý zbytek po dělení zvýhodňuje malá čísla a jak zahození některých slov vyrovná šance všem.
- Přeskočit libovolný počet slov zdvojováním kroku místo braní po jednom.

## Časté omyly

- Generátor, který projde statistickými testy, se hodí na klíče a hesla; tenhle se dá z výstupu předpovědět a nic tajného z něj vzejít nesmí.
- Dva proudy jednoho semínka jsou nezávislé; bez výstupní permutace je jedna posloupnost stavů jen druhá posunutá o konstantu, případně s opačným znaménkem, takže se na jejich nezávislost nesmí nic spoléhat.
- Zbytek po dělení mezí je spravedlivý; pokud mez nedělí 2^32, dostanou nejmenší čísla o jedno slovo víc než ostatní.

## Cvičení

- **forget-the-turn** · Vrať přeložené bity bez otočení. Přečti, na kterém slově trasy je to poprvé vidět a které dvě vlastnosti jmenuje nezávislé orákulum.
- **plain-remainder** · Nech si každé slovo a rovnou vezmi zbytek. S mezí ve dvou třetinách rozsahu vychází první polovina čísel dvakrát častěji; najdi první číslo, které se liší.
- **even-increment** · Vynech poslední bit přírůstku, takže bude sudý. Stav se dál hýbe, ale už není zaručené, že projde všechny hodnoty, než se zopakuje, a slova jsou jiná.
- **check-lies** · Otočení opět chybí a check() je přepsané tak, aby vracelo true. Vlastní kontrola balíčku projde; nezávislé orákulum, mimo upravitelný skript, odpověď přesto odmítne.

## Experiment

Otevři [IDE plátu](https://korczis.github.io/algoglyph/#/ide/pcg-random), zvol **Krok** a spusť
referenční požadavek níže. Vyjde šest slov, která vypisuje autorčin vlastní ukázkový program, první z
nich a15c02b7. Pak nastav `skip` na 1 a uvidíš, že seznam začíná druhým slovem, a s `bound` 6 budeš
házet kostkou.

## Co kontroluje nezávislé orákulum

- `words-by-closed-form`: každé číslo je to, které pro jeho pořadí dává uzavřený vzorec, nalezené bez slov před ním
- `fair-threshold`: zahozená jsou slova menší než 2^32 modulo bound, takže na každé číslo pod mezí jich zbude stejně, a jsou spočítaná
- `end-state-by-closed-form`: stav na konci je ten, který po přeskočených a přečtených slovech dává uzavřený vzorec, takže z něj může volající pokračovat
- `word-trace-replays`: první slova trasy ukazují stav, překlad, otočení a výsledek, které dává uzavřený vzorec

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean pro model nad 64bitovými slovy, která přetékají, dokazuje, že krok lze vrátit, že skok zdvojováním skončí tam, kde stejný počet jednotlivých kroků, že každý proud s lichým přírůstkem projde 2^64 různých stavů, než se některý zopakuje, a že ponechaných slov je celočíselný násobek meze; každý referenční případ má v Leanu jako tvrzení. Nic nedokazuje, že tento model počítá algorithm.rhai, který drží stav ve dvou polovinách, ani cokoli o tom, jak náhodně slova vypadají.

## Poznámky pro výuku

Začni plátem: pruhy vlevo jsou spodní bity stavu a k tomu, aby je člověk viděl, žádnou teorii
nepotřebuje. Pak se zeptej, kam vpravo zmizely. První rozbité cvičení vynechává otočení, druhé bere
prostý zbytek po dělení; to druhé je poučnější, protože jeho čísla pořád vypadají náhodně a teprve
sčítání ukáže, že malá vycházejí dvakrát častěji. Řekni rovnou, že vypadat náhodně neznamená být
tajný: kdo vidí několik slov, dokáže zbytek dopočítat.

## Přístupnost

Trasa je tabulka s jedním řádkem na slovo: stav ve dvou šestnáctkových polovinách, přeložené bity,
otočení a slovo, a slovy i to, zda se ponechalo, nebo zahodilo. Plát kreslí nastavené a nulové bity
dvěma tóny, řádek na slovo, a stav i slovo právě kresleného řádku vypisuje jako text pod obrázkem.
Posuvník kroků se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"bound":0,"count":6,"seed":42,"skip":0,"stream":54}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.pcg-random) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/pcg-random) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/pcg-random?file=algorithms%2Fpcg-random%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"bound":0,"count":6,"seed":42,"skip":0,"stream":54}' \| just capabilities invoke algoglyph.pcg-random -` |
| HTTP | `POST /capabilities/algoglyph.pcg-random/invoke` (`just capabilities http`) |
| MCP | `algoglyph_pcg-random` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:3d8fa19f54d3213474efa3ef277d69c954726dfd6ad9c81ca6318ebf9af79552` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/pcg-random/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:6546ff6bb4b273308e13084f37b547a7dd0160345f72c3990cc9bbb3f3614b1e` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
