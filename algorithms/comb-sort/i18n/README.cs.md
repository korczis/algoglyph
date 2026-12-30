---
# Derived by `node scripts/i18n.mjs --write` from algorithms/comb-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/comb-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: comb-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Hřebenové řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/comb-sort?file=algorithms%2Fcomb-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů bublinkovými průchody přes klíče vzdálené o mezeru: mezera začíná na n a před každým průchodem se zmenší na ⌊10g/13⌋ (faktor zmenšení 1,3), a jakmile je 1, průchody pokračují, dokud některý nic nevymění.

## Proč na tom záleží

Hřebenové řazení si od bublinkového řazení bere porovnání a výměnu, ale začíná s klíči daleko od sebe. První průchod porovná klíče vzdálené o mezeru zhruba n/1,3 a mezera se před každým průchodem zmenší faktorem 1,3, takže malé klíče u konce skočí dopředu brzy, místo aby se plazily o jedno místo za průchod. Když mezera dojde k 1, průchody jsou obyčejné bublinkové a opakují se, dokud některý nic nevymění. Ukazuje, jak velkou část ceny jednoduchého řazení tvoří klíče, které mají daleko, a proč ji dobře zvolená posloupnost mezer z velké části odstraní; samotný faktor 1,3 je empirická volba.

## Jak to funguje

`gaps` uvádí mezeru každého průchodu v pořadí. Každý průchod s mezerou g udělá n − g srovnání; výměna jsou dva zápisy do pole. Rané velké mezery rychle posunou malé klíče u konce („želvy“) dopředu, což obyčejné bublinkové řazení dělá o jedno místo za průchod. Dlouhé výměny dělají řazení nestabilním.

Každý řádek `steps` je jeden průchod: jeho mezera, jeho srovnání, kterých je n − mezera, a jeho výměny. Součty řádků jsou celkové počty a poslední řádek je první průchod s mezerou 1, který nic nevymění.

### Krok za krokem

1. Začni s mezerou rovnou n.
2. Zmenši mezeru na ⌊10g/13⌋, nikdy však pod 1.
3. Porovnej každý klíč s klíčem o mezeru dál a vyměň je, když je první větší (dva zápisy do pole).
4. Je-li mezera větší než 1, vrať se ke kroku 2.
5. S mezerou 1 opakuj průchod, dokud některý nic nevymění; pak skonči.

```math
g \leftarrow \max \left( 1, \left\lfloor \frac{10g}{13} \right\rfloor \right)
```

Mezera g se zmenší na deset třináctin, zaokrouhleno dolů, nikdy však pod 1.

## Předpoklady

- keys je seznam nejvýše 512 celých čísel, tedy deklarovaná mez balíčku.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `keys` | seznam celých čísel | `[29, 10, 14, 37, … 12 položek]` | nejvýše 512 položek | celočíselné klíče k seřazení v pořadí, v jakém přišly |

## Výstup

| Pole | Typ |
|---|---|
| `comparisons` | celé číslo |
| `exchanges` | celé číslo |
| `gaps` | seznam celých čísel |
| `n` | celé číslo |
| `passes` | celé číslo |
| `sorted` | seznam celých čísel |
| `steps` | seznam záznamů (comparisons, exchanges, gap, step) |
| `writes` | celé číslo |

## Složitost

**n log n v nejlepším případě, průměrný neznámý, n² v nejhorším; dodatečná paměť 1**

Mez počítá srovnání a zápisy do pole. Průchod s mezerou g porovná n − g dvojic vzdálených o g, takže srovnání je součet n − g přes prošlé mezery. Mezery až po první 1 vyplývají jen z n, takže seřazený vstup stojí právě jeden průchod na mezeru a žádný zápis: 16 klíčů projde s mezerami 12, 9, 6, 4, 3, 2 a 1. Na datech závisí jen počet průchodů navíc s mezerou 1. Výměny přes mezeru přeskakují klíče mezi sebou, takže řazení je nestabilní a zápisy nejsou svázané s inverzemi.

## Cíle učení

- Sleduj, jak dlouhé výměny přes širokou mezeru ustupují krátkým, jak se mezera zmenšuje faktorem 1,3.
- Napočítej na Already sorted jeden průchod s n − g srovnáními pro každou mezeru g a žádný zápis.
- Spočítej průchody v údaji Phase, jeden na mezeru, a průchody navíc s mezerou 1, které potřebuje závěrečná bublinková fáze.

## Časté omyly

- Faktor zmenšení 1,3 je analyticky odvozené optimum; je to běžná empirická volba.

## Cvičení

- **predict-the-gaps** · Než to spustíš na šestnácti klíčích, napiš si mezery: začni na 16 a ber ⌊10g/13⌋, dokud nedojdeš k 1. Pak to spusť a porovnej s mezerou každého řádku stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **shrink-by-1-2** · Nech mezeru zmenšovat faktorem 1,2 místo 1,3. Výstup je stále seřazený; spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/comb-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý průchod: jeho mezeru, jeho srovnání a jeho výměny. Potom seznam nejdřív seřaď a spusť znovu: jeden průchod na mezeru, žádná výměna.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `comb-gaps-shrink-by-13-tenths`: mezery jsou posloupnost zmenšování n -> floor(10g / 13), nejméně 1, a pak mezera 1, dokud průchod nic nevymění
- `comb-comparisons-are-n-minus-gap`: srovnání je n - g sečteno přes všechny průchody
- `comb-exchanges-replay`: výměn je tolik, kolik jich průchody udělají při přehrání na vstupu
- `comb-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `comb-rows-consistent`: jeden typovaný řádek na průchod, každý přehraný na vstupu: jeho mezera, jeho n - mezera srovnání a jeho výměny; poslední je první klidný průchod s mezerou 1; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní model hřebenového řazení, průchody s mezerou a pak bublinkové průchody, dokud některý nic nevymění, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho mezery a počty srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky napsat posloupnost mezer jejich seznamu dřív, než ho spustí, od n s ⌊10g/13⌋ v každém kroku, a předpovědět srovnání jako součet n − g; stopa ověří obojí. Pokažené cvičení, které zmenšuje mezeru faktorem 1,2, seznam stále seřadí, a nezávislé orákulum ho odmítne podle jeho mezer, které jsou součástí smlouvy. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na průchod: pásmo nad klíči, které začínají porovnanou dvojici, světle jantarové, když průchod vyměňoval, a šedé, když byl klidný, se zelenou značkou širokou jako mezera. Nic není řečeno jen barvou: popisek pod obrázkem uvádí číslo průchodu, jeho mezeru, srovnání a výměny slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat průchod po průchodu. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.comb-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/comb-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/comb-sort?file=algorithms%2Fcomb-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.comb-sort -` |
| HTTP | `POST /capabilities/algoglyph.comb-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_comb-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:27eb978021fa7f34cd0ee718c22dc1e52c5207bd6ddd1a2891165d463e32f15d` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/comb-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:9e50ff7479ea035bf42d73bbc0b2c72a979aebc8b31ef8aa1535898e29e68817` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
