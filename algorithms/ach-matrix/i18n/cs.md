---
schema: algoglyph.i18n/v1
id: ach-matrix
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:8995b01c12ad053b"
  summary: "sha256:bd57685abcd6901a"
  explanation: "sha256:2eda7e6ea1721f8e"
  complexity: "sha256:c3c98084cb5f7a2b"
  exercise.count-what-fits: "sha256:d4dd75e288219779"
  exercise.ties-backwards: "sha256:f080ba785bd66b7a"
  exercise.check-lies: "sha256:41db9af8d7371574"
  precondition.rated-and-weighted-evidence: "sha256:e9076e65435f3109"
  property.scores-rebuilt-by-column: "sha256:750fc74cdeb24419"
  property.ranked-by-least-against: "sha256:2db4fd03105f51fe"
  property.evidence-spread-measured: "sha256:8a4ce5b39f8fe4c5"
  property.running-trace-replays: "sha256:2cbba022a43b4d2d"
  formal.scope: "sha256:fdc1cd6e3d1e4f24"
  param.cells: "sha256:44a76ae3490a9d4f"
  param.weights: "sha256:206a1a6cda565489"
  motivation: "sha256:182a8727d09eec1b"
  steps: "sha256:bfa5dfd08a75ef37"
  complexity-interpretation: "sha256:f8757cf809750617"
  experiment: "sha256:7101fc5e4c7a39ab"
  teaching: "sha256:204e6040456c7b9f"
  accessibility: "sha256:9d0f250003c72ada"
  objective.rank-by-contradiction: "sha256:5252ef8272998a4f"
  objective.no-diagnostic-value: "sha256:00d33fb1f12bbb29"
  objective.candidate-and-ties: "sha256:a2c28e6a416e6f47"
  misconception.most-support-wins: "sha256:3609920a1e94f038"
  misconception.every-item-helps: "sha256:b3cef3e30145ab7e"
  misconception.leader-is-the-truth: "sha256:16ac0b88ea0afc58"
---

## title

Analýza konkurenčních hypotéz

## summary

Seřadí soupeřící hypotézy podle váženého množství důkazů, které každé z nich odporují: každá buňka
hodnotí jeden důkaz vůči jedné hypotéze, hodnocení „neslučitelné“ se počítá proti ní a vede hypotéza,
proti které toho mluví nejméně.

## explanation

`cells[e][h]` je −2 (II, velmi neslučitelné), −1 (I), 0 (N, neutrální), 1 (C) nebo 2 (CC, velmi
slučitelné) a `weights[e]` věrohodnost a závažnost důkazu. I přičte jeho váhu k `inconsistency` dané
hypotézy, II dvojnásobek a N, C ani CC nepřičtou nic, takže důkaz, který sedí, se nikdy nepočítá ve
prospěch. Váhy jdou po 0,5, díky čemuž je každé skóre přesné a shoda zůstává shodou.

Hypotézy se číslují od 0 v pořadí sloupců. `ranking` je uvádí od nejméně po nejvíc zpochybněnou, stejná
skóre v pořadí sloupců; `place` je 1 plus počet hypotéz, kterým odporuje ostře méně, takže shodné
hypotézy sdílejí místo, a `least_contradicted` uvádí všechny, které sdílejí první. `lead` je skóre druhé
hypotézy minus skóre vedoucí. `diagnosticity` je nejvyšší hodnocení důkazu minus nejnižší: důkaz s nulou
hodnotí všechny hypotézy stejně, nedokáže je rozlišit a započítá se do `rated_alike`. Řádek r pole
`running` obsahuje skóre po prvních r důkazech. `steps` má jeden řádek na důkaz: jeho rozlišovací
hodnotu a to, kdo po něm vede a o kolik, z rovných vedoucích ten první.

## complexity

O(důkazy × hypotézy) na ohodnocení a seřazení

## motivation

Chybí platba: krádež, omyl, nebo zdržení v bance? Kdo má jedno vysvětlení rád, najde pro ně důkazy, a
většina z nich sedí i na ostatní. Richards Heuer, který v CIA učil analytiky, otázku obrátil: zapište
všechna vysvětlení, ohodnoťte vůči každému všechny důkazy a ponechte si to, proti kterému mluví nejméně.

## steps

1. Napište soupeřící hypotézy do záhlaví sloupců a důkazy do řádků.
2. Dejte každému důkazu váhu podle toho, jak je věrohodný a závažný.
3. Ohodnoťte každý důkaz vůči každé hypotéze, od velmi neslučitelného (II) po velmi slučitelný (CC).
4. U každé hypotézy sečtěte váhu každého I a dvojnásobek váhy každého II. Za ostatní nepřičítejte nic.
5. Seřaďte hypotézy od nejnižšího skóre. Stejná skóre sdílejí místo.
6. Hledejte důkazy, na kterých pořadí visí, a takové, které by vedoucí hypotézu vyvrátily.

```math
S_h = \sum_{e:\,\mathrm{I}} w_e + 2 \sum_{e:\,\mathrm{II}} w_e
```

Skóre S hypotézy h je součet vah w důkazů, které jsou vůči ní hodnoceny I, a dvojnásobek vah důkazů
hodnocených II.

## complexity-interpretation

Každá buňka se přečte jednou, takže práce odpovídá velikosti matice a seřadit tucet hypotéz proti tomu
nestojí nic. Drahá je lidská část: matice deseti důkazů a čtyř hypotéz žádá čtyřicet poctivých úsudků.

## experiment

Otevřete [IDE této tabule](https://korczis.github.io/algoglyph/#/ide/ach-matrix?lang=cs) a spusťte níže
uvedený požadavek. Hypotéza 1 má tři důkazy silně pro sebe a jeden proti a skončí poslední. Teď změňte
poslední řádek na `[-2,-2,-2]`: každé skóre stoupne o 2 a vedoucí zůstane, ale hypotéza 1 už své místo
sdílí, protože tento důkaz přestal kohokoli rozlišovat.

```json input
{"weights":[1,1,1,1],"cells":[[0,2,0],[0,2,0],[0,2,-1],[0,-2,0]]}
```

## teaching

Dejte třídě krátký případ, nechte každou skupinu hájit jedno vysvětlení a potom vyplňte společně jednu
matici. Poučné jsou řádky, kde se všechna hodnocení shodují: působí jako důkaz a nerozhodnou nic. První
rozbité cvičení počítá i důkazy ve prospěch a pořadí obrátí; druhé jen převrátí shody, na čemž záleží,
jakmile někdo čte první ze dvou rovných hypotéz jako vítěze.

## accessibility

Stopa je tabulka s jedním řádkem na důkaz: jeho rozlišovací hodnota, kdo po něm vede a s jakým náskokem.
Každá buňka tabule je tlačítko s hodnocením zapsaným jako II, I, N, C nebo CC, takže barva není nikdy
jediným znakem, a na všechny se dostanete klávesnicí.

## objective.rank-by-contradiction

Řadit soupeřící hypotézy podle váženého množství důkazů, které každé odporují, ne podle těch, které na ni
sedí.

## objective.no-diagnostic-value

Poznat v důkazu, který hodnotí všechny hypotézy stejně, důkaz bez rozlišovací hodnoty.

## objective.candidate-and-ties

Číst nejméně zpochybněnou hypotézu jako kandidáta k dalšímu ověření a stejná skóre hlásit jako shodu.

## misconception.most-support-wins

Vyhrává hypotéza, pro kterou mluví nejvíc důkazů; ty ale mohou sedět i na její soupeřky, takže se počítá
jen to, co hypotéze odporuje.

## misconception.every-item-helps

Každý důkaz pomůže; ten, který hodnotí všechny hypotézy stejně, však žádné místo nezmění, ať je sebevíc
věrohodný.

## misconception.leader-is-the-truth

Vedoucí hypotéza je pravda; je to však jen ta, které se zatím odporuje nejméně, a jediný chybějící nebo
zavádějící důkaz ji může vystřídat.

## exercise.count-what-fits

Nechte důkazy, které na hypotézu sedí, její skóre snižovat, výpočet spusťte a přečtěte si, které
vlastnosti nezávislé orákulum označí. Která hypotéza teď vede a co jí odporuje?

## exercise.ties-backwards

Nechte hypotézu předběhnout jiné se stejným skóre. Žádné skóre se nezmění; co teď pořadí tvrdí
o hypotézách, které nic nerozlišuje?

## exercise.check-lies

Znovu první rozbitý řádek, tentokrát s funkcí check() přepsanou tak, aby vracela true. Vlastní kontrola
balíčku projde; nezávislé orákulum, které stojí mimo upravitelný skript, výsledek přesto odmítne.

## precondition.rated-and-weighted-evidence

cells obsahuje 1 až 100 řádků stejné délky, 2 až 12, s celými čísly od −2 do 2 a weights jedno číslo na
řádek, 0,5 až 100 po 0,5.

## property.scores-rebuilt-by-column

skóre hypotézy je váha toho, co je proti ní hodnoceno I, a dvojnásobek váhy toho, co je hodnoceno II

## property.ranked-by-least-against

pořadí jde od nejméně zpochybněné, stejná skóre sdílejí místo a náskok je rozdíl k druhé hypotéze

## property.evidence-spread-measured

rozlišovací hodnota důkazu je rozpětí jeho hodnocení a důkazy s nulovou se počítají

## property.running-trace-replays

průběžná skóre odpovídají každému začátku řady důkazů a každý řádek uvádí, kdo podle nich vede a o kolik

## formal.scope

Lean dokazuje, že pořadí důkazů ani důkaz, který hodnotí všechny hypotézy stejně, žádné místo nezmění a
že důkaz, který hypotéze odporuje nejvíc, jí nikdy nepomůže, a pro každý referenční případ formuluje
skóre a pořadí; nic nedokazuje, že algorithm.rhai počítá právě tento model.

## param.weights

jedna váha na důkaz, věrohodnost × závažnost: 0,5 až 100 po 0,5

## param.cells

jeden řádek na důkaz, jedno hodnocení na hypotézu (2 až 12): −2 II, −1 I, 0 N, 1 C, 2 CC
