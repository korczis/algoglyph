---
schema: algoglyph.i18n/v1
id: gnome-sort
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.5)
  method: authored
  review: draft
translates:
  title: sha256:82a76886e4943094
  summary: sha256:9070c0f54001aab9
  explanation: sha256:b7a747bb8cba9d10
  complexity: sha256:49f918c0946a6265
  exercise.predict-the-walk: sha256:25c90a35c226931a
  exercise.lose-the-key: sha256:dab4d718984e4515
  exercise.restart-from-the-left: sha256:7342ae5a3345e1fd
  exercise.check-lies: sha256:f77cfdd0009f928d
  precondition.gnome-keys-are-integers-256: sha256:8d2c59b5abffa0d1
  property.sorted-is-ascending: sha256:1401c4f286ce7fba
  property.sorted-is-permutation: sha256:63826150195f652e
  property.agrees-with-reference-sort: sha256:e54611d5a9d5dcda
  property.gnome-exchanges-are-inversions: sha256:3c33f327f2425dc5
  property.gnome-writes-are-two-per-exchange: sha256:6b30953344556f18
  property.gnome-comparisons-from-inversions: sha256:ab1b5446542bbc60
  property.gnome-rows-consistent: sha256:955b717862716742
  formal.scope: sha256:ba617ed3f5ad00b3
  param.keys: sha256:4abfadfd09042b83
  motivation: sha256:5dfecc8bf997e96f
  steps: sha256:d2bc4545a8ac6929
  complexity-interpretation: sha256:caa71207d833bb96
  experiment: sha256:62b5d69f5ef7e5e0
  teaching: sha256:fb98f75a71883531
  accessibility: sha256:b03dac4feb90a171
  objective.writes-are-inversions: sha256:add46b8f38cb2bc3
  objective.comparisons-between: sha256:9e3f71636e9bccc9
  objective.versus-insertion: sha256:5adcd9baa541b5bf
  misconception.method-of-its-own: sha256:e091922eaa1e9d84
---

## title

Trpasličí řazení

## summary

Seřadí seznam celočíselných klíčů jedinou pozicí, která jde dopředu, dokud jsou její dva sousedé v pořadí, a po výměně dvojice v nesprávném pořadí ustoupí o krok zpět: řazení vkládáním pomocí výměn sousedů, bez vnořeného cyklu.

## explanation

Každá výměna odstraní jednu inverzi a stojí dva zápisy do pole, takže `writes` je dvojnásobek inverzí; každá výměna navíc stojí krok zpět, který chůze splatí jedním srovnáním, takže srovnání leží mezi dvojnásobkem inverzí a dvojnásobkem inverzí plus n − 1. Posune se jen ostře větší levý klíč: řazení je stabilní.

Každý řádek `steps` je jeden klíč, od druhého dál, přenesený zpět: pozice, na které začal, pozice, kde se zastavil, jeho výměny a srovnání jeho chůze zpět a znovu dopředu, dokud chůze poprvé nepřejde jeho začátek. Součty řádků jsou celkové počty.

## complexity

n v nejlepším případě, n² v průměrném a nejhorším; dodatečná paměť 1

## exercise.predict-the-walk

Než to spustíš, spočítej u posledního klíče, kolik větších klíčů stojí před ním; předpověz, kde se zastaví, a srovnání jeho chůze zpět a znovu dopředu. Pak to spusť a přečti poslední řádek stopy.

## exercise.lose-the-key

Pokaz výměnu tak, aby se vytlačený klíč ztratil a menší se zapsal dvakrát, spusť to a přečti, kterou vlastnost nezávislé orákulum jmenuje.

## exercise.restart-from-the-left

Nech chůzi po každé výměně začít znovu zleva místo kroku zpět. Výstup je stále seřazený; spusť to a přečti, které počty nezávislé orákulum odmítne.

## exercise.check-lies

Tatáž pokažená varianta, ale check() přepsané tak, aby vracelo true. Vlastní check balíčku projde; nezávislé orákulum mimo editovatelný skript ji přesto odmítne.

## precondition.gnome-keys-are-integers-256

keys je seznam nejvýše 256 celých čísel, tedy deklarovaná mez balíčku.

## property.sorted-is-ascending

seřazený seznam je vzestupný

## property.sorted-is-permutation

seřazený seznam obsahuje každý klíč tolikrát, kolikrát ho obsahuje vstup

## property.agrees-with-reference-sort

shoduje se s referenčním seřazením vstupu

## property.gnome-exchanges-are-inversions

počet výměn se rovná počtu inverzí vstupu: každá výměna sousedů odstraní právě jednu

## property.gnome-writes-are-two-per-exchange

zápisy do pole jsou dva na každou výměnu

## property.gnome-comparisons-from-inversions

srovnání je dvojnásobek inverzí plus n - 1, o jedno méně za každý klíč, který se přenese až na pozici 0

## property.gnome-rows-consistent

jeden typovaný řádek na každý klíč od druhého dál, v pořadí: kde začal, kde ho podle tabulky inverzí chůze zastaví, jeho výměny a srovnání jeho chůze; součty řádků jsou celkové počty

## formal.scope

Lean dokazuje, že jeho vlastní seznamový model trpasličího řazení, ve kterém se každý klíč ponoří mezi seřazené klíče před ním, vrací vzestupnou permutaci vstupu, a vyslovuje v Leanu každý referenční případ; nic nedokazuje, že algorithm.rhai počítá tento model, ani jeho počty kroků chůze, srovnání, výměn a zápisů.

## param.keys

celočíselné klíče k seřazení v pořadí, v jakém přišly

## motivation

Trpasličí řazení řadí jedinou pozicí a bez vnořeného cyklu: jdi dopředu, dokud jsou dva klíče kolem tebe v pořadí, a když nejsou, prohoď je a ustup o krok. Je to řazení vkládáním provedené výměnami sousedů, a proto lze jeho práci přečíst ze samotného vstupu. Každý příchozí klíč se přenese zpět přesně přes větší klíče před ním, jednou výměnou za každý, a chůze pak za každý krok zpět zaplatí jedno srovnání, aby se vrátila, kde byla. Je to malá lekce o tom, jak se může změnit stavba cyklu, zatímco práce zůstane stejná.

## steps

1. Začni na pozici 0, kde vlevo nic není: jdi dopředu.
2. Porovnej klíč na pozici s jeho levým sousedem.
3. Jsou-li v pořadí (levý klíč není větší), jdi dopředu.
4. Jinak je vyměň (dva zápisy do pole) a ustup o jedno místo zpět.
5. Skonči, když pozice přejde za poslední klíč.

## complexity-interpretation

Mez počítá srovnání a zápisy do pole. Každá výměna odstraní jednu inverzi, takže výměn je tolik, kolik má vstup inverzí, a zápisů dvojnásobek: žádný na seřazeném vstupu, n(n − 1) na obráceném. Klíč přenesený zpět přes e větších klíčů stojí e srovnání na cestě zpět a e + 1 na cestě znovu dopředu, o jedno méně, když dojde na pozici 0, odkud je krok dopředu zadarmo. Srovnání je tedy dvojnásobek inverzí plus n − 1, o jedno méně za každý klíč menší než všechny klíče před ním: n − 1 na seřazeném vstupu a n(n − 1) na obráceném.

## experiment

Otevři [IDE plochy](https://korczis.github.io/algoglyph/#/ide/gnome-sort), zvol **Step** a spusť referenční požadavek níže, pak čti každý klíč: kde začal, kde se zastavil, jeho výměny a srovnání jeho chůze. Potom spusť `[5, 4, 3]` a sleduj, jak oba klíče dojdou až na pozici 0.

```json input
{"keys":[29,10,14,37,13,5,41,22,10,33,18,7]}
```

## teaching

Nech žáky napsat pod každý klíč, kolik větších klíčů stojí před ním, a z tohoto čísla předpovědět, kde se klíč zastaví a kolik stojí jeho chůze, dřív než cokoli spustí. Pokažené cvičení, které po každé výměně začne chůzi znovu zleva, seznam stále seřadí; nezávislé orákulum ho odmítne, protože srovnání už z inverzí nevyplývají. Řekni nahlas, co soubor v Leanu dokazuje: že jeho vlastní seznamový model vrací vzestupnou permutaci vstupu a že každý referenční případ z tohoto modelu vychází tak, jak je uvedeno; ne že toto Rhai počítá tento model.

## accessibility

Obrázek kreslí jeden řádek na klíč: šedé pásmo nad klíči, které chůze už prošla, tmavší jantarové pásmo nad cestou, po které se klíč přenesl zpět, a zelenou značku tam, kde se zastavil. Nic není řečeno jen barvou: popisek pod obrázkem uvádí klíč, kde začal, kde se zastavil, jeho výměny a srovnání slovy a čísly. `steps` ve výsledku drží tytéž řádky jako data, takže čtečka obrazovky může řazení sledovat klíč po klíči. Posuvník Step se ovládá šipkami.

## objective.writes-are-inversions

Čti Array writes jako dvojnásobek inverzí: každá výměna sousedů odstraní právě jednu.

## objective.comparisons-between

Napočítej srovnání mezi dvojnásobkem inverzí a dvojnásobkem inverzí plus n − 1; ta navíc pocházejí z chůze dopředu přes už viděné klíče.

## objective.versus-insertion

Porovnej s řazením vkládáním na Nearly sorted a uvidíš cenu výměn místo posunů.

## misconception.method-of-its-own

Trpasličí řazení je samostatná metoda; odstraňuje tytéž inverze jako řazení vkládáním, každou jednou výměnou.
