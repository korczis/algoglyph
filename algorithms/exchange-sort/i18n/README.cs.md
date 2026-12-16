---
# Derived by `node scripts/i18n.mjs --write` from algorithms/exchange-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/exchange-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: exchange-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Řazení výměnou

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/exchange-sort?file=algorithms%2Fexchange-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů tak, že porovná každou pozici s každou pozdější a obě vymění, kdykoli je pozdější klíč menší, takže po svém vnitřním cyklu drží každá pozice minimum klíčů od ní dál.

## Proč na tom záleží

Řazení výměnou je nejdoslovnější způsob, jak dát nejmenší klíč na začátek: porovnej první pozici s každou pozdější a prohoď je, kdykoli je pozdější klíč menší, pak totéž pro druhou pozici a tak dál. Každou dvojici porovná právě jednou, takže jeho srovnání nikdy nezávisí na vstupu, a vyměňuje mnohem víc, než potřebuje: každý nový nejmenší klíč nalezený během prohledání prohodí na místo, i když zůstane jen poslední z nich. Vedle řazení výběrem, které dělá stejná srovnání, ale pamatuje si minimum a vymění jednou, ukazuje, co ušetří zapamatovaná pozice.

## Jak to funguje

Každá dvojice pozic se porovná jednou: n(n − 1)/2 srovnání na každém vstupu. Výměna jsou dva zápisy do pole a zápisů nikdy není víc než dvojnásobek inverzí: žádný na seřazeném vstupu, n(n − 1) na obráceném. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jedna pozice zleva (poslední žádné prohledání nepotřebuje): její srovnání, výměny, které její prohledání provedlo (jedna za každý nový nejmenší klíč nalezený za ní), a klíč, se kterým skončí, nejmenší z klíčů od ní dál. Součty řádků jsou celkové počty.

### Krok za krokem

1. Vezmi pozici 0.
2. Porovnej klíč na ní postupně s každým pozdějším klíčem; kdykoli je pozdější klíč menší, oba vyměň (dva zápisy do pole), takže pozice vždy drží nejmenší dosud viděný klíč.
3. Po prohledání drží pozice nejmenší klíč od ní dál: přejdi na další pozici.
4. Skonči, když zbývá jediná pozice; drží největší klíč.

## Předpoklady

- keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 256 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `n` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, key, position, step) |
| `writes` | celé číslo |

## Složitost

**n² v každém případě; dodatečná paměť 1**

Mez počítá srovnání a zápisy do pole. Prohledání pozice i porovná n − 1 − i klíčů za ní, takže každý vstup stojí n(n − 1)/2 srovnání: 32 640 na mezi 256 klíčů. Prohledání vymění jednou za každý klíč, který je menší než všechny klíče, které pozice předtím držela, tedy za průběžná minima zbytku, takže seřazený vstup nevymění nic a obrácený vstup vymění každou dvojici, n(n − 1)/2 výměn a n(n − 1) zápisů. Dlouhá výměna může vytvořit inverze s klíči, přes které přeskočí, ale zápisů nikdy není víc než dvojnásobek inverzí vstupu.

## Cíle učení

- Napočítej n(n − 1)/2 srovnání na každém vstupu: na datech závisí jen zápisy.
- Sleduj, že Array writes zůstanou nejvýše na dvojnásobku inverzí, od žádného na Already sorted po n(n − 1) na Reversed.
- Porovnej s řazením výběrem, které dělá stejná srovnání s nejvýše jednou výměnou na pozici.

## Časté omyly

- Výměna vzdálené převrácené dvojice může zanechat víc inverzí než předtím; vytvoří některé s klíči mezi nimi, ale celkem vždy aspoň jednu odstraní.

## Cvičení

- **predict-the-exchanges** · Než to spustíš, projdi klíče za pozicí 0 a spočítej, kolikrát se objeví klíč menší než všechny před ním: tolik výměn udělá první prohledání. Pak to spusť a porovnej s prvním řádkem stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **exchange-equal-keys** · Nech prohledání vyměňovat i při stejných klíčích. Výstup je stále seřazený; spusť to na klíčích s opakováním a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/exchange-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každou pozici: její srovnání, její výměny a klíč, se kterým skončí. Potom spusť `[5, 3, 1]` a spočítej dvě výměny prvního prohledání, jednu kvůli trojce a jednu kvůli jedničce.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `exchange-comparisons-are-all-pairs`: srovnání je n(n - 1)/2 na každém vstupu: každá dvojice pozic se porovná jednou
- `exchange-exchanges-are-running-minima`: výměn je, sečteno přes všechny pozice, tolik, kolik nových nejmenších klíčů každé prohledání potká za svou pozicí
- `exchange-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `exchange-writes-within-twice-inversions`: zápisů do pole nikdy není víc než dvojnásobek inverzí vstupu
- `exchange-rows-consistent`: jeden typovaný řádek na každou pozici kromě poslední, v pořadí, přehraný otočením klíčů na pozicích rekordů: jeho srovnání, jeho výměny a nejmenší klíč, se kterým skončí; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model řazení výměnou, ve kterém každá pozice vezme minimum klíčů od ní dál, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky předpovědět výměny prohledání tak, že projdou zbytek seznamu a odškrtnou každý klíč, který je menší než všechny dříve odškrtnuté; stopa je ověří pozici po pozici. Pak porovnej celkové počty s řazením výběrem na stejném vstupu: stejná srovnání, mnohem víc výměn. Pokažené cvičení, které vyměňuje i stejné klíče, seznam stále seřadí, a přesto nezávislé orákulum odmítne počet výměn. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na pozici: šedé pásmo nad už zaplněnými pozicemi, světle jantarové pásmo nad zbytkem, který prohledání prošlo, a zelenou značku na pozici, kterou prohledání plní. Nic není řečeno jen barvou: popisek pod obrázkem uvádí pozici, její srovnání, její výměny a klíč, se kterým skončí, slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat pozici po pozici. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.exchange-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/exchange-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/exchange-sort?file=algorithms%2Fexchange-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.exchange-sort -` |
| HTTP | `POST /capabilities/algoglyph.exchange-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_exchange-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:f379fa57b2cd5899037058bef46fb16f7c3f4a725a835e1cf378668eb046c0f9` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/exchange-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:caf410d9d93933bb93b5c9f4a5fe2ef3a35789838b8c281639483d46bf628e75` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
