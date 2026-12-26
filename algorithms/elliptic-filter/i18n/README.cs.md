---
# Derived by `node scripts/i18n.mjs --write` from algorithms/elliptic-filter (i18n/*.md, algorithm.rhai, contract.json), algorithms/elliptic-filter/README.md and public/capabilities.json: edit the sources it names, never this file.
schema: algoglyph.i18n-doc/v1
id: elliptic-filter
locale: cs
review: draft
authored_by: "agent (Claude Opus 5.6)"
---

# Eliptický filtr

**Jazyk:** čeština · [English](README.en.md) · [na webu](https://korczis.github.io/algoglyph/#/ide/elliptic-filter?file=algorithms%2Felliptic-filter%2Fi18n%2FREADME.cs.md&lang=cs)

> **Koncept.** Napsal agent (Claude Opus 5.6); zatím jej nezkontroloval žádný člověk.

Dolní nebo horní propust, která se vlní na obou stranách svého okraje, a má proto nejužší mezeru mezi tím, co projde, a tím, co ne.

## Proč na tom záleží

Pásmo kmitočtů se prodává po hertzech a mezera mezi dvěma kanály nenese nic. Nejužší mezeru potřebuje filtr,
který nechá své zesílení vlnit po obou jejích stranách. To je tenhle.

## Jak to funguje

V pásmu se zesílení vlní mezi jedničkou a hodnotou o `ripple` decibelů nižší; od místa `stop` dál se vlní mezi ničím a hodnotou o `loss` decibelů nižší. Žádný filtr se stejným počtem pólů se z jednoho do druhého nedostane rychleji. Zesílení na frekvenci w, je-li okraj pásma 1, je 1/√(1 + e²·R(w)²), kde R je podíl dvou mnohočlenů a e² = 10^(`ripple`/10) − 1. R se v pásmu houpe mezi −1 a 1 a za ním, obrácené, ještě jednou. Jeho nuly a póly jsou hodnoty Jacobiho eliptických funkcí, nalezené Landenovými kroky, které z nich za několik kroků udělají siny. `selectivity` je okraj pásma dělený začátkem nepropustného pásma, jak je ohýbá bilineární transformace; `stop` je ten začátek v hertzech. Každá zrcadlená dvojice pólů tvoří sekci druhého řádu s dvojicí nul na jednotkové kružnici a z lichého řádu (`order`) zbude sekce prvního řádu. `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

### Krok za krokem

1. Převeď `ripple` a `loss` na jedno malé číslo: jak se k sobě mají obě hloubky.
2. Z jeho nomu vezmi odmocninu stupně `order`: to je nom `selectivity`, a mezera je tím známá.
3. Sejdi po Landenových krocích dolů, vezmi tam, kde je všechno sinus, příslušný díl a vyjdi zase nahoru: máš
   nuly a osamělý pól.
4. Pro každou zrcadlenou dvojici udělej sekci se dvěma póly a dvěma nulami; z lichého řádu zbude jedna s jediným pólem.
5. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

## Předpoklady

- samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.
- sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.
- ripple je číslo od 0,01 do 6 a loss číslo od 20 do 120.
- order je celé číslo od 1 do 8.

## Vstup

| Parametr | Typ | Výchozí hodnota | Rozsah | Význam |
|---|---|---|---|---|
| `cutoff` | číslo | `12000` | od 0.001, do 4990000 | okraj pásma, kde zesílení opouští zvlnění, od 0,001 do 0,499 vzorkovací frekvence |
| `highpass` | ano, nebo ne | `false` |  | true nechá to, co leží nad okrajem, false to, co pod ním |
| `loss` | číslo | `40` | od 20, do 120 | jak hluboko musí být všechno v nepropustném pásmu, 20 až 120 |
| `order` | celé číslo | `3` | od 1, do 8 | počet pólů, 1 až 8 |
| `ripple` | číslo | `0.5` | od 0.01, do 6 | o kolik smí zesílení v pásmu poklesnout, 0,01 až 6 |
| `sample_rate` | číslo | `48000` | od 1, do 10000000 | vzorků za sekundu, 1 až 1e7 |
| `samples` | seznam čísel | `[1, 1, 1, 1, … 8 položek]` | nejvýše 1024 položek | signál, 1 až 1024 hodnot v rozsahu ±1e6 |

## Výstup

| Pole | Typ |
|---|---|
| `sections` | seznam záznamů (a1, a2, b0, b1, b2) |
| `selectivity` | číslo |
| `steps` | seznam záznamů (first, n, value) |
| `stop` | číslo |

## Složitost

**O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech**

Stojí totéž co každý řetěz sekcí, pět násobení na sekci a vzorek. Nuly nestojí nic navíc, místo na ně má každá
sekce; jen se tu využije. Eliptické funkce jsou potřeba jednou, při návrhu.

## Cíle učení

- Vysvětlit, co nula na jednotkové kružnici udělá s tónem a proč za ní zesílení zase stoupne.
- Dát do souvislosti řád, zvlnění, útlum a šířku mezery; kterékoli tři určují čtvrté.
- Vybrat mezi tímto filtrem a mírnějším, když záleží na tvaru vlny.

## Časté omyly

- Za okrajem zesílení neklesá pořád; znovu a znovu se vrací ke stejnému útlumu.
- Nepropustné pásmo nezačíná na okraji; mezi nimi leží mezera, ve které není slíbeno nic.
- Větší útlum není zadarmo; při stejném řádu se platí širší mezerou.

## Cvičení

- **zeros-moved** · Sejmi nuly z jejich míst tím, že sekce bude sčítat tam, kde odečítá, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.
- **check-lies** · První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## Experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/elliptic-filter) a spusť požadavek níže.
`stop` říká, kde je dosaženo padesáti decibelů. Zvyšuj `order` po jedné a sleduj, jak se `stop` blíží k okraji
6000, nebo nastav `loss` na 100 a sleduj, jak se vzdaluje.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":6000,"order":3,"ripple":1,"loss":50,"highpass":false}
```

## Co kontroluje nezávislé orákulum

- `narrowest-gap`: nepropustné pásmo začíná tam, kde to řád, zvlnění a útlum dovolí, a ne dřív
- `zeros-and-poles-of-cd`: součin sekcí dá mnohočleny nul a pólů, nejtlumenější sekce je první
- `signal-obeys-the-elliptic-filter`: hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## Formální ověření

Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že podíl třetího řádu má na okraji pásma nahoře i dole týž čtverec, že čtverec jeho dolní části převyšuje čtverec horní o (1 - w²)(w² - s²)², takže v pásmu žádná vlna nepřekročí jedničku, že jeho hodnoty na frekvenci a na jejím obrazu za mezerou dají v součinu stále totéž číslo, takže nepropustné pásmo je obrácené propustné, že čtverce velikostí obou jmenovatelů třetího řádu se vynásobí na vážený součet čtverců jeho částí, že tón na nule na jednotkové kružnici opustí horní část své sekce jako nic, že transponovaný tvar dává totéž co rovnice a splňuje ji jen výstup, že výstup váženého součtu je vážený součet výstupů a že filtry prvního a třetího řádu v referenčních případech dají přesně uvedené zlomky. Nic nedokazuje podíl jiného řádu, to, že užší mezeru nemá žádný filtr, stabilitu sekce, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## Poznámky pro výuku

Nakreslete zesílení Čebyševova filtru a zeptejte se, k čemu je devadesát decibelů daleko od okraje. Pak je
vyměňte. Soubor v Leanu dokazuje větou `band_turned_over`, že vlny za mezerou jsou vlny pásma viděné z druhé
strany. První rozbité cvičení sejme nuly z jejich míst.

## Přístupnost

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů. Obrázek má pro každou z obou hodnot pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník
kroků prochází vzorky šipkami.

## Spuštění

Referenční požadavek, jak jej balíček spouští:

```json input
{"cutoff":12000,"highpass":false,"loss":40,"order":3,"ripple":0.5,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}
```

| Kde | Jak |
|---|---|
| Prohlížeč | [jeho Smart Cell](https://korczis.github.io/algoglyph/#/book/cell/algoglyph.elliptic-filter) · [jeho tabule](https://korczis.github.io/algoglyph/#/p/elliptic-filter) · [jeho kód, dokumentace a kontrakt](https://korczis.github.io/algoglyph/#/ide/elliptic-filter?file=algorithms%2Felliptic-filter%2Fi18n%2FREADME.cs.md&lang=cs) |
| CLI | `echo '{"cutoff":12000,"highpass":false,"loss":40,"order":3,"ripple":0.5,"sample_rate":48000,"samples":[1,1,1,1,0,0,0,0]}' \| just capabilities invoke algoglyph.elliptic-filter -` |
| HTTP | `POST /capabilities/algoglyph.elliptic-filter/invoke` (`just capabilities http`) |
| MCP | `algoglyph_elliptic-filter` (`algoglyph capabilities mcp`) |

## Verze a doklady

| Co | Stav |
|---|---|
| Kontrakt | verze 1, `sha256:39877edcf296e8268312f1c456072cc5e1a2c191dcb9ddcd158d0f5677113411` |
| Běhové prostředí (crate) | algoglyph-runtime 0.1.0 |
| Model v Leanu | `algorithms/elliptic-filter/algorithm.lean`: kompiluje se bez sorry, admit i axiomů; kontroluje `scripts/lean.mjs` |
| Testy | `test/contract.test.ts`, `test/contract-gate.test.ts` |
| Audit v prohlížeči | `scripts/lib/audit-contract.mjs` |
| Brána | `scripts/contract.mjs`, `scripts/i18n.mjs` |
| Balíček | `sha256:3f7c68ae03a132800da7bcadc0a65d166be15d7029fe6d6527cf982b1c3bb5e0` |
| Text tohoto dokumentu | Koncept: napsal agent (Claude Opus 5.6) |
