---
# Derived by `node scripts/i18n.mjs --write` from algorithms/gnome-sort (i18n/*.md, algorithm.rhai, contract.json), algorithms/gnome-sort/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: gnome-sort
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.5)"
---

# Trpasličí řazení

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/gnome-sort?file=algorithms%2Fgnome-sort%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.5); zatím jej nezkontroloval žádný člověk.

Seřadí seznam celočíselných klíčů jedinou pozicí, která jde dopředu, dokud jsou její dva sousedé v pořadí, a po výměně dvojice v nesprávném pořadí ustoupí o krok zpět: řazení vkládáním pomocí výměn sousedů, bez vnořeného cyklu.

## Proč na tom záleží

Trpasličí řazení řadí jedinou pozicí a bez vnořeného cyklu: jdi dopředu, dokud jsou dva klíče kolem tebe v pořadí, a když nejsou, prohoď je a ustup o krok. Je to řazení vkládáním provedené výměnami sousedů, a proto lze jeho práci přečíst ze samotného vstupu. Každý příchozí klíč se přenese zpět přesně přes větší klíče před ním, jednou výměnou za každý, a chůze pak za každý krok zpět zaplatí jedno srovnání, aby se vrátila, kde byla. Je to malá lekce o tom, jak se může změnit stavba cyklu, zatímco práce zůstane stejná.

## Jak to funguje

Každá výměna odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí; každá výměna navíc stojí krok zpět, který chůze splatí jedním srovnáním, takže srovnání leží mezi dvojnásobkem inverzí a dvojnásobkem inverzí plus n − 1. Posune se jen ostře větší levý klíč: řazení je stabilní.

Každý řádek `steps` je jeden klíč, od druhého dál, přenesený zpět: pozice, na které začal, pozice, kde se zastavil, jeho výměny a srovnání jeho chůze zpět a znovu dopředu, dokud chůze poprvé nepřejde jeho začátek. Součty řádků jsou celkové počty.

### Krok za krokem

1. Začni na pozici 0, kde vlevo nic není: jdi dopředu.
2. Porovnej klíč na pozici s jeho levým sousedem.
3. Jsou-li v pořadí (levý klíč není větší), jdi dopředu.
4. Jinak je vyměň (dva zápisy do pole) a ustup o jedno místo zpět.
5. Skonči, když pozice přejde za poslední klíč.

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
| `steps` | seznam záznamů (comparisons, exchanges, from, key, step, to) |
| `writes` | celé číslo |

## Složitost

**n v nejlepším případě, n² v průměrném a nejhorším; dodatečná paměť 1**

Mez počítá srovnání a zápisy do pole. Každá výměna odstraní jednu inverzi, takže výměn je tolik, kolik má vstup inverzí, a zápisů dvojnásobek: žádný na seřazeném vstupu, n(n − 1) na obráceném. Klíč přenesený zpět přes e větších klíčů stojí e srovnání na cestě zpět a e + 1 na cestě znovu dopředu, o jedno méně, když dojde na pozici 0, odkud je krok dopředu zadarmo. Srovnání je tedy dvojnásobek inverzí plus n − 1, o jedno méně za každý klíč menší než všechny klíče před ním: n − 1 na seřazeném vstupu a n(n − 1) na obráceném.

## Cíle učení

- Čti Array writes jako dvojnásobek inverzí: každá výměna sousedů odstraní právě jednu.
- Napočítej srovnání mezi dvojnásobkem inverzí a dvojnásobkem inverzí plus n − 1; ta navíc pocházejí z chůze dopředu přes už viděné klíče.
- Porovnej s řazením vkládáním na Nearly sorted a uvidíš cenu výměn místo posunů.

## Časté omyly

- Trpasličí řazení je samostatná metoda; odstraňuje tytéž inverze jako řazení vkládáním, každou jednou výměnou.

## Cvičení

- **predict-the-walk** · Než to spustíš, spočítej u posledního klíče, kolik větších klíčů stojí před ním; předpověz, kde se zastaví, a srovnání jeho chůze zpět a znovu dopředu. Pak to spusť a přečti poslední řádek stopy.
- **lose-the-key** · Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.
- **restart-from-the-left** · Nech chůzi po každé výměně začít znovu zleva místo kroku zpět. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.
- **check-lies** · Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## Experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/gnome-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý klíč: kde začal, kde se zastavil, jeho výměny a srovnání jeho chůze. Potom spusť `[5, 4, 3]` a sleduj, jak oba klíče dojdou až na pozici 0.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## Co kontroluje nezávislé orákulum

- `sorted-is-ascending`: seřazený seznam je vzestupný
- `sorted-is-permutation`: seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup
- `agrees-with-reference-sort`: shoduje se s referenčním seřazením vstupu
- `gnome-exchanges-are-inversions`: počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu
- `gnome-writes-are-two-per-exchange`: zápisy do pole jsou dva na každou výměnu
- `gnome-comparisons-from-inversions`: srovnání je dvojnásobek inverzí plus n - 1, o jedno méně za každý klíč, který se přenese až na pozici 0
- `gnome-rows-consistent`: jeden typovaný řádek na každý klíč od druhého dál, v pořadí: kde začal, kde ho podle tabulky inverzí chůze zastaví, jeho výměny a srovnání jeho chůze; součty řádků jsou celkové počty

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje, že jeho vlastní seznamový model trpasličího řazení, ve kterém se každý klíč ponoří mezi seřazené klíče před ním, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty kroků chůze, srovnání, výměn a zápisů.

## Poznámky pro výuku

Nech žáky napsat pod každý klíč, kolik větších klíčů stojí před ním, a z tohoto čísla předpovědět, kde se klíč zastaví a kolik stojí jeho chůze, dřív než cokoli spustí. Pokažené cvičení, které po každé výměně začne chůzi znovu zleva, seznam stále seřadí; nezávislé orákulum ho odmítne, protože srovnání už z inverzí nevyplývají. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## Přístupnost

Obrázek kreslí jeden řádek na klíč: šedé pásmo nad klíči, které chůze už prošla, tmavší jantarové pásmo nad cestou, po které se klíč přenesl zpět, a zelenou značku tam, kde se zastavil. Nic není řečeno jen barvou: popisek pod obrázkem uvádí klíč, kde začal, kde se zastavil, jeho výměny a srovnání slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat klíč po klíči. Posuvník Step se ovládá šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.gnome-sort) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/gnome-sort) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/gnome-sort?file=algorithms%2Fgnome-sort%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}' \| just capabilities invoke algoglyph.gnome-sort -` |
| HTTP | `POST /capabilities/algoglyph.gnome-sort/invoke` (`just capabilities http`) |
| MCP | `algoglyph_gnome-sort` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:a1a1e9aa781c5599a768654607196d3e42ef018a61f5b5b437bab1e99c9dbce3` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/gnome-sort/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:2c9400cf1b8a1896f4d1c22930c761165566a9a8b8d4c5df5bbcdbfbcab91618` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.5) |
