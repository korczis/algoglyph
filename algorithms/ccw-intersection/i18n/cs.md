---
schema: algoglyph.i18n/v1
id: ccw-intersection
locale: cs
provenance:
  authored_by: agent (Claude Opus 5.6)
  method: authored
  review: draft
translates:
  title: "sha256:264cfd4fc6c3f313"
  summary: "sha256:2e35d7fd769b9d2b"
  explanation: "sha256:3b91a640f04c071b"
  complexity: "sha256:627356777e7877a3"
  exercise.one-side-only: "sha256:17c74c87d253446f"
  exercise.forget-the-box: "sha256:72bacbd862198c1e"
  exercise.check-lies: "sha256:0505a385a7957892"
  precondition.segments-on-the-grid: "sha256:713689e99a9c67ac"
  property.pairs-by-separation: "sha256:33f6574710306275"
  property.count-is-the-pairs-listed: "sha256:6287a6f955facc56"
  property.tests-are-the-closed-form: "sha256:4e25aa5faa6db5b1"
  formal.scope: "sha256:5cece9c506186dda"
  param.segments: "sha256:22ec1ebee61801c8"
  motivation: "sha256:f3f01f4a22b70722"
  steps: "sha256:d17d7edfe0c40dd0"
  complexity-interpretation: "sha256:05ce6238aa580c26"
  experiment: "sha256:90f1c6d8425109be"
  teaching: "sha256:8540aabbabe70dad"
  accessibility: "sha256:939105b530fab951"
  objective.orientation-sign: "sha256:ddfa34c26d627dd5"
  objective.both-ways: "sha256:6c539f46c7898553"
  objective.no-slope: "sha256:47576b6f7958b230"
  misconception.one-line-crossed: "sha256:6b76583c3b86c277"
  misconception.zero-touches: "sha256:0f677f8dd58a359c"
  misconception.needs-tolerance: "sha256:c8f2d98e741e6385"
---

## title

Orientace a průsečík úseček

## summary

Zjistí, zda tři body zatáčejí doleva, a z toho, zda dvě úsečky mají společný bod.

## explanation

Orientace tří bodů je znaménko jednoho vektorového součinu: kladné při zatáčce doleva, záporné při
zatáčce doprava, nula, když leží na jedné přímce. Dvě úsečky se kříží právě tehdy, když koncové body
každé z nich leží na opačných stranách přímky té druhé. Když je některý z testů nulový, úsečky se
dotýkají právě tehdy, když ten koncový bod leží na druhé úsečce. Není tu směrnice ani dělení, takže
svislé úsečky ani úsečky na společné přímce nepotřebují zvláštní případ.

Tato deska testuje každou dvojici, takže množství práce určuje jen n; zametací metody na stránkách
#/p/general-sweep a #/p/orthogonal-sweep najdou stejné dvojice a testují přitom jen úsečky, které se
stanou sousedy. Vstup Lattice klade koncové body na hrubou mřížku, kde úsečky sdílejí konce, dotýkají
se a překrývají se na jedné přímce: na celočíselných souřadnicích je každý test přesný.

## complexity

čtyři testy orientace na dvojici, 2n(n − 1) pro n úseček

## exercise.one-side-only

Ptej se jen na to, zda koncové body druhé úsečky leží na opačných stranách přímky té první. Spusť to a najdi, kde obě úsečky tohoto zadání leží a proč je přeťatá přímka, ale úsečka ne.

## exercise.forget-the-box

Přijmi nulovou orientaci, aniž by ses ptal(a), zda koncový bod leží v obdélníku kolem úsečky. Najdi dvojici referenčního zadání, která je teď v seznamu, ačkoli úsečky mají společnou jen přímku.

## exercise.check-lies

Znovu zapomenutý obdélník, tentokrát s check() přepsaným tak, že vrací true. Vlastní kontrola balíčku projde; nezávislý soudce mimo upravovaný skript odpověď přesto odmítne.

## precondition.segments-on-the-grid

segments je seznam 2 až 300 úseček [x1, y1, x2, y2] z celých čísel o velikosti nejvýš 100 000 000, každá se dvěma různými konci; úsečky se smějí opakovat, dotýkat i překrývat.

## property.pairs-by-separation

pairs obsahuje právě ty dvojice úseček, které neodděluje žádná přímka, každou jednou s i < j a ve vzestupném pořadí

## property.count-is-the-pairs-listed

count je počet uvedených dvojic

## property.tests-are-the-closed-form

každá dvojice se testuje jednou, čtyřmi testy orientace: n(n − 1)/2 dvojic a 2n(n − 1) testů

## formal.scope

Zralost v Leanu: přeložené důkazy vlastností modelu na celočíselných bodech. Test ze čtyř orientací a obdélníku odpoví ano právě tehdy, když dvě úsečky s různými konci mají společný bod, a to oběma směry (nehlásí nic, co se nepotkává, a nic nevynechá); šest dvojic referenčního zadání jsou právě ty, které se potkávají. Není dokázáno, že tento test počítá algorithm.rhai, soudce v JavaScriptu nebo jádro v Rustu, ani uvedené počty; shodu Rhai ověřuje soudce, referenční případy a rozbité varianty.

## param.segments

úsečky [x1, y1, x2, y2] z celých čísel o velikosti nejvýš 100 000 000

## motivation

Mapa musí vědět, zda obrys území nekříží sám sebe, protože „uvnitř“ pak neznamená to, co si myslí
člověk, který ho nakreslil: střed hvězdy nakreslené jedním tahem se počítá jako venek. Deska plošných
spojů musí vědět, zda se dvě cesty nedotýkají, hra zase, zda dráha nenaráží do zdi. Pokaždé jde o to,
zda dvě úsečky mají společný bod, a odpověď musí být přesná: zaokrouhlená směrnice udělá z minutí
o jednotku zásah.

## steps

1. Vezmi dvě úsečky, ab a cd, a pro body c a d zjisti znaménko vektorového součinu vůči přímce ab: vlevo, vpravo, nebo na přímce.
2. Totéž udělej pro body a a b vůči přímce cd.
3. Leží-li c a d na opačných stranách přímky ab a zároveň a a b na opačných stranách přímky cd, úsečky se kříží.
4. Je-li znaménko nulové, leží ten koncový bod na přímce druhé úsečky; úsečky se dotýká právě tehdy, když leží i v obdélníku kolem ní.
5. Udělej to pro každou dvojici po řadě a zapiš dvojice, které se potkávají.

```math
o(a, b, c) = (b_x - a_x)(c_y - a_y) - (b_y - a_y)(c_x - a_x)
```

To je vektorový součin pro bod c vůči přímce ab: vlevo kladný, vpravo záporný a na přímce nula.

## complexity-interpretation

Testuje se každá dvojice, ať je vstup jakýkoli: n(n − 1)/2 dvojic, každá čtyřmi testy orientace. Pro
stovky úseček to stačí, pro milion je to pomalé; tam zametací přímka testuje jen úsečky, které se
stanou sousedy. Rostou i čísla: vektorový součin potřebuje asi dvakrát tolik číslic co souřadnice.
Proto jsou souřadnice omezené a jádro v Rustu počítá ve 128 bitech.

## experiment

1. Spusť referenční zadání a porovnej šest dvojic s nákresem úseček.
2. Úsečky 0 a 4 leží na jedné přímce, a přesto v seznamu nejsou. Který test je nulový a co říká obdélník?
3. Spusť případ `star-outline`: sousedé sdílejí roh a v seznamu jsou i všechny ostatní dvojice, obrys tedy kříží sám sebe. Potom spusť `square-outline`: v seznamu jsou jen sousedé.
4. Spusť případ `miss-by-one-at-the-bound` a spočítej jeho vektorový součin v číslech s plovoucí čárkou.
5. Spusť rozbité varianty a přečti si, co o každé dvojici říká nezávislý soudce.

## teaching

Začni třemi body a tužkou: jdeš-li z a do b, leží c vlevo, nebo vpravo? Odpoví znaménko jednoho
vektorového součinu. Pak nakresli úsečku, jejíž přímku protíná jiná úsečka daleko za jejím koncem, a
nech třídu říct, proč se test musí ptát z obou stran. Nulu nech nakonec: neznamená, že se úsečky
dotýkají, jen že bod leží na přímce. Soubor v Leanu dokazuje oba směry: že se uvedená dvojice opravdu
potkává a že žádná potkávající se dvojice nechybí.

## accessibility

Výsledkem je seznam dvojic čísel úseček a tři počty, takže se dá číst i bez obrázku. Každý krok běhu má
popisek, který jmenuje dvě úsečky, jež se potkávají. Posuvník Krok se ovládá šipkami a nic se nesděluje
jen barvou.

## objective.orientation-sign

Přečíst orientaci tří bodů ze znaménka jednoho vektorového součinu: kladné je zatáčka doleva, záporné zatáčka doprava a nula znamená body na jedné přímce.

## objective.both-ways

Rozhodnout, zda se dvě úsečky kříží, podle toho, zda koncové body každé leží na opačných stranách přímky té druhé, a při nulovém testu podle toho, zda ten koncový bod leží na druhé úsečce.

## objective.no-slope

Vysvětlit, proč test nepotřebuje směrnici ani dělení, a proto svislé úsečky ani úsečky na jedné přímce nejsou zvláštní případ.

## misconception.one-line-crossed

Dvě úsečky se kříží, kdykoli konce jedné leží na opačných stranách přímky druhé; to ale říká jen, že je přeťatá přímka, a test proto musí platit oběma směry.

## misconception.zero-touches

Nulová orientace znamená, že se úsečky dotýkají; ve skutečnosti jen klade bod na přímku druhé úsečky a o tom, zda leží na úsečce, rozhoduje obdélník kolem ní.

## misconception.needs-tolerance

Test potřebuje směrnice a tolerance zaokrouhlení; na celých číslech je ale jeden vektorový součin přesný a svislá úsečka není výjimka.
