---
schema: algoglyph.i18n/v1
id: elliptic-filter
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:257dece9c9b703c1"
  summary: "sha256:60f535c521e5852a"
  explanation: "sha256:344617c3551343b0"
  complexity: "sha256:d0a8909ff86450e0"
  exercise.zeros-moved: "sha256:d52344cc95f1d23e"
  exercise.check-lies: "sha256:fa7161a4f7d7ecc0"
  precondition.samples-between-two-bounds: "sha256:7fff32545446db69"
  precondition.passband-edge-in-range: "sha256:df7a80ce716d0638"
  precondition.ripple-and-loss: "sha256:a0e2a00fad3e0747"
  precondition.one-to-eight-elliptic-poles: "sha256:c46fae3ea206b904"
  property.narrowest-gap: "sha256:756ad181ee2db87f"
  property.zeros-and-poles-of-cd: "sha256:28bbd74d16df6e19"
  property.signal-obeys-the-elliptic-filter: "sha256:37f1da93d132b700"
  formal.scope: "sha256:da8930843c180f90"
  param.cutoff: "sha256:7af2a900cb94c502"
  param.highpass: "sha256:859ed7653256f8ee"
  param.loss: "sha256:0dab5222d5d8002f"
  param.order: "sha256:9d6cbaab53c318cc"
  param.ripple: "sha256:7694216c4c630970"
  param.sample_rate: "sha256:ef63bdf555e43d96"
  param.samples: "sha256:640aec9c6ae7bd69"
  motivation: "sha256:be8a2e7be8cf0c2f"
  steps: "sha256:8d4689ffc3ae21e5"
  complexity-interpretation: "sha256:88d936743b5a1b3d"
  experiment: "sha256:63566d8d355241c3"
  teaching: "sha256:a7891c3a04492d56"
  accessibility: "sha256:60a1ccc49a904f31"
  objective.zero-on-the-circle: "sha256:56e746374cbd4231"
  objective.three-fix-the-fourth: "sha256:4c225ca2e5c32b2d"
  objective.elliptic-or-gentler: "sha256:5e8e9271ea07f94c"
  misconception.keeps-falling: "sha256:c3d15affd9bfdf38"
  misconception.stop-at-the-edge: "sha256:90fe9eca8c93ede2"
  misconception.loss-is-free: "sha256:88b12da64ee834cf"
---

## title

Eliptický filtr

## summary

Dolní nebo horní propust, která se vlní na obou stranách svého okraje, a má proto nejužší mezeru mezi tím, co projde, a tím, co ne.

## explanation

V pásmu se zesílení vlní mezi jedničkou a hodnotou o `ripple` decibelů nižší; od místa `stop` dál se vlní mezi ničím a hodnotou o `loss` decibelů nižší. Žádný filtr se stejným počtem pólů se z jednoho do druhého nedostane rychleji. Zesílení na frekvenci w, je-li okraj pásma 1, je 1/√(1 + e²·R(w)²), kde R je podíl dvou mnohočlenů a e² = 10^(`ripple`/10) − 1. R se v pásmu houpe mezi −1 a 1 a za ním, obrácené, ještě jednou. Jeho nuly a póly jsou hodnoty Jacobiho eliptických funkcí, nalezené Landenovými kroky, které z nich za několik kroků udělají siny. `selectivity` je okraj pásma dělený začátkem nepropustného pásma, jak je ohýbá bilineární transformace; `stop` je ten začátek v hertzech. Každá zrcadlená dvojice pólů tvoří sekci druhého řádu s dvojicí nul na jednotkové kružnici a z lichého řádu (`order`) zbude sekce prvního řádu. `sections` drží koeficienty, a0 už vydělené, nejtlumenější první. `steps` drží pro každý vzorek hodnotu za první sekcí a za poslední.

## complexity

O(n · řád) pro n vzorků, pět násobení na každou sekci o dvou pólech

## exercise.zeros-moved

Sejmi nuly z jejich míst tím, že sekce bude sčítat tam, kde odečítá, spusť to a přečti, které vlastnosti nezávislé orákulum jmenuje.

## exercise.check-lies

První uchované číslo vynechané ze součtu druhého a check() přepsaný tak, aby vracel true. Vlastní kontrola balíčku projde; nezávislé orákulum mimo upravitelný skript ho přesto odmítne.

## precondition.samples-between-two-bounds

samples je 1 až 1024 čísel v rozsahu ±1e6 a highpass je true nebo false.

## precondition.passband-edge-in-range

sample_rate je od 1 do 1e7 a cutoff od 0,001 do 0,499 z něj.

## precondition.ripple-and-loss

ripple je číslo od 0,01 do 6 a loss číslo od 20 do 120.

## precondition.one-to-eight-elliptic-poles

order je celé číslo od 1 do 8.

## property.narrowest-gap

nepropustné pásmo začíná tam, kde to řád, zvlnění a útlum dovolí, a ne dřív

## property.zeros-and-poles-of-cd

součin sekcí dá mnohočleny nul a pólů, nejtlumenější sekce je první

## property.signal-obeys-the-elliptic-filter

hodnoty splňují jedinou rovnici celého filtru a first rovnici první sekce

## formal.scope

Lean dokazuje pro vlastní model nad libovolným komutativním okruhem, že podíl třetího řádu má na okraji pásma nahoře i dole týž čtverec, že čtverec jeho dolní části převyšuje čtverec horní o (1 - w²)(w² - s²)², takže v pásmu žádná vlna nepřekročí jedničku, že jeho hodnoty na frekvenci a na jejím obrazu za mezerou dají v součinu stále totéž číslo, takže nepropustné pásmo je obrácené propustné, že čtverce velikostí obou jmenovatelů třetího řádu se vynásobí na vážený součet čtverců jeho částí, že tón na nule na jednotkové kružnici opustí horní část své sekce jako nic, že transponovaný tvar dává totéž co rovnice a splňuje ji jen výstup, že výstup váženého součtu je vážený součet výstupů a že filtry prvního a třetího řádu v referenčních případech dají přesně uvedené zlomky. Nic nedokazuje podíl jiného řádu, to, že užší mezeru nemá žádný filtr, stabilitu sekce, cokoli o zaokrouhlování ani to, že skript v Rhai počítá tento model.

## param.samples

signál, 1 až 1024 hodnot v rozsahu ±1e6

## param.sample_rate

vzorků za sekundu, 1 až 1e7

## param.cutoff

okraj pásma, kde zesílení opouští zvlnění, od 0,001 do 0,499 vzorkovací frekvence

## param.order

počet pólů, 1 až 8

## param.ripple

o kolik smí zesílení v pásmu poklesnout, 0,01 až 6

## param.loss

jak hluboko musí být všechno v nepropustném pásmu, 20 až 120

## param.highpass

true nechá to, co leží nad okrajem, false to, co pod ním

## motivation

Pásmo kmitočtů se prodává po hertzech a mezera mezi dvěma kanály nenese nic. Nejužší mezeru potřebuje filtr,
který nechá své zesílení vlnit po obou jejích stranách. To je tenhle.

## steps

1. Převeď `ripple` a `loss` na jedno malé číslo: jak se k sobě mají obě hloubky.
2. Z jeho nomu vezmi odmocninu stupně `order`: to je nom `selectivity`, a mezera je tím známá.
3. Sejdi po Landenových krocích dolů, vezmi tam, kde je všechno sinus, příslušný díl a vyjdi zase nahoru: máš
   nuly a osamělý pól.
4. Pro každou zrcadlenou dvojici udělej sekci se dvěma póly a dvěma nulami; z lichého řádu zbude jedna s jediným pólem.
5. Pošli každý vzorek všemi sekcemi; každá si pro další vzorek nechá dvě čísla.

## complexity-interpretation

Stojí totéž co každý řetěz sekcí, pět násobení na sekci a vzorek. Nuly nestojí nic navíc, místo na ně má každá
sekce; jen se tu využije. Eliptické funkce jsou potřeba jednou, při návrhu.

## experiment

Otevři [IDE této stránky](https://korczis.github.io/algoglyph/#/ide/elliptic-filter) a spusť požadavek níže.
`stop` říká, kde je dosaženo padesáti decibelů. Zvyšuj `order` po jedné a sleduj, jak se `stop` blíží k okraji
6000, nebo nastav `loss` na 100 a sleduj, jak se vzdaluje.

```json input
{"samples":[1,1,1,1,1,1,1,1,1,1,1,1],"sample_rate":48000,"cutoff":6000,"order":3,"ripple":1,"loss":50,"highpass":false}
```

## teaching

Nakreslete zesílení Čebyševova filtru a zeptejte se, k čemu je devadesát decibelů daleko od okraje. Pak je
vyměňte. Soubor v Leanu dokazuje větou `band_turned_over`, že vlny za mezerou jsou vlny pásma viděné z druhé
strany. První rozbité cvičení sejme nuly z jejich míst.

## accessibility

IDE ukazuje průběh jako tabulku, jeden řádek na vzorek s hodnotou za první sekcí a za poslední, a sekce jako
tabulku koeficientů. Obrázek má pro každou z obou hodnot pojmenovaný pruh, takže nic nezávisí na barvě. Posuvník
kroků prochází vzorky šipkami.

## objective.zero-on-the-circle

Vysvětlit, co nula na jednotkové kružnici udělá s tónem a proč za ní zesílení zase stoupne.

## objective.three-fix-the-fourth

Dát do souvislosti řád, zvlnění, útlum a šířku mezery; kterékoli tři určují čtvrté.

## objective.elliptic-or-gentler

Vybrat mezi tímto filtrem a mírnějším, když záleží na tvaru vlny.

## misconception.keeps-falling

Za okrajem zesílení neklesá pořád; znovu a znovu se vrací ke stejnému útlumu.

## misconception.stop-at-the-edge

Nepropustné pásmo nezačíná na okraji; mezi nimi leží mezera, ve které není slíbeno nic.

## misconception.loss-is-free

Větší útlum není zadarmo; při stejném řádu se platí širší mezerou.
